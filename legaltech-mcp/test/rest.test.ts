// The REST API at /api/v1/* (worker/rest.ts) serves the same read-only data as the MCP tools as plain GET requests,
// for Power Platform connectors (power-platform-connector/ at the repo root). These tests pin the routes the connector
// definition promises, the answers matching the MCP, and the limits: GET only, no CORS, pause switch, rate limit.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {readFileSync} from 'node:fs';

register('./worker-hooks.mjs',import.meta.url);
const worker=(await import(new URL('../worker/index.ts',import.meta.url).href)).default as {fetch:(r:Request,env:any,ctx:any)=>Promise<Response>};

const ctx={waitUntil:(_p:Promise<unknown>)=>{}};
const assets={fetch:async(_r:Request)=>new Response('Not found',{status:404})};
// The data-wide test below makes several hundred calls from one test address, so the per-IP limit is raised here.
const env={ASSETS:assets,MCP_PAUSED:'false',PUBLIC_RATE_LIMIT:'1000000'};
const get=(path:string,e:any=env,init:RequestInit={})=>worker.fetch(new Request('https://mcp.exhibitview.net'+path,init),e,ctx);
const body=async(res:Response)=>await res.json() as any;
const mcp=async(name:string,args:Record<string,unknown>)=>{
  const res=await worker.fetch(new Request('https://mcp.exhibitview.net/public/mcp',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}}),headers:{'content-type':'application/json',accept:'application/json, text/event-stream'}}),env,ctx);
  return (await res.json() as any).result.structuredContent;
};

test('Deal search answers like search_transactions, without MCP next_steps',async()=>{
  const res=await get('/api/v1/deals?company=harvey.ai&limit=2');
  assert.equal(res.status,200);
  assert.match(res.headers.get('content-type')||'',/application\/json/);
  const data=await body(res),viaMcp=await mcp('search_transactions',{company:'harvey.ai',limit:2});
  assert.ok(data.transactions.length>0&&data.transactions.length<=2);
  assert.deepEqual(data.transactions.map((t:any)=>t.id),viaMcp.transactions.map((t:any)=>t.id));
  assert.equal(data.total_matches,viaMcp.total_matches);
  assert.equal(data.next_steps,undefined);
  assert.match(data.how_to_cite,/ExhibitView legaltech deals dataset/);
});

test('Query string types are converted: booleans, numbers and empty values',async()=>{
  const data=await body(await get('/api/v1/deals?query=&include_pending=true&limit=3&offset=0'));
  assert.ok(data.transactions.length<=3);
  assert.equal(data.offset,0);
  const bad=await get('/api/v1/deals?include_pending=yes');
  assert.equal(bad.status,400);
  assert.equal((await body(bad)).details[0].field,'include_pending');
  assert.equal((await get('/api/v1/deals?limit=500')).status,400);
  assert.equal((await get('/api/v1/deals?start_date=2026-13-40')).status,400);
});

test('Deal details, company lookup and company history map to their MCP tools',async()=>{
  const list=await body(await get('/api/v1/deals?company=harvey.ai&limit=1'));
  const id=list.transactions[0].id;
  const deal=await body(await get('/api/v1/deals/'+encodeURIComponent(id)));
  assert.equal(deal.transaction.id,id);
  assert.ok(Array.isArray(deal.transaction.sources));
  assert.ok(deal.transaction.milestones.every((m:any)=>!/\.(rtf|json)$/.test(m.source_report)),'report file names become readable labels');
  const missing=await get('/api/v1/deals/not-a-real-deal');
  assert.equal(missing.status,404);
  assert.match((await body(missing)).error,/not found/i);
  const resolved=await body(await get('/api/v1/companies/resolve?name=Harvey'));
  assert.equal(resolved.status,'match');
  assert.ok(resolved.matches[0].ids.length>0);
  assert.equal((await get('/api/v1/companies/resolve')).status,400);
  const hist=await body(await get('/api/v1/companies/history?company=Harvey'));
  assert.equal(hist.total_transactions,(await mcp('get_company_history',{company:'Harvey'})).total_transactions);
  assert.equal((await get('/api/v1/companies/history')).status,400);
});

