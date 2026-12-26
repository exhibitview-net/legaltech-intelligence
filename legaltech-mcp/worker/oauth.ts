// Optional OAuth 2.1 sign-in for directories that only list servers with per-user authorization (Perplexity's
// connector directory). Why: their form accepts per-user OAuth or tenant allowlisting, not a public no-auth endpoint.
// The public endpoint (/public/mcp, and /mcp) is untouched; this adds a second endpoint, /mcp/oauth, with the same
// read-only tools behind a bearer token.
//
// No account, email, password or personal data: the consent page is one click, and each approval creates an
// anonymous grant with a random id. KV holds only hashed tokens, the client registration and that random id.
// Built on @cloudflare/workers-oauth-provider, which implements the MCP authorization spec: protected resource
// metadata (RFC 9728), authorization server metadata (RFC 8414), dynamic client registration (RFC 7591),
// authorization code with PKCE (S256 only for public clients), refresh token rotation and revocation (RFC 7009).
import {OAuthProvider,AuthorizationError,CimdFetchError,type OAuthHelpers} from '@cloudflare/workers-oauth-provider';

type KV={get:(...a:any[])=>Promise<any>;put:(...a:any[])=>Promise<void>;delete:(k:string)=>Promise<void>;list:(...a:any[])=>Promise<any>};
type Limiter={limit:(o:{key:string})=>Promise<{success:boolean}>};
export type OAuthEnv={
  // KV namespace for grants, hashed tokens and client registrations. Without it the OAuth paths are off (404).
  OAUTH_KV?:KV;
  // Optional: comma-separated redirect URIs (exact) or prefixes ending in *. When set, dynamic registration only
  // accepts clients whose redirect URIs all match, which is the tenant allowlist option. Unset: any client
  // that registers a valid https (or loopback) redirect URI may connect, as the MCP spec expects.
  OAUTH_REDIRECT_ALLOWLIST?:string;
  OAUTH_LIMITER?:Limiter;
  OAUTH_PROVIDER?:OAuthHelpers;
};
type Ctx={waitUntil:(p:Promise<unknown>)=>void;props?:unknown};
type Serve=(request:Request,env:any,extraOrigins?:string[])=>Promise<Response>;

export const OAUTH_MCP_PATH='/mcp/oauth';
export const AUTHORIZE_PATH='/oauth/authorize';
export const TOKEN_PATH='/oauth/token'; // also the RFC 7009 revocation endpoint, as advertised in the metadata
export const REGISTER_PATH='/oauth/register';
export const SCOPE='read';
export const ACCESS_TOKEN_TTL=3600; // 1 hour
export const REFRESH_TOKEN_TTL=30*24*3600; // 30 days from sign-in, rotated on every use
// Perplexity's documented connector callbacks, for reference when setting OAUTH_REDIRECT_ALLOWLIST.
export const PERPLEXITY_CALLBACKS=['https://www.perplexity.ai/rest/connections/oauth_callback','https://enterprise.perplexity.ai/rest/connections/oauth_callback'];
// Muse's callbacks, for the same purpose: DCR registrations use agent.meta.ai, its client metadata document
// (https://muse.ai/oauth/client.json) names muse.ai, and the developer portal's sign-in test uses platform.muse.ai.
export const MUSE_CALLBACKS=['https://agent.meta.ai/api/hatch/oauth/callback','https://muse.ai/api/hatch/oauth/callback','https://platform.muse.ai/oauth/credential-test/callback'];
const PERPLEXITY_ORIGINS=['https://www.perplexity.ai','https://perplexity.ai','https://enterprise.perplexity.ai'];
// Browser origins allowed on /mcp/oauth only, in case a client calls from its web app rather than its servers.
const MUSE_ORIGINS=['https://muse.ai','https://agent.meta.ai','https://platform.muse.ai'];
const OAUTH_CLIENT_ORIGINS=[...PERPLEXITY_ORIGINS,...MUSE_ORIGINS];
const PRM='/.well-known/oauth-protected-resource';

export const isOAuthPath=(path:string)=>path===OAUTH_MCP_PATH||path.startsWith('/oauth/')||path===PRM||path.startsWith(PRM+'/')||path==='/.well-known/oauth-authorization-server';

export function redirectAllowed(uri:string,allowlist:string|undefined):boolean{
  const rules=(allowlist||'').split(',').map(s=>s.trim()).filter(Boolean);
  if(!rules.length)return true;
  return rules.some(r=>r.endsWith('*')?uri.startsWith(r.slice(0,-1)):uri===r);
}

