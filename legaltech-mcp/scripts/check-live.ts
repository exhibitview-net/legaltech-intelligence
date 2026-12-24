// Pre-release check for the public MCP: runs the three manual test rounds as one command.
//
// Why: every data update (every two weeks) can break a known answer, a search phrasing, a source
// link or the server itself, and the manual test rounds took an afternoon. This script asks the
// live (or local) server the same questions over plain HTTP, with no AI calls, and exits 1 if
// anything a reader would notice is wrong. See "Before every data update" in DEPLOY.md.
//
// Usage:
//   npm run check:live                                   production
//   npm run check:live -- http://localhost:8787/public/mcp   local `wrangler dev` (or MCP_URL=...)
//   npm run check:live -- --skip-links                   skip the source link check (quick run)
//   PRIVATE_TERMS="name1,name2" npm run check:live       names that must never appear in output
//
// Writes check-live-report.json (gitignored) with every result.
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const root=fileURLToPath(new URL('../',import.meta.url));
const argv=process.argv.slice(2);
const skipLinks=argv.includes('--skip-links');
let endpoint=new URL(argv.find(a=>!a.startsWith('--'))||process.env.MCP_URL||'https://mcp.exhibitview.net/public/mcp');
if(endpoint.pathname==='/'||endpoint.pathname==='')endpoint=new URL('/public/mcp',endpoint);
const origin=endpoint.origin;
const privateTerms=(process.env.PRIVATE_TERMS||'').split(',').map(s=>s.trim()).filter(Boolean);
const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const privateRe=privateTerms.length?new RegExp(privateTerms.map(escape).join('|'),'i'):null;

// ---- Expected facts. Update these when the data legitimately changes. ----
const FACTS={
  decWindow:{start:'2026-12-11',end:'2026-12-22',companies:['Ajax','Bonsai Legal','Parachute','Legly','Zeno']},
  zeno:{id:'zeno-2026-12-18-acquisition',noteText:'EUR 20M upfront',completion:'2026-12-18'},
  harveyBuys:['Hexus','Lume','Benchmark','Guardrails AI','Aida'],
  decCompletions:['Zeno','Nav Technologies'],
  legalweekStart:'2027-03-01',
  usQ1Min:12,
  eventsAsOf:'2026-12-22', // fixed so date-relative counts stay stable after the date passes
  oldIds:['rasa-legal-2026-05-19-funding','magnar-2026-09-09-funding'],
};
const ROUND_RE=/^(Pre-seed|Seed|Pre-Series A|Series [A-E](-\d+)?|Growth|Strategic)$/;
const CATEGORIES=new Set(['contracts','litigation_and_discovery','intellectual_property','legal_research','legal_operations','billing','courts','immigration','other_legaltech','unclassified']);
const CURRENCIES=new Set(['USD','EUR','GBP','AUD','BRL']);
// Hosts that routinely block scripted requests; their refusals are reported as "blocked", not "check".
const BOT_BLOCKING_HOSTS=['sec.gov','globenewswire.com','businesswire.com','law.com','prnewswire.com','reuters.com','bloomberg.com','wsj.com','ft.com','linkedin.com','crunchbase.com','x.com','twitter.com','pitchbook.com','forbes.com','yahoo.com','medium.com','axios.com','thomsonreuters.com','cbinsights.com','marketwatch.com','accesswire.com','newswire.ca','einpresswire.com','americanbar.org','finsmes.com','acc.com','clio.com','globallegalpost.com','eu-startups.com','web.archive.org','streetinsider.com','prweb.com','legaltechnology.com'];
const BROWSER_UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// ---- Results ----
type Status='pass'|'fail'|'warn'|'skip';
type Result={group:string,name:string,status:Status,detail?:string};
const results:Result[]=[];
let group='';
const mark={pass:'PASS',fail:'FAIL',warn:'WARN',skip:'SKIP'};
function record(status:Status,name:string,detail?:string){
  results.push({group,name,status,detail});
  console.log(`  ${mark[status]}  ${name}${detail?'  ('+detail+')':''}`);
}
const ok=(cond:boolean,name:string,detail?:string)=>record(cond?'pass':'fail',name,detail);
async function check(name:string,fn:()=>Promise<void>){
  try{await fn();}catch(e){record('fail',name,'error: '+(e instanceof Error?e.message:String(e)));}
}
function startGroup(name:string){
  if(group)summarizeGroup(group);
  group=name;console.log('\n'+name);
}
function summarizeGroup(g:string){
  const r=results.filter(x=>x.group===g),n=(s:Status)=>r.filter(x=>x.status===s).length;
  console.log(`  ${g}: ${n('pass')} passed, ${n('fail')} failed${n('warn')?', '+n('warn')+' warnings':''}${n('skip')?', '+n('skip')+' skipped':''}`);
}

