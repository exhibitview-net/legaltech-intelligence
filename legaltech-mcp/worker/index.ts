// Cloudflare Workers entry: bundled JSON data, stateless public read-only MCP,
// plus the static connection page (served from ../../MCP via Workers assets).
import {WebStandardStreamableHTTPServerTransport} from '@modelcontextprotocol/server';
import {createMcpServerFrom,type Report} from '../src/mcp-core.ts';
import {parseEvents} from '../src/events-core.ts';
import {datasetSchema,type Transaction} from '../src/schema.ts';
import type {Store} from '../src/store.ts';
import transactionsJson from '../data/transactions.json';
import eventsJson from '../data/events.json';
import reportsJson from '../data/extracted-reports.json';
import {handleSubscribe,type SubscribeEnv} from './subscribe.ts';
import {isOAuthPath,handleOAuth,type OAuthEnv} from './oauth.ts';
import {isDocsPage,serveDocsPage} from './markdown.ts';
import {retryAfter,type LimitEnv} from './limits.ts';
import {isRestPath,serveRest} from './rest.ts';
import {CALENDAR_PATHS,serveCalendar} from './calendar.ts';

const data=datasetSchema.parse(transactionsJson);
const {transactions,...metadata}=data;
const sorted=[...transactions].sort((a,b)=>(a.announcement_date??'9999').localeCompare(b.announcement_date??'9999')||(a.id<b.id?-1:a.id>b.id?1:0));
const byId=new Map(sorted.map(t=>[t.id,t]));
const store:Store={metadata,all:()=>sorted.map(t=>structuredClone(t)),get:(id:string)=>{const t=byId.get(id);return t?structuredClone(t) as Transaction:null;},close:()=>{}};
const events=parseEvents(eventsJson);
const reports=reportsJson as Report[];

