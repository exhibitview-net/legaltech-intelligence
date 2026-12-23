import {test,after} from 'node:test';
import {request} from 'node:http';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync,cpSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {Client,InMemoryTransport,StreamableHTTPClientTransport} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import {importDataset,openStore,root} from '../src/store.ts';
import {search,history,summarize,details} from '../src/queries.ts';
import {dateSchema} from '../src/schema.ts';
import {createMcpServer} from '../src/mcp.ts';
import {startHttp} from '../src/http.ts';

const dir=mkdtempSync(join(tmpdir(),'legaltech-mcp-tests-'));
const db=join(dir,'deals.sqlite');importDataset(undefined,db);const store=openStore(db);
after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
const september={start_date:'2026-09-01',end_date:'2026-09-30'};
const april={start_date:'2026-04-01',end_date:'2026-04-30'};
const august={start_date:'2026-08-01',end_date:'2026-08-31'};

test('September default funding excludes pending and the earlier Fearn round',()=>{
  // 9 since the 2026-12-11 update: Codex dated Charikaty and Arkivia to September and added EnforceShield.
  const s=search(store,{...september,type:'funding'});assert.equal(s.total_matches,9);
  assert.deepEqual(s.transactions.map(t=>t.company).sort(),['Arkivia','Chamelio','Charikaty','Concorda','EnforceShield','Harvey','Iusful','Magnar','Noxtua']);
  const pending=search(store,{...september,type:'funding',include_pending:true});assert.equal(pending.total_matches,14);assert(!pending.transactions.some(t=>t.company==='Fearn'));
});
test('Fearn is one June transaction with September later-coverage evidence',()=>{
  const h=history(store,'Fearn',true);assert.equal(h.total_transactions,1);assert.equal(h.transactions[0].announcement_date,'2026-06-10');
  assert.equal(h.transactions[0].report_evidence.length,2);assert.equal(search(store,{...september,company:'Fearn',date_basis:'activity',include_pending:true}).total_matches,0);
});
test('Harvey September is one round with US$600M in two components',()=>{
  const s=summarize(store,{...september,company:'Harvey'});assert.equal(s.unique_transactions,1);assert.equal(s.disclosed_amount_subtotals['funding/USD'].amount,600000000);
  // 4 since the 2026-12-11 update added Harvey's October acquisition of Aida (Harvey as buyer).
  const h=history(store,'Harvey');assert.equal(h.total_transactions,4);assert.equal(h.transactions[2].milestones[0].kind,'announcement');
});
test('Wordsmith August is an extension of the June round',()=>{
  assert.equal(search(store,{...august,company:'Wordsmith'}).total_matches,0);
  const s=summarize(store,{...august,company:'Wordsmith',date_basis:'activity'});assert.equal(s.unique_transactions,1);assert.equal(s.disclosed_amount_subtotals['funding/USD'].amount,14000000);
  assert.equal(history(store,'Wordsmith').total_transactions,1);
});
test('Legora April extension excludes the March US$550M and company history includes acquisitions',()=>{
  const s=summarize(store,{...april,company:'Legora',date_basis:'activity'});assert.equal(s.disclosed_amount_subtotals['funding/USD'].amount,50000000);
  // 7 since the 2026-12-11 update added the October US$550M Series E (a second funding record) and the June Cadastral acquisition.
  const h=history(store,'Legora');
  assert.equal(h.total_transactions,7);assert.equal(h.transactions.filter(t=>t.type==='funding').length,2);
});
test('Doctrine April announcement and September completion are one acquisition',()=>{
  const h=history(store,'Doctrine');const t=h.transactions.find(t=>t.company_name==='Doctrine');assert(t);assert.equal(t.milestones.length,2);
  assert.equal(search(store,{...september,company:'Doctrine',type:'acquisition'}).total_matches,0);
  assert.equal(search(store,{...september,company:'Doctrine',type:'acquisition',date_basis:'completion'}).total_matches,1);
});
test('Sirion agreement and completion stay linked',()=>{
  const h=history(store,'Sirion');assert.equal(h.total_transactions,1);assert.deepEqual(h.transactions[0].milestones.map(m=>m.date),['2026-01-08','2026-02-23']);
});
test('Tyler deal announced in February, completed in April, not fresh April M&A',()=>{
  assert.equal(search(store,{...april,query:'Tyler'}).total_matches,0);
  const s=search(store,{...april,query:'Tyler',date_basis:'completion'});assert.equal(s.total_matches,1);assert.equal(s.transactions[0].announcement_date,'2026-02-02');
});
test('Cumulative disclosures, inferred amounts and overlapping participation do not enter new-money subtotals',()=>{
  for(const company of ['Confido','HAQQ','Rasa','LawX'])assert.deepEqual(summarize(store,{company,include_pending:true}).disclosed_amount_subtotals,{});
  assert.deepEqual(summarize(store,{...august,company:'Newcode'}).disclosed_amount_subtotals,{});
  assert.deepEqual(summarize(store,{...september,company:'Noxtua'}).disclosed_amount_subtotals,{});
});
test('Debt is separate from equity, and currencies stay separate',()=>{
  const s=summarize(store,{start_date:'2026-03-01',end_date:'2026-03-31'});
  assert.equal(s.disclosed_amount_subtotals['debt_financing/USD'].amount,40000000);assert(s.disclosed_amount_subtotals['funding/AUD']);assert(s.disclosed_amount_subtotals['funding/GBP']);
});
test('Undated candidates are retrievable only when opted in without date restriction',()=>{
  assert.equal(search(store,{company:'Visalaw'}).total_matches,0);
  assert.equal(search(store,{company:'Visalaw',include_pending:true}).total_matches,1);
  assert.equal(search(store,{...september,company:'Visalaw',include_pending:true}).total_matches,0);
});
test('Pagination, invalid dates and evidence details preserve boundaries',()=>{
  const a=search(store,{limit:5}),b=search(store,{limit:5,offset:5});assert.equal(a.next_offset,5);assert(!a.transactions.some(t=>b.transactions.some(x=>x.id===t.id)));
  assert.throws(()=>search(store,{start_date:'2026-09-30',end_date:'2026-09-01'}));assert(!dateSchema.safeParse('2026-02-30').success);assert(!dateSchema.safeParse('bad').success);
  const d=details(store,'harvey-2026-09-09-funding');assert.equal(d.transaction.sources.length,2);assert(d.transaction.report_evidence[0].paragraphs.some(p=>p.text.includes('US$550')));
});
test('Imports are idempotent and reject silent edits under an existing version',()=>{
  importDataset(undefined,db);
  const folder=join(dir,'import');cpSync(join(root,'data'),folder,{recursive:true});
  const path=join(folder,'transactions.json');const j=JSON.parse(readFileSync(path,'utf8'));j.transactions[0].notes.push('Changed');writeFileSync(path,JSON.stringify(j));
  assert.throws(()=>importDataset(path,db),/version already exists/);
});
test('Official MCP client discovers and queries tools and report resources',async()=>{
  const server=createMcpServer(store),client=new Client({name:'acceptance-tests',version:'1.0.0'});
  const [a,b]=InMemoryTransport.createLinkedPair();await server.connect(a);await client.connect(b);
  try{
    assert.equal((await client.listTools()).tools.length,7);
    const r=await client.callTool({name:'search_transactions',arguments:{...september,type:'funding'}});assert.equal((r.structuredContent as Record<string,unknown>)?.total_matches,9);
    const rs=await client.listResources();assert.equal(rs.resources.length,12);
    const rr=await client.readResource({uri:'legaltech://reports/september'});assert(String('text' in rr.contents[0] ? rr.contents[0].text : '').includes('https://www.harvey.ai/'));
    const unknown=await client.callTool({name:'get_transaction',arguments:{transaction_id:'fake'}});assert.equal(unknown.isError,true);
  }finally{await client.close();await server.close();}
});
test('Real stdio MCP transport answers a question',async()=>{
  const client=new Client({name:'stdio-test',version:'1.0.0'});
  const transport=new StdioClientTransport({command:process.execPath,args:['--experimental-strip-types',join(root,'src/stdio.ts')],env:{MCP_DB_PATH:db},stderr:'pipe'});
  await client.connect(transport);
  try{const r=await client.callTool({name:'get_company_history',arguments:{company:'Fearn'}});assert.equal((r.structuredContent as Record<string,unknown>)?.total_transactions,1);}finally{await client.close();}
});
test('Remote mode cannot accidentally start without authentication',()=>{
  assert.throws(()=>startHttp({store,host:'0.0.0.0'}),/requires access tokens/);
  assert.throws(()=>startHttp({store,host:'0.0.0.0',publicReadOnly:true}),/requires MCP_ALLOWED_HOSTS/);
});
test('Real HTTP MCP connection requires a token and rejects hostile origins and oversized requests',async()=>{
  const token='local-test-token-never-for-production';const hash=createHash('sha256').update(token).digest('hex');
  const http=startHttp({store,port:0,tokenHashes:[hash]});await new Promise<void>(r=>http.once('listening',r));
  const addr=http.address();assert(addr&&typeof addr==='object');const url='http://127.0.0.1:'+addr.port;
  try{
    assert.equal((await fetch(url+'/mcp',{method:'POST'})).status,401);
    assert.equal((await fetch(url+'/mcp',{method:'POST',headers:{authorization:'Bearer wrong'}})).status,401);
    assert.equal((await fetch(url+'/mcp',{headers:{origin:'https://evil.example'}})).status,403);
    assert.equal((await fetch(url+'/mcp',{method:'POST',headers:{authorization:'Bearer '+token},body:'x'.repeat(66000)})).status,413);
    const client=new Client({name:'http-test',version:'1.0.0'});
    await client.connect(new StreamableHTTPClientTransport(new URL(url+'/mcp'),{requestInit:{headers:{authorization:'Bearer '+token}}}));
    try{const r=await client.callTool({name:'summarize_activity',arguments:{...september,company:'Harvey'}});const sums=(r.structuredContent as Record<string,unknown>)?.disclosed_amount_subtotals as Record<string,{amount:number}>;assert.equal(sums['funding/USD'].amount,600000000);}finally{await client.close();}
  }finally{await new Promise<void>((resolve,reject)=>http.close(e=>e?reject(e):resolve()));}
});