test('Summary turns keyed objects into lists and keeps the totals',async()=>{
  const data=await body(await get('/api/v1/summary?start_date=2026-01-01&end_date=2026-12-31'));
  const viaMcp=await mcp('summarize_activity',{start_date:'2026-01-01',end_date:'2026-12-31'});
  assert.equal(data.unique_transactions,viaMcp.unique_transactions);
  assert.ok(Array.isArray(data.by_type)&&Array.isArray(data.by_month)&&Array.isArray(data.disclosed_amount_subtotals));
  assert.equal(data.by_type.reduce((n:number,t:any)=>n+t.transactions,0),data.unique_transactions);
  assert.deepEqual(data.by_month.map((m:any)=>m.month),[...data.by_month.map((m:any)=>m.month)].sort());
  const usd=data.disclosed_amount_subtotals.find((s:any)=>s.type==='funding'&&s.currency==='USD');
  assert.equal(usd.amount,viaMcp.disclosed_amount_subtotals['funding/USD'].amount);
  assert.equal((await get('/api/v1/summary?start_date=2026-12-31&end_date=2026-01-01')).status,400);
});

test('Event search and event details map to search_events and get_event',async()=>{
  const data=await body(await get('/api/v1/events?country=USA&limit=2&as_of=2026-12-01'));
  const viaMcp=await mcp('search_events',{country:'USA',limit:2,as_of:'2026-12-01'});
  assert.deepEqual(data.events.map((e:any)=>e.id),viaMcp.events.map((e:any)=>e.id));
  assert.match(data.how_to_cite,/ExhibitView legal events research/);
  const event=await body(await get('/api/v1/events/'+encodeURIComponent(data.events[0].id)));
  assert.equal(event.event.id,data.events[0].id);
  assert.equal((await get('/api/v1/events/not-a-real-event')).status,404);
  assert.equal((await get('/api/v1/events?year=2030')).status,400);
  assert.equal((await get('/api/v1/events?start_date=2027-05-01&end_date=2027-01-01')).status,400);
});

test('Read-only, no CORS, unknown paths are JSON 404s',async()=>{
  const post=await get('/api/v1/deals',env,{method:'POST',body:'{}'});
  assert.equal(post.status,405);
  assert.equal(post.headers.get('allow'),'GET');
  assert.equal((await get('/api/v1/deals',env,{method:'OPTIONS'})).status,405);
  const fromSite=await get('/api/v1/deals?limit=1',env,{headers:{origin:'https://evil.example'}});
  assert.equal(fromSite.status,200);
  assert.equal(fromSite.headers.get('access-control-allow-origin'),null);
  assert.equal(fromSite.headers.get('x-robots-tag'),'noindex');
  const unknown=await get('/api/v1/nothing-here');
  assert.equal(unknown.status,404);
  assert.match(unknown.headers.get('content-type')||'',/application\/json/);
  assert.equal((await get('/api/v1/deals/a/b')).status,404);
});

test('Pause switch and rate limit apply to the REST API too',async()=>{
  const paused=await get('/api/v1/deals',{...env,MCP_PAUSED:'true'});
  assert.equal(paused.status,503);
  assert.equal(paused.headers.get('retry-after'),'86400');
  const limited=await get('/api/v1/deals?limit=1',{...env,MCP_LIMITER:{limit:async()=>({success:false})}});
  assert.equal(limited.status,429);
  assert.equal(limited.headers.get('retry-after'),'60');
  assert.equal((await body(limited)).reason,'rate_limited');
});