export type Env=SubscribeEnv&OAuthEnv&LimitEnv&{ASSETS:{fetch:(r:Request)=>Promise<Response>};MCP_ALLOWED_ORIGINS?:string;MCP_PAUSED?:string;OPENAI_APPS_CHALLENGE?:string;MUSE_CHALLENGE?:string;BLUESKY_DID?:string};
// https://mcp.exhibitview.net: the Legaltech deals app (/app, also installed as a PWA) calls /public/mcp from the
// site's own origin. url.origin below already covers it on that host; listing it keeps it allowed when the Worker
// sees another host name (workers.dev, a route on a second zone).
const defaultOrigins=['https://chatgpt.com','https://platform.openai.com','https://claude.ai','https://vscode.dev','https://github.dev','https://mcp.exhibitview.net'];
// Browser extensions (the ExhibitView extension in browser-extension/, on Chrome, Edge and Firefox) call the public
// tools from their own pages, so the browser sends their extension origin. Those origins can't be listed in advance
// (Firefox gives every install a random id) and no website can send them. The public paths carry no cookie or token,
// so allowing them exposes nothing beyond the public data. Token paths (/mcp/oauth) keep the plain origin list.
const extensionOrigin=/^(chrome-extension:\/\/[a-p]{32}|moz-extension:\/\/[0-9a-f-]{36}|safari-web-extension:\/\/[0-9a-f-]{36})$/i;
const publicPaths=new Set(['/public/mcp','/mcp']);
const json=(status:number,body:unknown,headers:Record<string,string>={})=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store',...headers}});
const notFound=()=>new Response('Not found',{status:404,headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store'}});

// MUSE_CHALLENGE holds one or more tokens separated by commas or spaces, each either the bare token or the full
// `muse-challenge=<token>` line the Muse portal shows as the file contents. Listing two covers a renewal overlap.
// Why a list and not an echo: answering any token would let anyone claim this host in Muse's portal.
const MUSE_PREFIX='/.well-known/muse-challenge/';
const MUSE_TOKEN=/^[A-Za-z0-9._~-]{8,200}$/;
export function museChallenge(token:string,method:string,secret:string|undefined):Response{
  if(method!=='GET'&&method!=='HEAD')return notFound();
  const tokens=(secret||'').split(/[\s,]+/).map(t=>t.replace(/^muse-challenge=/,'')).filter(t=>MUSE_TOKEN.test(t));
  if(!MUSE_TOKEN.test(token)||!tokens.includes(token))return notFound();
  const body=`muse-challenge=${token}`;
  return new Response(method==='HEAD'?null:body,{headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store'}});
}

// Bluesky domain handle: Bluesky checks that @mcp.exhibitview.net belongs to an account by fetching this path and
// expecting the account's DID (did:plc:... or did:web:...) as plain text. Set it with `npx wrangler secret put BLUESKY_DID`
// (see DEPLOY.md). Unset, or anything that is not a DID, gives a plain 404.
const DID=/^did:[a-z]+:[A-Za-z0-9._:%-]{1,2000}$/;
export function atprotoDid(method:string,secret:string|undefined):Response{
  const did=(secret||'').trim();
  if((method!=='GET'&&method!=='HEAD')||!DID.test(did))return notFound();
  return new Response(method==='HEAD'?null:did,{headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store'}});
}

export default {
  async fetch(request:Request,env:Env,ctx:{waitUntil:(p:Promise<unknown>)=>void}):Promise<Response>{
    const url=new URL(request.url),path=url.pathname.replace(/\/+$/,'')||'/';
    if(path==='/health'&&request.method==='GET')return json(200,{status:env.MCP_PAUSED==='true'?'paused':'ok',dataset_version:metadata.dataset_version,events_version:events.dataset_version});
    if(path==='/service'&&request.method==='GET')return json(200,{service:'ExhibitView Legaltech Deals MCP',endpoint:'/public/mcp',access:'public-read-only',coverage:metadata.coverage});
    if(path==='/subscribe')return handleSubscribe(request,env,ctx);
    // ChatGPT app directory domain check: OpenAI asks for its token as plain text at this path. Set the token with
    // `npx wrangler secret put OPENAI_APPS_CHALLENGE` (see DEPLOY.md); without it the path is a plain 404.
    if(path==='/.well-known/openai-apps-challenge'&&request.method==='GET')return env.OPENAI_APPS_CHALLENGE?new Response(env.OPENAI_APPS_CHALLENGE.trim(),{headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store'}}):new Response('Not found',{status:404,headers:{'content-type':'text/plain; charset=utf-8'}});
    // Muse connector platform ownership check: Muse fetches /.well-known/muse-challenge/<token> and expects HTTP 200 with
    // exactly `muse-challenge=<token>` as plain text, no redirect or sign-in. Muse's tokens expire within days, so set the
    // current one with `npx wrangler secret put MUSE_CHALLENGE` (see DEPLOY.md). Only listed tokens answer; any other token is a 404.
    if(path.startsWith(MUSE_PREFIX))return museChallenge(path.slice(MUSE_PREFIX.length),request.method,env.MUSE_CHALLENGE);
    if(path==='/.well-known/atproto-did')return atprotoDid(request.method,env.BLUESKY_DID);
    // Conference calendar feed (worker/calendar.ts): upcoming dated events as iCalendar. Checked before the REST API
    // so /api/v1/events.ics is the feed, not an event id.
    if(CALENDAR_PATHS.has(path))return serveCalendar(request,env,events);
    // Optional OAuth sign-in (worker/oauth.ts): /mcp/oauth, /oauth/* and the OAuth discovery documents.
    // Without the OAUTH_KV binding these paths fall through to the static site (404), so nothing changes.
    if(isOAuthPath(path))return env.OAUTH_KV?handleOAuth(request,env,ctx,serveMcp):env.ASSETS.fetch(request);
    // Plain REST API (worker/rest.ts): the same read-only data as GET requests with JSON answers, for tools that can't
    // speak MCP, such as Power Platform connectors. Same limits and pause switch as the MCP, no CORS.
    if(isRestPath(path))return serveRest(request,path,env,{store,events});
    // Docs pages: markdown for `Accept: text/markdown` (AI agents), the HTML for everyone else (worker/markdown.ts).
    if(isDocsPage(path))return serveDocsPage(request,path,env.ASSETS);
    // /mcp was the old token endpoint; it now serves the same public read-only tools.
    if(path!=='/public/mcp'&&path!=='/mcp')return env.ASSETS.fetch(request);
    return serveMcp(request,env);
  }
};

// The read-only MCP itself. /public/mcp and /mcp call it directly; /mcp/oauth calls it only after a valid
// access token, with the same tools, limits and pause switch. extraOrigins widens the browser origin list for that path only.
export async function serveMcp(request:Request,env:Env,extraOrigins:string[]=[]):Promise<Response>{
    const url=new URL(request.url),origin=request.headers.get('origin');
    const allowed=[...defaultOrigins,url.origin,...(env.MCP_ALLOWED_ORIGINS||'').split(',').filter(Boolean),...extraOrigins];
    // Off switch: MCP_PAUSED in wrangler.jsonc (see DEPLOY.md). The page and sign-ups keep working; AI tools get a clear message.
    // Error bodies carry a reason and retry time an assistant can act on, matching the Retry-After header.
    if(env.MCP_PAUSED==='true')return json(503,{error:'The ExhibitView MCP is paused for now. Questions: growth@exhibitview.net',reason:'paused',retry_after:86400},{'retry-after':'86400'});
    const fromExtension=!!origin&&extensionOrigin.test(origin)&&publicPaths.has(url.pathname.replace(/\/+$/,''));
    if(origin&&!allowed.includes(origin)&&!fromExtension)return json(403,{error:'Origin not allowed'});
    const cors:Record<string,string>=origin?{'access-control-allow-origin':origin,vary:'Origin','access-control-expose-headers':'Mcp-Session-Id, Retry-After'}:{};
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'access-control-allow-methods':'POST, GET, DELETE, OPTIONS','access-control-allow-headers':'Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Session-Id, Last-Event-ID','access-control-max-age':'600'}});
    if(!['POST','GET','DELETE'].includes(request.method))return json(405,{error:'Method not allowed'},{allow:'POST, GET, DELETE',...cors});
    // Per-IP limits (worker/limits.ts), one budget shared with the REST API.
    const retry=await retryAfter(request,env);
    if(retry!==null)return json(429,{error:`Rate limit exceeded. Retry in ${retry} seconds.`,reason:'rate_limited',retry_after:retry},{'retry-after':String(retry),...cors});
    const tooLarge=()=>json(413,{error:'Request too large. The limit is 64 KB per request.',reason:'too_large'},cors);
    if(Number(request.headers.get('content-length')||0)>65536)return tooLarge();
    let body:unknown;
    if(request.method==='POST'){
      const text=await request.text();
      if(text.length>65536)return tooLarge();
      try{body=JSON.parse(text);}catch{return json(400,{error:'Invalid JSON'},cors);}
      if(Array.isArray(body))return json(400,{error:'JSON-RPC batches are not supported'},cors);
    }
    const server=createMcpServerFrom(store,events,reports);
    const transport=new WebStandardStreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
    try{
      await server.connect(transport);
      const res=await transport.handleRequest(request,{parsedBody:body});
      const headers=new Headers(res.headers);for(const [k,v] of Object.entries(cors))headers.set(k,v);headers.set('cache-control','no-store');
      return new Response(res.body,{status:res.status,headers});
    }catch{
      console.error('MCP request failed');return json(500,{error:'MCP request failed'},cors);
    }
}