// One provider per origin, so mcp.exhibitview.net, workers.dev and wrangler dev each advertise their own URLs
// and tokens are bound to the host that issued them.
const providers=new Map<string,OAuthProvider<any>>();
function provider(origin:string,serve:Serve){
  let p=providers.get(origin);
  if(p)return p;
  p=new OAuthProvider<any>({
    apiRoute:origin+OAUTH_MCP_PATH,
    apiHandler:{fetch:(request:Request,env:any)=>serve(request,env,OAUTH_CLIENT_ORIGINS)},
    defaultHandler:{fetch:(request:Request,env:any)=>authorize(request,env)} as any,
    authorizeEndpoint:AUTHORIZE_PATH,
    tokenEndpoint:TOKEN_PATH,
    clientRegistrationEndpoint:REGISTER_PATH,
    scopesSupported:[SCOPE],
    requiredScopes:[SCOPE],
    accessTokenTTL:ACCESS_TOKEN_TTL,
    refreshTokenTTL:REFRESH_TOKEN_TTL,
    resourceMetadata:{resource:origin+OAUTH_MCP_PATH,resource_name:'ExhibitView Legaltech Intelligence',bearer_methods_supported:['header']}
  } as any);
  providers.set(origin,p);
  return p;
}
const json=(status:number,body:unknown,headers:Record<string,string>={})=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store',...headers}});

export async function handleOAuth(request:Request,env:OAuthEnv,ctx:Ctx,serve:Serve):Promise<Response>{
  const url=new URL(request.url),path=url.pathname.replace(/\/+$/,'')||'/';
  // Registration and the consent page are the only paths a stranger can use to write to KV; a per-IP limit keeps
  // them cheap. The token endpoint is left to the MCP limit, since platforms refresh tokens from shared addresses.
  if((path===REGISTER_PATH||path===AUTHORIZE_PATH)&&request.method==='POST'&&env.OAUTH_LIMITER){
    const ip=request.headers.get('cf-connecting-ip')||'unknown';
    if(!(await env.OAUTH_LIMITER.limit({key:ip})).success)return json(429,{error:'Too many attempts. Try again in a minute.',reason:'rate_limited',retry_after:60},{'retry-after':'60'});
  }
  // RFC 9728 path-based metadata is canonical (/.well-known/oauth-protected-resource/mcp/oauth, named in every 401).
  // The root document serves the same content for clients that look there first.
  if(path===PRM)request=new Request(url.origin+PRM+OAUTH_MCP_PATH,request);
  // Tenant allowlist (optional): refuse registrations whose redirect URIs are not all on the list.
  if(path===REGISTER_PATH&&request.method==='POST'&&env.OAUTH_REDIRECT_ALLOWLIST){
    let uris:unknown;
    try{uris=(await request.clone().json() as {redirect_uris?:unknown}).redirect_uris;}catch{uris=undefined;}
    if(!Array.isArray(uris)||!uris.length||!uris.every(u=>typeof u==='string'&&redirectAllowed(u,env.OAUTH_REDIRECT_ALLOWLIST)))
      return json(400,{error:'invalid_redirect_uri',error_description:'This server only accepts redirect URIs from approved clients.'});
  }
  return provider(url.origin,serve).fetch(request,env as any,ctx as any);
}

const esc=(v:string)=>v.replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const page=(title:string,body:string,status=200,headers=new Headers())=>{
  headers.set('content-type','text/html; charset=utf-8');headers.set('cache-control','no-store');
  headers.set('x-frame-options','DENY');headers.set('content-security-policy',"default-src 'none'; img-src 'self'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; form-action 'self' https: http://localhost:* http://127.0.0.1:*; frame-ancestors 'none'");
  headers.set('referrer-policy','no-referrer');
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><link rel="icon" type="image/png" href="/assets/exhibitview-icon.png"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet"><style>:root{--bg:#F4F7FC;--card:#FFFFFF;--line:#E3E8F0;--blue:#2563EB;--blue-ink:#1D4ED8;--navy:#14213D;--ink:#1F2937;--muted:#5B6475;--shadow:0 1px 2px rgba(20,33,61,.05),0 8px 24px rgba(20,33,61,.06)}*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;font-size:15px;line-height:1.6;color:var(--ink);background:var(--bg);-webkit-font-smoothing:antialiased}header{height:64px;background:var(--card);border-bottom:1px solid var(--line)}header .bar{max-width:1180px;height:100%;margin:0 auto;padding:0 24px;display:flex;align-items:center}header img{display:block;width:172px;height:auto}main{max-width:560px;margin:0 auto;padding:40px 24px 48px}.panel{background:var(--card);border:1px solid var(--line);border-radius:18px;box-shadow:var(--shadow);padding:28px 32px}.eyebrow{font-size:12px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--blue)}h1{font-size:26px;line-height:1.2;letter-spacing:-.02em;color:var(--navy);margin:10px 0 12px}p{margin:0 0 12px}.muted{color:var(--muted);font-size:14px}ul{margin:0 0 16px;padding-left:20px}li{margin:4px 0}.warn{background:#FFF7E6;border:1px solid #F5D9A6;border-radius:10px;padding:10px 14px;font-size:14px}.actions{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:20px}button{font:inherit;cursor:pointer;border-radius:999px;min-height:44px;padding:10px 22px;font-weight:600}.primary{background:var(--blue);color:#fff;border:0}.primary:hover{background:var(--blue-ink)}.secondary{background:transparent;color:var(--muted);border:1px solid var(--line)}button:focus-visible{outline:3px solid rgba(37,99,235,.35);outline-offset:2px}a{color:var(--blue);font-weight:600;text-decoration:none}@media(max-width:640px){header .bar{padding:0 16px}header img{width:132px}main{padding:24px 16px 40px}.panel{padding:20px 18px}h1{font-size:23px}}</style><header><div class="bar"><img src="/assets/exhibitview-logo.png" alt="ExhibitView" width="214" height="50"></div></header><main><article class="panel">${body}</article></main></html>`,{status,headers});
};
const errorPage=(message:string)=>page('Connection could not start',`<div class="eyebrow">ExhibitView MCP</div><h1>This connection could not start.</h1><p>${esc(message)}</p><p class="muted">Go back to your assistant and try connecting again. Questions: <a href="mailto:growth@exhibitview.net">growth@exhibitview.net</a></p>`,400);