// Power Automate checks answers against the connector's response schemas at run time: a null in a field not marked
// x-nullable, or a number where the schema says string, fails the flow. So every answer is checked against them here.
const swagger=JSON.parse(readFileSync(new URL('../../power-platform-connector/ExhibitView Legaltech Intelligence/apiDefinition.swagger.json',import.meta.url),'utf8'));
function conforms(value:any,schema:any,at:string,problems:string[]){
  if(schema.$ref)schema=swagger.definitions[schema.$ref.split('/').pop()];
  if(value===null){if(!schema['x-nullable'])problems.push(at+' is null but not x-nullable');return;}
  const type=Array.isArray(value)?'array':Number.isInteger(value)?'integer':typeof value;
  const ok=schema.type===type||schema.type==='number'&&type==='integer';
  if(!ok){problems.push(`${at} is ${type}, schema says ${schema.type}`);return;}
  if(type==='array')value.forEach((v:any,i:number)=>conforms(v,schema.items,`${at}[${i}]`,problems));
  if(type==='object')for(const [k,p] of Object.entries<any>(schema.properties??{}))if(k in value)conforms(value[k],p,at+'.'+k,problems);
}
// Sample inputs per operation. Every parameter in the definition must be listed, so a new one can't go untested.
const SAMPLES:Record<string,Record<string,string>[]>={
  SearchDeals:[{company:'harvey.ai',limit:'5'},{query:'contracts acquired',include_pending:'true',limit:'100'},{type:'funding',category:'contracts',round:'Series A',start_date:'2026-01-01',end_date:'2026-12-31',date_basis:'activity',offset:'0'},{buyer:'Legora',investor:'Sequoia',category:'nonsense',round:'Series Z'}],
  GetDeal:[{id:'harvey-2026-03-25-funding'}],
  SummarizeDeals:[{start_date:'2026-01-01',end_date:'2026-12-31'},{query:'ediscovery',type:'acquisition',buyer:'Clio',investor:'Sequoia',company:'harvey.ai',category:'IP',round:'Seed',date_basis:'completion',include_pending:'true'}],
  FindCompany:[{name:'Harvey'},{name:'legora.com'},{name:'zzzz not a company'}],
  GetCompanyHistory:[{company:'Harvey',include_pending:'true'},{company:'legora.com'}],
  SearchEvents:[{country:'USA',limit:'100',as_of:'2026-12-01'},{query:'legaltech conferences in New York',city:'NYC',category:'dedicated_legaltech',attendance_format:'in-person',year:'2027',start_date:'2027-01-01',end_date:'2027-12-31',include_dates_pending:'true',offset:'0'},{include_dates_pending:'true',limit:'100'}],
  GetEvent:[{id:'dri-product-liability-conference-2027'}]
};

test('Every operation in the connector definition is served, and every answer matches its response schema',async()=>{
  assert.equal(swagger.host,'mcp.exhibitview.net');
  assert.equal(swagger.basePath,'/api/v1');
  for(const [path,item] of Object.entries<any>(swagger.paths)){
    const op=item.get;assert.ok(op&&Object.keys(item).length===1,path+' is GET only');
    const samples=SAMPLES[op.operationId];assert.ok(samples,'samples for '+op.operationId);
    const used=new Set(samples.flatMap(s=>Object.keys(s)));
    for(const p of op.parameters)assert.ok(used.has(p.name),`${op.operationId} sample uses ${p.name}`);
    for(const sample of samples){
      let url=swagger.basePath+path;const query=new URLSearchParams();
      for(const [k,v] of Object.entries(sample)){
        const p=op.parameters.find((x:any)=>x.name===k);assert.ok(p,`${op.operationId} has parameter ${k}`);
        if(p.in==='path')url=url.replace('{'+k+'}',encodeURIComponent(v));else query.set(k,v);
      }
      const res=await get(url+(query.size?'?'+query:''));
      assert.equal(res.status,200,op.operationId+' '+url+'?'+query);
      const problems:string[]=[];conforms(await body(res),op.responses['200'].schema,op.operationId,problems);
      assert.deepEqual(problems.slice(0,10),[],op.operationId+' '+JSON.stringify(sample));
    }
  }
});

test('Every deal and event in the data matches the connector schemas',async()=>{
  const problems:string[]=[];
  const deals=await body(await get('/api/v1/deals?include_pending=true&limit=100'));
  for(let offset=0;offset<deals.total_matches;offset+=100){
    const page=await body(await get('/api/v1/deals?include_pending=true&limit=100&offset='+offset));
    conforms(page,swagger.paths['/deals'].get.responses['200'].schema,'deals@'+offset,problems);
    for(const t of page.transactions)conforms((await body(await get('/api/v1/deals/'+encodeURIComponent(t.id)))),swagger.paths['/deals/{id}'].get.responses['200'].schema,t.id,problems);
  }
  const events=await body(await get('/api/v1/events?include_dates_pending=true&limit=100&as_of=2026-01-01'));
  for(let offset=0;offset<events.total_matches;offset+=100){
    const page=await body(await get('/api/v1/events?include_dates_pending=true&limit=100&as_of=2026-01-01&offset='+offset));
    conforms(page,swagger.paths['/events'].get.responses['200'].schema,'events@'+offset,problems);
    for(const e of page.events)conforms((await body(await get('/api/v1/events/'+encodeURIComponent(e.id)))),swagger.paths['/events/{id}'].get.responses['200'].schema,e.id,problems);
  }
  assert.deepEqual(problems.slice(0,10),[]);
});
