// Plain REST API over the same read-only data as the MCP tools, at /api/v1/*.
// Why: Power Platform connectors (Power Automate flows, Power Apps) call REST operations described by an OpenAPI 2.0
// file and can't speak MCP JSON-RPC. Each GET maps to one existing MCP tool and calls the same query code, so answers
// match the MCP. The connector definition lives in power-platform-connector/ at the repo root.
// Read-only GET only, no auth (the data is public), same per-IP limits and pause switch as the MCP, no CORS headers.
import {z} from 'zod';
import {search,details,history,summarize,resolve} from '../src/queries.ts';
import {searchEventsIn,getEventIn,type EventsDataset} from '../src/events-core.ts';
import {readable} from '../src/mcp-core.ts';
import {dealsCite,eventsCite} from '../src/guide.ts';
import type {Store} from '../src/store.ts';
import {retryAfter,type LimitEnv} from './limits.ts';

export type RestEnv=LimitEnv&{MCP_PAUSED?:string};
export type RestData={store:Store,events:EventsDataset};
const PREFIX='/api/v1';
export const isRestPath=(path:string)=>path===PREFIX||path.startsWith(PREFIX+'/');

const json=(status:number,body:unknown,headers:Record<string,string>={})=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-robots-tag':'noindex',...headers}});
const fail=(status:number,error:string,extra:Record<string,unknown>={},headers:Record<string,string>={})=>json(status,{error,...extra},headers);
class NotFound extends Error{}

// Query strings carry text only, so booleans and numbers are converted here; anything else is left for the
// zod schemas in src/ to reject with a clear message. Empty values count as not given.
const BOOLS=new Set(['include_pending','include_dates_pending']),NUMBERS=new Set(['limit','offset','year']);
function params(url:URL,allowed:string[]){
  const out:Record<string,unknown>={};
  for(const key of allowed){
    const raw=url.searchParams.get(key);if(raw===null||raw.trim()==='')continue;
    const v=raw.trim();
    out[key]=BOOLS.has(key)?(v==='true'?true:v==='false'?false:v):NUMBERS.has(key)&&/^-?\d+$/.test(v)?Number(v):v;
  }
  return out;
}
const DEAL_FILTERS=['query','company','buyer','investor','type','category','round','start_date','end_date','date_basis','include_pending','limit','offset'];
const EVENT_FILTERS=['query','country','city','category','attendance_format','year','start_date','end_date','as_of','include_dates_pending','limit','offset'];
class BadInput extends Error{field:string;constructor(field:string,message:string){super(message);this.field=field;}}
const required=(v:unknown,name:string)=>{if(typeof v!=='string'||!v)throw new BadInput(name,`${name} is required`);if(v.length>300)throw new BadInput(name,`${name} must be 300 characters or fewer`);return v;};
const segment=(path:string,base:string)=>{const rest=path.slice(base.length+1);if(!rest||rest.includes('/'))return null;try{return decodeURIComponent(rest);}catch{return null;}};

// MCP results carry next_steps that name MCP tools; REST callers get the data, the citation line and nothing tool-specific.
const out=(body:Record<string,unknown>,cite:string)=>{const {next_steps:_n,...rest}=body as Record<string,unknown>;return readable({...rest,how_to_cite:cite});};
// The summary keys some objects by month, type or currency. Flows and apps handle lists far better than objects with
// changing keys, so the REST answer turns them into arrays with the key as a field.
function summaryLists(s:ReturnType<typeof summarize>){
  const {by_type,by_month,disclosed_amount_subtotals,...rest}=s;
  return {...rest,
    by_type:Object.entries(by_type).map(([type,transactions])=>({type,transactions})),
    by_month:Object.entries(by_month).sort(([a],[b])=>a.localeCompare(b)).map(([month,v])=>({month,...v})),
    disclosed_amount_subtotals:Object.entries(disclosed_amount_subtotals).map(([key,v])=>{const [type,currency]=key.split('/');return {type,currency,...v};})};
}

function route(path:string,url:URL,{store,events}:RestData):Record<string,unknown>|null{
  const deals=dealsCite(store.metadata.dataset_version),ev=eventsCite(events.dataset_version);
  if(path===PREFIX+'/deals')return out(search(store,params(url,DEAL_FILTERS)),deals);
  if(path===PREFIX+'/summary')return out(summaryLists(summarize(store,params(url,DEAL_FILTERS))),deals);
  if(path===PREFIX+'/companies/resolve')return out(resolve(store,required(url.searchParams.get('name')?.trim(),'name')),deals);
  if(path===PREFIX+'/companies/history'){
    const p=params(url,['company','include_pending']);
    if(p.include_pending!==undefined&&typeof p.include_pending!=='boolean')throw new BadInput('include_pending','include_pending must be true or false');
    return out(history(store,required(p.company,'company'),p.include_pending===true),deals);
  }
  if(path===PREFIX+'/events')return out(searchEventsIn(events,params(url,EVENT_FILTERS)),ev);
  if(path.startsWith(PREFIX+'/deals/')){
    const id=segment(path,PREFIX+'/deals');if(id===null)return null;
    const key=required(id,'id');
    try{return out(details(store,key),deals);}catch{throw new NotFound('Deal not found. Search /api/v1/deals for an existing id.');}
  }
  if(path.startsWith(PREFIX+'/events/')){
    const id=segment(path,PREFIX+'/events');if(id===null)return null;
    const key=required(id,'id');
    try{return out(getEventIn(events,key),ev);}catch{throw new NotFound('Event not found. Search /api/v1/events for an existing id.');}
  }
  return null;
}

export async function serveRest(request:Request,path:string,env:RestEnv,data:RestData):Promise<Response>{
  if(request.method!=='GET')return fail(405,'Method not allowed. This API is read-only and accepts GET only.',{},{allow:'GET'});
  if(env.MCP_PAUSED==='true')return fail(503,'The ExhibitView API is paused for now. Questions: growth@exhibitview.net',{reason:'paused',retry_after:86400},{'retry-after':'86400'});
  const retry=await retryAfter(request,env);
  if(retry!==null)return fail(429,`Rate limit exceeded. Retry in ${retry} seconds.`,{reason:'rate_limited',retry_after:retry},{'retry-after':String(retry)});
  const url=new URL(request.url);
  try{
    const body=route(path,url,data);
    return body?json(200,body):fail(404,'Not found. See https://mcp.exhibitview.net/tools for the available data.');
  }catch(e){
    if(e instanceof NotFound)return fail(404,e.message);
    if(e instanceof BadInput)return fail(400,'Invalid input.',{details:[{field:e.field,message:e.message}]});
    if(e instanceof z.ZodError)return fail(400,'Invalid input.',{details:e.issues.map(i=>({field:i.path.join('.'),message:i.message}))});
    // searchEventsIn throws a plain Error for a reversed date range; that is the caller's input too.
    if(e instanceof Error&&/must precede/.test(e.message))return fail(400,'Invalid input.',{details:[{field:'start_date',message:e.message}]});
    console.error('REST request failed');return fail(500,'Request failed.');
  }
}