// GET shows the one-click consent page; POST approves or cancels it. The form carries only a one-time handle bound to
// this browser by a cookie (set by beginConsent), so it cannot be forged from another site.
async function authorize(request:Request,env:OAuthEnv):Promise<Response>{
  const url=new URL(request.url),path=url.pathname.replace(/\/+$/,'')||'/';
  if(path!==AUTHORIZE_PATH)return new Response('Not found',{status:404,headers:{'content-type':'text/plain; charset=utf-8'}});
  const oauth=env.OAUTH_PROVIDER!;
  try{
    if(request.method==='GET'){
      const auth=await oauth.parseAuthRequest(request);
      const d=await oauth.describeConsent(auth);
      const consent=await oauth.beginConsent(auth);
      const client=d.clientDomain?`<strong>${esc(d.clientName)}</strong> (${esc(d.clientDomain)})`:`<strong>${esc(d.clientName)}</strong>`;
      return page('Connect ExhibitView Legaltech Intelligence',`<div class="eyebrow">Connect</div><h1>ExhibitView Legaltech Intelligence wants to connect.</h1><p>Free and read-only, no account needed.</p><ul><li>${client} will be able to search the legaltech deals and events research.</li><li>It cannot change the research or read anything of yours.</li><li>No email, password or personal details are asked for or stored.</li></ul><p class="muted">After you connect, you return to <strong>${esc(d.redirectHost)}</strong>.</p>${d.redirectIsLoopback?'<p class="warn">This returns to an app on your computer. Continue only if you just started connecting from it.</p>':''}<form method="post" action="${AUTHORIZE_PATH}"><input type="hidden" name="handle" value="${esc(consent.handle)}"><div class="actions"><button class="primary" name="decision" value="approve" type="submit">Connect</button><button class="secondary" name="decision" value="deny" type="submit">Cancel</button></div></form><p class="muted" style="margin-top:20px">Access lasts up to 30 days and can be disconnected from your assistant at any time. <a href="/usage">Usage and privacy</a> · <a href="/terms">Terms</a></p>`,200,consent.headers);
    }
    if(request.method==='POST'){
      const form=await request.formData();
      const handle=String(form.get('handle')??'');
      if(form.get('decision')!=='approve'){
        const denied=await oauth.denyConsent(request,handle);
        return new Response(null,{status:302,headers:denied.headers});
      }
      const approved=await oauth.approveConsent(request,handle,{scope:[SCOPE]});
      // An anonymous, random user id per approval: nothing ties a grant to a person.
      const userId=crypto.randomUUID();
      const {redirectTo}=await oauth.completeAuthorization({request:approved.request,userId,metadata:{},scope:[SCOPE],props:{access:'read-only'}});
      approved.headers.set('location',redirectTo);
      return new Response(null,{status:302,headers:approved.headers});
    }
    return new Response('Method not allowed',{status:405,headers:{allow:'GET, POST','content-type':'text/plain; charset=utf-8'}});
  }catch(e){
    if(e instanceof AuthorizationError&&(e as any).redirectTo)return Response.redirect((e as any).redirectTo,302);
    if(e instanceof AuthorizationError)return errorPage((e as any).description||'The sign-in request was not valid.');
    if(e instanceof CimdFetchError)return errorPage('This app could not be verified.');
    throw e;
  }
}