test('Public opt-in adds anonymous seven-tool research while retaining private authentication and safeguards',async()=>{
  const token='local-public-compatibility-token';const hash=createHash('sha256').update(token).digest('hex');
  const http=startHttp({store,port:0,tokenHashes:[hash],publicReadOnly:true,allowedOrigins:['https://claude.ai']});await new Promise<void>(r=>http.once('listening',r));
  const addr=http.address();assert(addr&&typeof addr==='object');const url='http://127.0.0.1:'+addr.port;
  const client=new Client({name:'anonymous-new-user',version:'1.0.0'});
  try{
    assert.equal((await fetch(url+'/mcp',{method:'POST'})).status,401);
    assert.equal((await fetch(url+'/mcp',{method:'POST',headers:{authorization:'Bearer wrong'}})).status,401);
    assert.equal((await fetch(url+'/public/mcp',{headers:{origin:'https://evil.example'}})).status,403);
    assert.equal(await new Promise<number>(resolve=>{request(url+'/public/mcp',{headers:{host:'evil.example'}},res=>{res.resume();resolve(res.statusCode!)}).end();}),403);
    const preflight=await fetch(url+'/public/mcp',{method:'OPTIONS',headers:{origin:'https://claude.ai','access-control-request-method':'POST'}});
    assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),'https://claude.ai');
    assert.equal((await fetch(url+'/public/mcp',{method:'POST',body:'x'.repeat(66000)})).status,413);
    assert.equal((await fetch(url+'/public/mcp',{method:'POST',body:'[]'})).status,400);
    assert.equal((await fetch(url+'/data/transactions.json')).status,404);
    await client.connect(new StreamableHTTPClientTransport(new URL(url+'/public/mcp')));
    const tools=(await client.listTools()).tools;assert.equal(tools.length,7);assert(tools.every(t=>t.annotations?.readOnlyHint));
    const r=await client.callTool({name:'summarize_activity',arguments:{...september,company:'Harvey'}});
    assert.equal((r.structuredContent as {disclosed_amount_subtotals:Record<string,{amount:number}>}).disclosed_amount_subtotals['funding/USD'].amount,600000000);
    await assert.rejects(()=>client.callTool({name:'delete_transactions',arguments:{}}),/not found/);
    const privateClient=new Client({name:'existing-token-user',version:'1.0.0'});
    try{await privateClient.connect(new StreamableHTTPClientTransport(new URL(url+'/mcp'),{requestInit:{headers:{authorization:'Bearer '+token}}}));assert.equal((await privateClient.listTools()).tools.length,7);}finally{await privateClient.close();}
  }finally{await client.close();await new Promise<void>((resolve,reject)=>http.close(e=>e?reject(e):resolve()));}
});

