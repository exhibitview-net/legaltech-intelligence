import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import assert from 'node:assert/strict';
import {Client,StreamableHTTPClientTransport} from '@modelcontextprotocol/client';
import {root} from '../src/store.ts';
const guard=JSON.parse(readFileSync(resolve(root,'deployment-safety.json'),'utf8')) as {ownedDomain:string,projectName:string};
const url=new URL(process.argv[2]);
assert.equal(url.protocol,'https:');assert((url.hostname===guard.ownedDomain||url.hostname.startsWith(guard.projectName+'-'))&&url.hostname.endsWith('.vercel.app'));assert.equal(url.pathname,'/');
const token=readFileSync(resolve(root,'private/pilot-token.txt'),'utf8').trim();
const headers={authorization:'Bearer '+token};
// For a protected staging URL, authenticate with the existing Vercel CLI.
// Temporary curl config keeps application tokens out of command arguments/logs.
const run=promisify(execFile);
// CLI curl forwards --global-config to curl in CLI 55; provide the selected
// account's short-lived login through the child environment instead.
const selectedLogin=process.env.MCP_VERCEL_CONFIG?JSON.parse(readFileSync(resolve(process.env.MCP_VERCEL_CONFIG,'auth.json'),'utf8')) as {token:string}:undefined;
const cliEnv=selectedLogin?{...process.env,VERCEL_TOKEN:selectedLogin.token}:process.env;
const remoteFetch:typeof fetch=process.env.MCP_VERIFY_VERCEL==='true'?async(input,init)=>{
  const request=new Request(input,init);assert.equal(new URL(request.url).origin,url.origin);
  const temp=mkdtempSync(resolve(tmpdir(),'legaltech-vercel-request-'));
  try{
    const headerFile=resolve(temp,'headers'),bodyFile=resolve(temp,'body'),inputFile=resolve(temp,'input'),config=resolve(temp,'curl-config');
    const lines=['silent','show-error','max-time = 30','request = '+JSON.stringify(request.method),'dump-header = '+JSON.stringify(headerFile),'output = '+JSON.stringify(bodyFile)];
    for(const [k,v] of request.headers)lines.push('header = '+JSON.stringify(k+': '+v));
    if(request.method!=='GET'&&request.method!=='HEAD'){writeFileSync(inputFile,await request.text(),{mode:0o600});lines.push('data-binary = '+JSON.stringify('@'+inputFile));}
    writeFileSync(config,lines.join('\n'),{mode:0o600});
    const requestUrl=new URL(request.url);
    await run('vercel',['curl',requestUrl.pathname+requestUrl.search,'--deployment',url.origin,'--','--config',config],{cwd:root,env:cliEnv,timeout:60000,maxBuffer:200000});
    const blocks=readFileSync(headerFile,'utf8').trim().split(/\r?\n\r?\n/);const block=blocks.filter(b=>/^HTTP\//.test(b)).at(-1);assert(block);
    const status=Number(block.split('\n')[0].split(' ')[1]);const responseHeaders=new Headers();
    for(const line of block.split('\n').slice(1)){const i=line.indexOf(':');if(i>0)responseHeaders.append(line.slice(0,i).trim(),line.slice(i+1).trim());}
    return new Response([204,205,304].includes(status)?null:readFileSync(bodyFile),{status,headers:responseHeaders});
  }finally{rmSync(temp,{recursive:true,force:true});}
}:fetch;
const home=await remoteFetch(url);assert.equal(home.status,200);assert.equal(home.headers.get('content-type')?.includes('application/json'),true,'Expected application JSON, not a platform login screen');assert.equal((await home.json()).service,'ExhibitView Legaltech Deals MCP');
const health=await remoteFetch(new URL('/health',url));assert.equal(health.status,200);const healthData=await health.json();assert.equal(healthData.status,'ok');
const rejected=await remoteFetch(new URL('/mcp',url),{method:'POST'});assert.equal(rejected.status,401);
const bad=await remoteFetch(new URL('/mcp',url),{method:'POST',headers:{authorization:'Bearer invalid'}});assert.equal(bad.status,401);
const leaked=await remoteFetch(new URL('/data/transactions.json',url));assert.equal(leaked.status,404);
const client=new Client({name:'exhibitview-hosted-verifier',version:'1.0.0'});
await client.connect(new StreamableHTTPClientTransport(new URL('/mcp',url),{requestInit:{headers},fetch:remoteFetch}));
let checks;
try{
  assert.equal((await client.listTools()).tools.length,6);
  const search=await client.callTool({name:'search_transactions',arguments:{start_date:'2026-09-01',end_date:'2026-09-30',type:'funding'}});
  assert.equal((search.structuredContent as Record<string,unknown>).total_matches,6);
  const fearn=await client.callTool({name:'get_company_history',arguments:{company:'Fearn'}});assert.equal((fearn.structuredContent as Record<string,unknown>).total_transactions,1);
  const sum=await client.callTool({name:'summarize_activity',arguments:{company:'Harvey',start_date:'2026-09-01',end_date:'2026-09-30'}});
  const subtotal=(sum.structuredContent as Record<string,unknown>).disclosed_amount_subtotals as Record<string,{amount:number}>;assert.equal(subtotal['funding/USD'].amount,600000000);
  const detail=await client.callTool({name:'get_transaction',arguments:{transaction_id:'harvey-2026-09-09-funding'}});
  const transaction=(detail.structuredContent as Record<string,unknown>).transaction as {sources:unknown[]};assert.equal(transaction.sources.length,2);
  const resources=await client.listResources();assert.equal(resources.resources.length,11);
  const events=await client.callTool({name:'search_events',arguments:{as_of:'2026-10-10',year:2027,query:'Legalweek New York'}});
  const eventResult=events.structuredContent as {total_matches:number,events:{id:string}[]};assert.equal(eventResult.total_matches,1);
  const event=await client.callTool({name:'get_event',arguments:{event_id:eventResult.events[0].id}});assert.equal((event.structuredContent as {event:{claims:unknown[]}}).event.claims.length,3);
  checks=['event search deduplication','event source claims retrieval','homepage identity','health','unauthenticated rejection','invalid token rejection','raw dataset inaccessible','MCP initialization','six tools','September funding count','Fearn deduplication','Harvey subtotal','transaction source retrieval','eleven resources'];
}finally{await client.close();}
// Exercise the new public connection with no application credential at all.
const publicClient=new Client({name:'anonymous-onboarding-verifier',version:'1.0.0'});
try{
  await publicClient.connect(new StreamableHTTPClientTransport(new URL('/public/mcp',url),{fetch:remoteFetch}));
  const tools=(await publicClient.listTools()).tools;assert.equal(tools.length,6);assert(tools.every(t=>t.annotations?.readOnlyHint));
  const r=await publicClient.callTool({name:'search_transactions',arguments:{start_date:'2026-09-01',end_date:'2026-09-30',type:'funding'}});assert.equal((r.structuredContent as {total_matches:number}).total_matches,6);
  const report=await publicClient.callTool({name:'get_transaction',arguments:{transaction_id:'harvey-2026-09-09-funding'}});assert.equal((report.structuredContent as {transaction:{sources:unknown[]}}).transaction.sources.length,2);
  const sum=await publicClient.callTool({name:'summarize_activity',arguments:{company:'Harvey',start_date:'2026-09-01',end_date:'2026-09-30'}});assert.equal((sum.structuredContent as {disclosed_amount_subtotals:Record<string,{amount:number}>}).disclosed_amount_subtotals['funding/USD'].amount,600000000);
  const hist=await publicClient.callTool({name:'get_company_history',arguments:{company:'Fearn'}});assert.equal((hist.structuredContent as {total_transactions:number}).total_transactions,1);
  const events=await publicClient.callTool({name:'search_events',arguments:{as_of:'2026-10-25',year:2027,query:'Legalweek New York'}});const es=events.structuredContent as {total_matches:number,events:{id:string}[]};assert.equal(es.total_matches,1);
  const event=await publicClient.callTool({name:'get_event',arguments:{event_id:es.events[0].id}});assert.equal((event.structuredContent as {event:{review_status:string}}).event.review_status,'supplied_unverified');
  await assert.rejects(()=>publicClient.callTool({name:'delete_transactions',arguments:{}}),/not found/);
  checks.push('anonymous MCP initialization','six anonymous read-only tools','anonymous queries across all six tools','nonexistent write tool rejected');
}finally{await publicClient.close();}
const hostile=await remoteFetch(new URL('/public/mcp',url),{method:'POST',headers:{origin:'https://evil.example'}});assert.equal(hostile.status,403);
const oversized=await remoteFetch(new URL('/public/mcp',url),{method:'POST',body:'x'.repeat(66000)});assert.equal(oversized.status,413);
const options=await remoteFetch(new URL('/public/mcp',url),{method:'OPTIONS',headers:{origin:'https://claude.ai'}});assert.equal(options.status,204);assert.equal(options.headers.get('access-control-allow-origin'),'https://claude.ai');
for(const p of ['/private/pilot-token.txt','/.env.local'])assert.equal((await remoteFetch(new URL(p,url))).status,404);
checks.push('hostile public origin rejected','oversized public request rejected','allowed-origin CORS preflight','private credentials inaccessible');
const result={verified_at:new Date().toISOString(),base_url:url.origin,platform_authentication:process.env.MCP_VERIFY_VERCEL==='true'?'existing Vercel CLI login':'none',dataset_version:healthData.dataset_version,checks};
writeFileSync(resolve(root,'docs/last-hosted-verification.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
