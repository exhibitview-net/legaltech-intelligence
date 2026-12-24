// 23 Dec 2026 benchmark against other research MCPs: name resolution, valid values, next-tool hints,
// citation lines, prompts and rate-limit replies an assistant can act on.
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Client,InMemoryTransport} from '@modelcontextprotocol/client';
import {importDataset,openStore} from '../src/store.ts';
import {resolve,search,history} from '../src/queries.ts';
import {reportLabel} from '../src/mcp-core.ts';
import {createMcpServer} from '../src/mcp.ts';
import {createAnalyticsConfig} from '../src/analytics.ts';

const dir=mkdtempSync(join(tmpdir(),'legaltech-tools-tests-'));
const db=join(dir,'deals.sqlite');importDataset(undefined,db);const store=openStore(db);
after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
const connect=async()=>{
  const server=createMcpServer(store,createAnalyticsConfig({apiKey:'local-mock-key',emit:async()=>{}})),client=new Client({name:'tools-test',version:'1'});
  const [a,b]=InMemoryTransport.createLinkedPair();await server.connect(a);await client.connect(b);
  return {client,close:async()=>{await client.close();await server.close();}};
};
type Resolved=ReturnType<typeof resolve>;

test('resolve_company finds a domain, merges buyer deals and labels pending ids',()=>{
  const r=resolve(store,'harvey.ai');assert.equal(r.status,'match');assert.equal(r.matches.length,1);
  const m=r.matches[0];assert.equal(m.company,'Harvey');assert.equal(m.company_id,'harvey');assert.deepEqual(m.roles.sort(),['buyer','target']);
  assert(m.ids.some(i=>i.role==='buyer'&&i.review_status==='pending'));assert(m.ids.every(i=>store.get(i.id)));
  for(const q of ['HARVEY','https://www.harvey.ai/','Harvey'])assert.equal(resolve(store,q).matches[0].company,'Harvey');
});
test('resolve_company: exact names match, short prefixes return ranked candidates, unknown names return none',()=>{
  const legora=resolve(store,'Legora');assert.equal(legora.status,'match');assert(legora.matches[0].roles.includes('buyer'));
  const lex=resolve(store,'lex');assert.equal(lex.status,'candidates');assert(lex.matches.length>2&&lex.matches.length<=10);
  assert(lex.matches.every(m=>/\blex/i.test(m.company)));assert(lex.hint);
  const none=resolve(store,'Nonexistent Widgets');assert.equal(none.status,'none');assert.equal(none.matches.length,0);assert(/invent/.test(none.hint??''));
  // A buyer that is never a target still resolves to the name get_company_history accepts.
  const wk=resolve(store,'Wolters Kluwer');assert.equal(wk.status,'match');assert(wk.matches[0].ids.some(i=>i.id.startsWith('zeno-')));
});
test('Unknown rounds return valid_rounds instead of a silent zero',()=>{
  const r=search(store,{round:'Series Z'});assert.equal(r.total_matches,0);assert(r.valid_rounds?.includes('Series A'));assert(/round/.test(r.hint??''));
  assert.equal(search(store,{round:'series b'}).valid_rounds,undefined);
});
test('Every tool result has how_to_cite and next_steps; schemas show canonical values',async()=>{
  const {client,close}=await connect();
  try{
    const tools=(await client.listTools()).tools;assert.equal(tools.length,7);assert(tools.some(t=>t.name==='resolve_company'));
    const props=tools.find(t=>t.name==='search_transactions')!.inputSchema.properties as Record<string,{enum?:string[],examples?:string[],description?:string}>;
    assert(props.type.enum?.includes('acquisition'));assert(props.category.examples?.includes('contracts'));assert(/Series E/.test(props.round.description??''));
    const calls:[string,Record<string,unknown>,RegExp][]=[
      ['search_transactions',{company:'Harvey'},/deals dataset/],['get_transaction',{transaction_id:'harvey-2026-09-09-funding'},/deals dataset/],
      ['get_company_history',{company:'Legora'},/deals dataset/],['summarize_activity',{start_date:'2026-12-01',end_date:'2026-12-22'},/deals dataset/],
      ['resolve_company',{name:'harvey.ai'},/deals dataset/],['search_events',{query:'Legalweek',as_of:'2026-12-22'},/events research/],['get_event',{event_id:'legal-innovation-2027'},/events research/]];
    for(const [name,args,cite] of calls){
      const r=(await client.callTool({name,arguments:args})).structuredContent as {how_to_cite:string,next_steps:Record<string,string>};
      assert.match(r.how_to_cite,cite,name);assert.match(r.how_to_cite,/version .+, https:\/\/mcp\.exhibitview\.net$/,name);assert(Object.keys(r.next_steps).length,name);
    }
    const s=(await client.callTool({name:'search_transactions',arguments:{company:'Harvey'}})).structuredContent as {next_steps:{get_transaction:string},verification_notice:string};
    assert.match(s.next_steps.get_transaction,/get_transaction\(\{transaction_id/);assert.match(s.verification_notice,/Link each finding to its source; label anything undisclosed rather than estimating it\./);
    const e=(await client.callTool({name:'search_events',arguments:{query:'Legalweek',as_of:'2026-12-22'}})).structuredContent as {next_steps:{get_event:string},verification_notice:string};
    assert.match(e.next_steps.get_event,/get_event\(\{event_id/);assert.match(e.verification_notice,/Link each finding to its source/);
  }finally{await close();}
});
test('Reference resource lists live values with counts, coverage and example questions',async()=>{
  const {client,close}=await connect();
  try{
    assert((await client.listResources()).resources.some(r=>r.uri==='exhibitview://reference'));
    const c=(await client.readResource({uri:'exhibitview://reference'})).contents[0];const ref=JSON.parse('text' in c?c.text:'{}');
    assert(ref.deals.categories.contracts.all>0);assert(ref.deals.types.acquisition.reviewed>0);assert(ref.deals.rounds.Seed.all>0);assert(ref.deals.currencies.USD>0);
    assert(ref.events.countries['United States']>0);assert.equal(ref.deals.dataset_version,store.metadata.dataset_version);
    const n=ref.what_can_this_answer.example_questions.length;assert(n>=6&&n<=8);assert(ref.what_can_this_answer.not_covered.some((s:string)=>/before 2026/.test(s)));
    assert(!/\u2014|\u2013/.test(JSON.stringify(ref)));
  }finally{await close();}
});
test('Prompts and server instructions carry examples and the citation rule',async()=>{
  const {client,close}=await connect();
  try{
    const ins=client.getInstructions()??'';assert.match(ins,/Link each finding to its source; label anything undisclosed rather than estimating it\./);assert.match(ins,/Legalweek 2027/);assert.match(ins,/resolve_company/);
    assert.equal(client.getServerVersion()?.version,'0.3.0');
    assert.equal(client.getServerVersion()?.icons?.[0]?.src,'https://mcp.exhibitview.net/assets/exhibitview-icon.png');
    assert.deepEqual((await client.listPrompts()).prompts.map(p=>p.name).sort(),['acquirer_activity','category_landscape','event_shortlist','legaltech_deal_brief','market_roundup']);
    const brief=await client.getPrompt({name:'legaltech_deal_brief',arguments:{company:'Harvey'}});const text=(brief.messages[0].content as {text:string}).text;
    assert.match(text,/resolve_company/);assert.match(text,/undisclosed/);assert.match(text,/pending/);
    const events=await client.getPrompt({name:'event_shortlist',arguments:{role:'litigation partner',date_range:'Q1 2027',country:'United States'}});
    assert.match((events.messages[0].content as {text:string}).text,/unverified date/);
  }finally{await close();}
});
// 23 Dec 2026 test: "Zeno" merged the Dutch startup with the investor Zeno Ventures, and "Legly AB" found nothing.
test('Investors are matched by their full name and legal endings are ignored',()=>{
  const z=resolve(store,'Zeno');assert.equal(z.status,'match');assert.deepEqual(z.matches[0].roles,['target']);
  const v=resolve(store,'Zeno Ventures');assert.equal(v.matches[0].company,'Zeno Ventures');assert.deepEqual(v.matches[0].roles,['investor']);
  assert.equal(resolve(store,'Legly AB').matches[0].company,'Legly');assert.equal(search(store,{company:'Legly AB'}).total_matches,1);
  assert.equal(history(store,'Harvey Inc.').total_transactions,history(store,'Harvey').total_transactions);
});
test('Source fields show readable report labels, not file names',()=>{
  assert.equal(reportLabel('September.rtf'),'September 2026 research report');assert.equal(reportLabel('2026-12-11-research.json'),'Research update, 11 Dec 2026');
  assert.equal(reportLabel('legal-events-2026-11-02.json'),'Events research, 2 Nov 2026');
});

test('A company filter also finds what it bought; buyer and investor filters work',()=>{
  const bought=['Walter AI','Qura','Graceview','Cadastral','Wexler'];
  for(const f of [{company:'Legora',type:'acquisition' as const},{buyer:'Legora'},{buyer:'legora'}])
    assert.deepEqual(search(store,f).transactions.map(t=>t.company).sort(),[...bought].sort(),JSON.stringify(f));
  assert(search(store,{company:'Harvey'}).transactions.some(t=>t.buyer==='Harvey'));
  assert(search(store,{company:'Harvey',type:'funding'}).transactions.every(t=>t.company==='Harvey'));
  const seq=search(store,{investor:'Sequoia'}).transactions;assert(seq.length>0);assert(seq.every(t=>/sequoia/i.test(t.investors||'')));
  assert.equal(search(store,{buyer:'Nobody Holdings'}).total_matches,0);
});