test('Public endpoint stays disabled by default and its request limit cannot be bypassed with arbitrary bearer headers',async()=>{
  const disabled=startHttp({store,port:0});await new Promise<void>(r=>disabled.once('listening',r));
  const a=disabled.address();assert(a&&typeof a==='object');
  try{assert.equal((await fetch('http://127.0.0.1:'+a.port+'/public/mcp',{method:'POST'})).status,404);}finally{await new Promise<void>(r=>disabled.close(()=>r()));}
  const limited=startHttp({store,port:0,publicReadOnly:true,publicRateLimit:2});await new Promise<void>(r=>limited.once('listening',r));
  const b=limited.address();assert(b&&typeof b==='object');const url='http://127.0.0.1:'+b.port+'/public/mcp';
  try{
    for(let i=0;i<2;i++)assert.notEqual((await fetch(url,{method:'POST',headers:{authorization:'Bearer arbitrary-'+i},body:'{}'})).status,429);
    const blocked=await fetch(url,{method:'POST',headers:{authorization:'Bearer changed-again'},body:'{}'});assert.equal(blocked.status,429);assert.equal(blocked.headers.get('retry-after'),'60');
  }finally{await new Promise<void>(r=>limited.close(()=>r()));}
});
test('Company history says how many pending records the default left out',()=>{
  const d=history(store,'Harvey');assert(d.pending_records_hidden&&d.pending_records_hidden>=2);assert(d.hint);
  const all=history(store,'Harvey',true);assert.equal(all.total_transactions,d.total_transactions+d.pending_records_hidden);assert.equal(all.pending_records_hidden,undefined);
});