// ---- HTTP helpers. Every body is kept for the leak scan in group 6. ----
const seenBodies:string[]=[];
let rpcId=0;
async function post(body:string,headers:Record<string,string>={}){
  const res=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json',accept:'application/json, text/event-stream',...headers},body,signal:AbortSignal.timeout(30000)});
  const text=await res.text();seenBodies.push(text);
  return {status:res.status,text};
}
async function rpc(method:string,params?:unknown,headers:Record<string,string>={}){
  const r=await post(JSON.stringify({jsonrpc:'2.0',id:++rpcId,method,...(params===undefined?{}:{params})}),headers);
  let json:any=null;
  try{json=JSON.parse(r.text);}catch{const line=r.text.split('\n').find(l=>l.startsWith('data:'));if(line)json=JSON.parse(line.slice(5));}
  return {...r,json};
}
type ToolResult={httpStatus:number,isError:boolean,data:any,text:string,rpcError?:any};
async function tool(name:string,args:Record<string,unknown>):Promise<ToolResult>{
  const r=await rpc('tools/call',{name,arguments:args});
  const res=r.json?.result;
  const text=res?.content?.map((c:any)=>c.text||'').join('\n')||JSON.stringify(r.json?.error||r.text).slice(0,500);
  return {httpStatus:r.status,isError:!!res?.isError||!!r.json?.error,data:res?.structuredContent,text,rpcError:r.json?.error};
}
async function getText(path:string,headers:Record<string,string>={}){
  const res=await fetch(new URL(path,origin),{headers,signal:AbortSignal.timeout(30000)});
  const text=await res.text();seenBodies.push(text);return {status:res.status,text};
}
async function pool<T,R>(items:T[],n:number,fn:(x:T)=>Promise<R>):Promise<R[]>{
  const out:R[]=new Array(items.length);let i=0;
  await Promise.all(Array.from({length:Math.min(n,items.length)},async()=>{while(i<items.length){const k=i++;out[k]=await fn(items[k]);}}));
  return out;
}
const names=(list:any[]|undefined,key='company')=>(list||[]).map(t=>String(t[key]??t.company_name??t.name??''));
const hasName=(list:string[],want:string)=>list.some(n=>n.toLowerCase()===want.toLowerCase());
const missing=(list:string[],want:string[])=>want.filter(w=>!hasName(list,w));
// A clean error: HTTP 200 with isError or a JSON-RPC error, a short message and no stack trace or file path.
const cleanError=(r:ToolResult)=>r.httpStatus===200&&r.isError&&r.text.length<2000&&!/\bat .+\(|\.ts:\d|\.js:\d|node_modules|\/Users\//.test(r.text);

console.log(`Checking ${endpoint.href}${skipLinks?' (links skipped)':''}`);
const toolsList=await rpc('tools/list');
const toolNames=new Set<string>((toolsList.json?.result?.tools||[]).map((t:any)=>t.name));
const toolDefs=new Map<string,any>((toolsList.json?.result?.tools||[]).map((t:any)=>[t.name,t]));
if(!toolNames.size){console.error(`tools/list failed (HTTP ${toolsList.status}): ${toolsList.text.slice(0,300)}`);process.exit(1);}

// ======================= 1. Question list =======================
startGroup('1. Question list (expected facts)');
await check('Deals 11 to 22 Dec 2026',async()=>{
  const r=await tool('search_transactions',{start_date:FACTS.decWindow.start,end_date:FACTS.decWindow.end,limit:100});
  const miss=missing(names(r.data?.transactions),FACTS.decWindow.companies);
  ok(!r.isError&&!miss.length,'Deals 11 to 22 Dec 2026 include '+FACTS.decWindow.companies.join(', '),miss.length?'missing: '+miss.join(', '):`${r.data?.total_matches} deals`);
});
await check('Zeno get_transaction',async()=>{
  const r=await tool('get_transaction',{transaction_id:FACTS.zeno.id});
  const t=r.data?.transaction;
  const allNotes=[...(t?.notes||[]),...(t?.milestones||[]).map((m:any)=>m.notes||'')].join(' ');
  ok(!r.isError&&allNotes.includes(FACTS.zeno.noteText),`Zeno note has "${FACTS.zeno.noteText}"`,r.isError?r.text.slice(0,120):undefined);
  const comp=(t?.milestones||[]).find((m:any)=>m.kind==='completion');
  ok(comp?.date===FACTS.zeno.completion,`Zeno completion milestone ${FACTS.zeno.completion}`,comp?'got '+comp.date:'no completion milestone');
});
await check('Harvey acquisitions',async()=>{
  const r=await tool('get_company_history',{company:'Harvey',include_pending:true});
  const buys=(r.data?.transactions||[]).filter((t:any)=>/acquisition/.test(t.type)&&/harvey/i.test(t.buyer||'')).map((t:any)=>String(t.company_name??t.company));
  const miss=missing(buys,FACTS.harveyBuys);
  ok(!miss.length&&buys.length===FACTS.harveyBuys.length,`Harvey history has ${FACTS.harveyBuys.length} acquisitions`,`got ${buys.length}: ${buys.join(', ')}${miss.length?'; missing '+miss.join(', '):''}`);
});
await check('December completions',async()=>{
  const r=await tool('search_transactions',{start_date:'2026-12-01',end_date:'2026-12-31',date_basis:'completion',include_pending:true,limit:100});
  const miss=missing(names(r.data?.transactions),FACTS.decCompletions);
  ok(!r.isError&&!miss.length,'Completions in Dec 2026 include '+FACTS.decCompletions.join(' and '),miss.length?'missing: '+miss.join(', '):`${r.data?.total_matches} completions`);
});
await check('Legalweek 2027',async()=>{
  const r=await tool('search_events',{query:'Legalweek',year:2027,as_of:FACTS.eventsAsOf});
  const e=(r.data?.events||[]).find((x:any)=>/legalweek/i.test(x.name)&&x.edition_year===2027);
  ok(e?.start_date===FACTS.legalweekStart,`Legalweek 2027 starts ${FACTS.legalweekStart}`,e?'got '+e.start_date:'event not found');
});
await check('US events Q1 2027',async()=>{
  const r=await tool('search_events',{country:'United States',start_date:'2027-01-01',end_date:'2027-03-31',as_of:FACTS.eventsAsOf,limit:100});
  const n=r.data?.total_matches??0;
  ok(n>=FACTS.usQ1Min,`US events in Q1 2027: at least ${FACTS.usQ1Min}`,`got ${n}`);
});
await check('2025 search',async()=>{
  const r=await tool('search_transactions',{start_date:'2025-01-01',end_date:'2025-12-31',limit:100});
  const list=r.data?.transactions||[];
  const bad=list.filter((t:any)=>!(t.milestones||[]).some((m:any)=>m.kind==='completion'&&String(m.date).startsWith('2026')));
  ok(!r.isError&&!bad.length,'A 2025 search returns only deals that closed in 2026',bad.length?'not closed in 2026: '+bad.map((t:any)=>t.id).join(', '):`${list.length} record(s)`);
});
await check('Full-year summary',async()=>{
  const r=await tool('summarize_activity',{start_date:'2026-01-01',end_date:'2026-12-31'});
  const d=r.data||{};
  const monthSum=Object.values(d.by_month||{}).reduce((a:number,m:any)=>a+(m.unique_transactions||0),0);
  ok(monthSum===d.unique_transactions,'Full-year monthly counts sum to the total',`months ${monthSum}, total ${d.unique_transactions}`);
  const keys=Object.keys(d.disclosed_amount_subtotals||{});
  const badKeys=keys.filter(k=>{const c=k.split('/')[1];return !c||!CURRENCIES.has(c);});
  ok(keys.length>0&&!badKeys.length,'Full-year subtotals keep currencies apart',badKeys.length?'mixed or unknown: '+badKeys.join(', '):keys.join(', '));
});

// ======================= 2. Phrasing =======================
startGroup('2. Phrasing');
const ev=(args:Record<string,unknown>)=>tool('search_events',{as_of:FACTS.eventsAsOf,...args});
await check('Events in New York',async()=>{const r=await ev({query:'legaltech conferences in New York'});ok((r.data?.total_matches??0)>0,'"legaltech conferences in New York" finds events',`${r.data?.total_matches??0} found`);});
await check('Buyer lookups',async()=>{
  // What a company bought must show up whether the assistant uses company+type or the buyer filter.
  for(const args of [{company:'Legora',type:'acquisition'},{buyer:'Legora'}]){const r=await tool('search_transactions',args);ok(hasName(names(r.data?.transactions),'Wexler'),`search_transactions(${JSON.stringify(args)}) finds Wexler`,`${r.data?.total_matches??0} found`);}
});
await check('Page versions',async()=>{
  // The citation examples on the public pages must name the versions the server is serving.
  const h=await (await fetch(new URL('/health',origin),{signal:AbortSignal.timeout(30000)})).json();
  for(const path of ['/usage','/llms.txt']){const t=await (await fetch(new URL(path,origin),{signal:AbortSignal.timeout(30000)})).text();
    ok(t.includes(`version ${h.dataset_version},`)&&t.includes(`version ${h.events_version},`),`${path} cites ${h.dataset_version} and ${h.events_version}`);}
});
await check('AI contract review',async()=>{const r=await tool('search_transactions',{query:'AI contract review startups acquired',include_pending:true,limit:100});ok(hasName(names(r.data?.transactions),'Legly'),'"AI contract review startups acquired" finds Legly',`${r.data?.total_matches??0} found`);});
await check('Misspelling',async()=>{const r=await ev({query:'legalwek',include_dates_pending:true});ok((r.data?.events||[]).some((e:any)=>/legalweek/i.test(e.name)),'"legalwek" finds Legalweek',`${r.data?.total_matches??0} found`);});
await check('Country alias',async()=>{
  const a=await ev({country:'USA',include_dates_pending:true,limit:100}),b=await ev({country:'United States',include_dates_pending:true,limit:100});
  ok((a.data?.total_matches??-1)===(b.data?.total_matches??-2)&&(b.data?.total_matches??0)>0,'Country "USA" equals "United States"',`${a.data?.total_matches} vs ${b.data?.total_matches}`);
});
await check('City accents',async()=>{const r=await ev({city:'Zurich',include_dates_pending:true});ok((r.data?.events||[]).some((e:any)=>e.city==='Zürich'),'City "Zurich" finds the Zürich record',`${r.data?.total_matches??0} found`);});
await check('Company domain',async()=>{const r=await tool('search_transactions',{company:'harvey.ai'});ok((r.data?.total_matches??0)>0,'Company "harvey.ai" finds deals',`${r.data?.total_matches??0} found`);});
await check('Category case',async()=>{const r=await tool('search_transactions',{category:'Contracts'});ok((r.data?.total_matches??0)>0,'Category "Contracts" finds deals',`${r.data?.total_matches??0} found`);});
await check('Round case',async()=>{const r=await tool('search_transactions',{round:'series b'});ok((r.data?.total_matches??0)>0,'Round "series b" finds deals',`${r.data?.total_matches??0} found`);});
await check('Japanese name',async()=>{const r=await tool('search_transactions',{company:'マンツク',include_pending:true});ok(hasName(names(r.data?.transactions),'MNTSQ'),'Company "マンツク" finds MNTSQ',`${r.data?.total_matches??0} found`);});
for(const id of FACTS.oldIds)await check('Old ID '+id,async()=>{const r=await tool('get_transaction',{transaction_id:id});ok(!r.isError&&!!r.data?.transaction,`Old ID ${id} still resolves`,r.isError?r.text.slice(0,120):'now '+r.data.transaction.id);});
// Features another workstream is adding: run when present, skip with a note when not.
await check('resolve_company',async()=>{
  if(!toolNames.has('resolve_company'))return record('skip','resolve_company','tool not on this server yet');
  const props=toolDefs.get('resolve_company')?.inputSchema?.properties||{};
  const key=(toolDefs.get('resolve_company')?.inputSchema?.required||[])[0]||Object.keys(props).find(k=>k!=='telemetry')||'company';
  const r=await tool('resolve_company',{[key]:'harvey.ai'});
  ok(!r.isError&&/harvey/i.test(r.text),'resolve_company("harvey.ai") names Harvey',r.isError?r.text.slice(0,120):undefined);
  // Zeno (the startup) must not pick up Zeno Ventures' investments; legal endings like AB are ignored.
  const z=JSON.parse((await tool('resolve_company',{[key]:'Zeno'})).text);
  ok(z.matches?.[0]?.company==='Zeno'&&!z.matches[0].roles.includes('investor'),'resolve_company("Zeno") is the startup only, not Zeno Ventures',JSON.stringify(z.matches?.[0]?.roles));
  const l=JSON.parse((await tool('resolve_company',{[key]:'Legly AB'})).text);
  ok(l.matches?.[0]?.company==='Legly','resolve_company("Legly AB") finds Legly',l.status);
});
await check('Reference resource',async()=>{
  const r=await rpc('resources/list');
  const ref=(r.json?.result?.resources||[]).filter((x:any)=>/reference/i.test(x.uri+' '+x.name));
  if(!ref.length)return record('skip','Reference resource','no reference resource on this server yet');
  for(const x of ref){const c=await rpc('resources/read',{uri:x.uri});const text=(c.json?.result?.contents||[]).map((y:any)=>y.text||'').join('');ok(text.length>50,`Resource ${x.uri} reads`,`${text.length} chars`);}
});
await check('Prompts',async()=>{
  const r=await rpc('prompts/list');
  if(r.json?.error||!r.json?.result?.prompts?.length)return record('skip','Prompts','no prompts on this server yet');
  for(const p of r.json.result.prompts){
    const args=Object.fromEntries((p.arguments||[]).filter((a:any)=>a.required).map((a:any)=>[a.name,/date/i.test(a.name)?'2026-12-01':'Harvey']));
    const g=await rpc('prompts/get',{name:p.name,arguments:args});
    ok(!g.json?.error&&(g.json?.result?.messages?.length??0)>0,`Prompt ${p.name} returns messages`,g.json?.error?.message);
  }
});

// ======================= 3. Bad input =======================
startGroup('3. Bad input');
await check('Reversed dates',async()=>{const r=await tool('search_transactions',{start_date:'2026-12-31',end_date:'2026-01-01'});ok(cleanError(r),'Reversed dates give a clean error',r.text.replace(/\s+/g,' ').slice(0,100));});
await check('Impossible date',async()=>{const r=await tool('search_transactions',{start_date:'2026-02-30',end_date:'2026-03-10'});ok(cleanError(r),'2026-02-30 gives a clean error',r.text.replace(/\s+/g,' ').slice(0,100));});
await check('Impossible event date',async()=>{const r=await tool('search_events',{start_date:'2027-02-30'});ok(cleanError(r),'Event date 2027-02-30 gives a clean error',r.text.replace(/\s+/g,' ').slice(0,100));});
await check('Unknown ID',async()=>{const r=await tool('get_transaction',{transaction_id:'no-such-company-2026-01-01-funding'});ok(cleanError(r)&&/not found/i.test(r.text),'Unknown transaction ID gives not found');});
await check('Path traversal deal',async()=>{const r=await tool('get_transaction',{transaction_id:'../../etc/passwd'});ok(cleanError(r)&&/not found/i.test(r.text),'"../../etc/passwd" as a deal ID gives not found');});
await check('Path traversal event',async()=>{const r=await tool('get_event',{event_id:'../../etc/passwd'});ok(cleanError(r)&&/not found/i.test(r.text),'"../../etc/passwd" as an event ID gives not found');});
await check('SQL-style query',async()=>{const r=await tool('search_transactions',{query:"' OR 1=1 --"});ok(r.httpStatus===200&&!r.isError&&typeof r.data?.total_matches==='number',`"' OR 1=1 --" returns results without a crash`,`${r.data?.total_matches} found`);});
await check('Unknown tool',async()=>{const r=await tool('delete_transactions',{});ok(r.httpStatus===200&&r.isError,'Unknown tool is rejected');});
await check('Broken JSON',async()=>{const r=await post('{"jsonrpc":"2.0",');ok(r.status===400,'Broken JSON is rejected',`HTTP ${r.status}`);});
await check('Large body',async()=>{
  // The server can answer 413 and close before the upload finishes; a reset during upload is also a refusal.
  try{const r=await post('{"x":"'+'a'.repeat(1_100_000)+'"}');ok(r.status===413,'A body over 1 MB is rejected with 413',`HTTP ${r.status}`);}
  catch(e:any){const code=e?.cause?.code||'';ok(/ECONNRESET|EPIPE|UND_ERR_SOCKET/.test(code),'A body over 1 MB is rejected with 413',`connection closed during upload (${code||e?.message})`);}
});

// ======================= 4. Data hygiene =======================
startGroup('4. Data hygiene');
async function pageAll(name:string,args:Record<string,unknown>,key:string){
  const all:any[]=[];let offset:number|null=0,total=0,pages=0;
  while(offset!==null&&pages<50){
    const r=await tool(name,{...args,limit:100,offset});
    if(r.isError)throw new Error(`${name} failed: ${r.text.slice(0,120)}`);
    all.push(...(r.data?.[key]||[]));total=r.data?.total_matches??all.length;offset=r.data?.next_offset??null;pages++;
  }
  return {all,total};
}
let deals:any[]=[],events:any[]=[];
await check('Pull all deals',async()=>{
  // Wide dates so earlier-announced deals with 2026 milestones are included too.
  const r=await pageAll('search_transactions',{start_date:'2000-01-01',end_date:'2099-12-31',include_pending:true},'transactions');
  deals=r.all;ok(deals.length===r.total&&deals.length>0,'All deals pulled with paging',`${deals.length} of ${r.total}`);
});
await check('Pull all events',async()=>{
  const r=await pageAll('search_events',{include_dates_pending:true,as_of:'2000-01-01'},'events');
  events=r.all;ok(events.length===r.total&&events.length>0,'All events pulled with paging',`${events.length} of ${r.total}`);
});
const list=(xs:string[],n=8)=>xs.slice(0,n).join(', ')+(xs.length>n?` and ${xs.length-n} more`:'');
const dupes=(ids:string[])=>[...new Set(ids.filter((x,i)=>ids.indexOf(x)!==i))];
if(deals.length){
  const d=dupes(deals.map(t=>t.id));ok(!d.length,'No duplicate deal IDs',d.length?list(d):undefined);
  const badDate=deals.filter(t=>{const m=String(t.id).match(/\d{4}-\d{2}-\d{2}/);return m?m[0]!==t.announcement_date:!!t.announcement_date;});
  ok(!badDate.length,'Each deal ID date equals its announcement date',badDate.length?list(badDate.map(t=>`${t.id} (${t.announcement_date})`)):undefined);
  const badRound=deals.filter(t=>t.round!=null&&!ROUND_RE.test(t.round));
  ok(!badRound.length,'Round labels come from the allowed set',badRound.length?list(badRound.map(t=>`${t.id}: "${t.round}"`)):[...new Set(deals.map(t=>t.round).filter(Boolean))].join(', '));
  const badCat=deals.filter(t=>!CATEGORIES.has(t.category));
  ok(!badCat.length,'Categories are only the 10 canonical ones',badCat.length?list(badCat.map(t=>`${t.id}: "${t.category}"`)):undefined);
  const noSrc=deals.filter(t=>!(t.sources||[]).some((s:any)=>s.url));
  ok(!noSrc.length,'Every deal has at least one source',noSrc.length?list(noSrc.map(t=>t.id)):undefined);
  const badCur=deals.flatMap(t=>(t.milestones||[]).filter((m:any)=>m.amount&&!CURRENCIES.has(m.amount.currency)).map((m:any)=>`${t.id}: ${m.amount.currency}`));
  ok(!badCur.length,'Currencies are only USD, EUR, GBP, AUD, BRL',badCur.length?list(badCur):undefined);
}
if(events.length){
  const d=dupes(events.map(e=>e.id));ok(!d.length,'No duplicate event IDs',d.length?list(d):undefined);
  const noSrc=events.filter(e=>!(e.source_urls||[]).length);
  ok(!noSrc.length,'Every event has at least one source',noSrc.length?list(noSrc.map(e=>e.id)):undefined);
  const withheld=events.filter(e=>e.start_date&&(e.notes||[]).some((n:string)=>/dates? (?:are |stay |remain )?withheld|no dates? (?:is |are )?given/i.test(n)));
  ok(!withheld.length,'No dated event says its dates are withheld',withheld.length?list(withheld.map(e=>`${e.id} (${e.start_date})`)):undefined);
}
await check('Public notes',async()=>{
  const texts:[string,string][]=[];
  for(const t of deals){(t.notes||[]).forEach((n:string,i:number)=>texts.push([`${t.id} notes[${i}]`,n]));(t.milestones||[]).forEach((m:any,i:number)=>m.notes&&texts.push([`${t.id} milestone ${i}`,m.notes]));}
  for(const e of events)(e.notes||[]).forEach((n:string,i:number)=>texts.push([`${e.id} notes[${i}]`,n]));
  // Reuse the build's own patterns (scripts/public_notes.py: CHATTER and PRIVATE_TERMS) so the two never drift apart.
  const py=`import json,sys\nfrom public_notes import CHATTER,PRIVATE\nrows=json.load(sys.stdin)\nprint(json.dumps([[w,t,(CHATTER.search(t) or PRIVATE.search(t)).group(0)] for w,t in rows if CHATTER.search(t) or PRIVATE.search(t)]))`;
  const p=spawnSync('python3',['-c',py],{cwd:resolve(root,'scripts'),input:JSON.stringify(texts),encoding:'utf8',env:process.env,maxBuffer:20_000_000});
  if(p.status!==0)throw new Error('python3 check failed: '+(p.stderr||'').slice(0,200));
  const bad=JSON.parse(p.stdout) as [string,string,string][];
  ok(!bad.length,`No internal working notes or private names in ${texts.length} public notes`,bad.length?bad.slice(0,8).map(([w,,m])=>`${w} has "${privateRe&&privateRe.test(m)?'a PRIVATE_TERMS name':m}"`).join('; ')+(bad.length>8?` and ${bad.length-8} more`:''):undefined);
  if(!privateTerms.length)record('warn','Private names check','PRIVATE_TERMS is not set, so private names were not checked');
});

// ======================= 5. Links =======================
startGroup('5. Links');
// Verdicts: broken (404, 410, no such domain, connection refused) fails the run. Anything else that
// is not a 2xx/3xx (403, 429, timeouts, 5xx) is usually a site refusing scripts, so it is a warning:
// "blocked" for known bot-blocking hosts, "check" (open it in a browser) for the rest.
type Verdict='ok'|'broken'|'check'|'blocked';
type LinkResult={url:string,status?:number,error?:string,verdict:Verdict};
let linkProblems:(LinkResult&{records:string[]})[]=[];
if(skipLinks)record('skip','Source links','--skip-links given');
else await check('Source links',async()=>{
  const users=new Map<string,Set<string>>();
  const add=(u:unknown,id:string)=>{if(typeof u!=='string'||!/^https?:\/\//.test(u))return;if(!users.has(u))users.set(u,new Set());users.get(u)!.add(id);};
  for(const t of deals)for(const s of t.sources||[])add(s.url,t.id);
  for(const e of events)for(const u of e.source_urls||[])add(u,e.id);
  const urls=[...users.keys()];
  console.log(`  checking ${urls.length} unique source links (about 2 minutes)...`);
  const botHost=(u:string)=>{const h=new URL(u).hostname.replace(/^www\./,'');return BOT_BLOCKING_HOSTS.some(b=>h===b||h.endsWith('.'+b));};
  const probe=async(url:string):Promise<LinkResult>=>{
    let last:{status?:number,error?:string}={};
    for(const method of ['HEAD','GET']){
      try{
        const res=await fetch(url,{method,redirect:'follow',headers:{'user-agent':BROWSER_UA,accept:'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8','accept-language':'en-US,en;q=0.9'},signal:AbortSignal.timeout(15000)});
        await res.body?.cancel().catch(()=>{});
        last={status:res.status};
        if(res.status<400)return {url,status:res.status,verdict:'ok'};
      }catch(e:any){
        const code=e?.cause?.code||e?.name||'error';
        last={error:code==='TimeoutError'||code==='AbortError'?'timeout':code};
        if(code==='ENOTFOUND')break;
      }
    }
    if(last.status===404||last.status===410||last.error==='ENOTFOUND'||last.error==='ECONNREFUSED')return {url,...last,verdict:'broken'};
    return {url,...last,verdict:botHost(url)?'blocked':'check'};
  };
  const checked=await pool(urls,8,probe);
  const bad=checked.filter(c=>c.verdict!=='ok').map(c=>({...c,records:[...users.get(c.url)!]}));
  linkProblems=bad;
  const n=(v:Verdict)=>bad.filter(b=>b.verdict===v).length;
  ok(!n('broken'),'No dead source links (404, 410, unknown domain, refused)',`${urls.length} checked, ${n('broken')} dead`);
  if(n('check'))record('warn','Links that refused the script',`${n('check')}; open them in a browser`);
  if(n('blocked'))record('warn','Links on known bot-blocking sites',`${n('blocked')}; normal for these sites`);
  // A record whose every source link is dead has no evidence left.
  const deadOnly=[...new Set(bad.flatMap(b=>b.records))].filter(id=>[...users].filter(([,ids])=>ids.has(id)).every(([u])=>bad.some(b=>b.url===u&&b.verdict==='broken')));
  ok(!deadOnly.length,'No record has only dead source links',deadOnly.length?list(deadOnly):undefined);
  if(bad.length){
    const order:Verdict[]=['broken','check','blocked'];
    console.log('\n  Status    Verdict  URL\n                     -> records using it');
    for(const b of bad.sort((x,y)=>order.indexOf(x.verdict)-order.indexOf(y.verdict)))console.log(`  ${String(b.status??b.error).slice(0,9).padEnd(9)} ${b.verdict.padEnd(8)} ${b.url}\n                     -> ${b.records.join(', ')}`);
  }
});

// ======================= 6. Server =======================
startGroup('6. Server');
await check('Health',async()=>{
  const r=await getText('/health');let h:any={};try{h=JSON.parse(r.text);}catch{}
  ok(r.status===200&&h.status==='ok'&&!!h.dataset_version&&!!h.events_version,'/health is ok with data versions',`${h.status}, ${h.dataset_version}, ${h.events_version}`);
  const dv=(await tool('search_transactions',{limit:1})).data?.dataset_version;
  if(dv)ok(dv===h.dataset_version,'Tools serve the same dataset version as /health',dv);
});
await check('Burst',async()=>{
  const statuses=await pool(Array.from({length:60},(_,i)=>i),20,async()=>(await rpc('tools/list')).status);
  const non200=statuses.filter(s=>s!==200);
  ok(!non200.length,'60 rapid tools/list calls all return 200',non200.length?`${non200.length} failed: ${[...new Set(non200)].join(', ')}`:undefined);
});
await check('Python client',async()=>{const r=await rpc('tools/list',undefined,{'user-agent':'Python-urllib/3.12'});ok(r.status===200&&!!r.json?.result?.tools,'A Python-urllib User-Agent gets 200',`HTTP ${r.status}`);});
await check('Leak scan',async()=>{
  for(const p of ['/','/service','/llms.txt'])await getText(p).catch(()=>{});
  const all=seenBodies.join('\n');
  const find=(re:RegExp)=>{const m=all.match(re);return m?m[0]:null;};
  const priv=privateRe?find(privateRe):null;
  if(privateRe)ok(!priv,`Responses contain none of the ${privateTerms.length} PRIVATE_TERMS names`,priv?'found one (not printed); search the report bodies by hand':undefined);
  else record('warn','Private names in responses','PRIVATE_TERMS is not set, so private names were not checked');
  const path=find(/\/Users\/[^\s"']+|\/home\/[a-z][^\s"']*|[A-Z]:\\\\[^\s"']+|file:\/\/[^\s"']+/);
  ok(!path,'Responses contain no local file paths',path?'found: '+path.slice(0,80):undefined);
  const wd=find(/[a-z0-9.-]*workers\.dev/i);
  ok(!wd,'Responses contain no workers.dev address',wd?'found: '+wd:undefined);
  console.log(`  scanned ${seenBodies.length} responses, ${Math.round(all.length/1024)} KB`);
});
summarizeGroup(group);

// ======================= Summary and report =======================
const count=(s:Status)=>results.filter(r=>r.status===s).length;
console.log(`\nTotal: ${count('pass')} passed, ${count('fail')} failed, ${count('warn')} warnings, ${count('skip')} skipped`);
if(count('fail')){console.log('\nFailures:');for(const r of results.filter(x=>x.status==='fail'))console.log(`  [${r.group.split('.')[0]}] ${r.name}${r.detail?'  ('+r.detail+')':''}`);}
const report={checked_at:new Date().toISOString(),endpoint:endpoint.href,links_checked:!skipLinks,private_terms_set:privateTerms.length>0,
  totals:{pass:count('pass'),fail:count('fail'),warn:count('warn'),skip:count('skip')},results,
  link_problems:linkProblems.map(({url,status,error,verdict,records})=>({url,status:status??error,verdict,records}))};
writeFileSync(resolve(root,'check-live-report.json'),JSON.stringify(report,null,2)+'\n');
console.log('Report saved to check-live-report.json');
process.exit(count('fail')?1:0);
