// 22 Dec 2026 live test: natural questions, a typo, "USA" and "harvey.ai" all returned nothing,
// because search only matched the exact text. These pin the word-by-word matching that fixed it.
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {importDataset,openStore} from '../src/store.ts';
import {search,history,summarize,details} from '../src/queries.ts';
import {searchEvents} from '../src/events.ts';
import {parseQuery,canonicalCountry,domainParts,norm,hasWord,roundMatches,dealCategories} from '../src/text-match.ts';

const dir=mkdtempSync(join(tmpdir(),'legaltech-search-tests-'));
const db=join(dir,'deals.sqlite');importDataset(undefined,db);const store=openStore(db);
after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
const as_of='2026-12-22';

test('Query parsing drops filler and turns deal words into type and category filters',()=>{
  const t=parseQuery('AI contract review startups acquired',true);
  assert.deepEqual(t.words.map(w=>w.alts[0]),['ai','review']);assert.deepEqual(t.categories,['contracts']);assert(t.types.includes('acquisition')&&t.types.includes('merger'));
  assert.deepEqual(parseQuery('legaltech conferences in New York').words.map(w=>w.alts[0]),['new york']);
  assert.deepEqual(parseQuery('IP and e-discovery funding rounds',true).categories,['intellectual_property','litigation_and_discovery','litigation']);
  for(const c of ['USA','US','U.S.','America','united states'])assert.equal(canonicalCountry(c),'united states');
  for(const c of ['UK','U.K.','Britain','England'])assert.equal(canonicalCountry(c),'united kingdom');
  assert.equal(canonicalCountry('Swiss'),'switzerland');
  assert.deepEqual(domainParts('https://www.legora.com/'),{host:'legora.com',name:'legora'});assert.equal(domainParts('Harvey'),null);
});
test('Natural event questions find New York legal tech events',()=>{
  const r=searchEvents({as_of,query:'legaltech conferences in New York',limit:100});
  assert(r.total_matches>=2);assert(r.events.every(e=>/new york/i.test(JSON.stringify(e))));
  assert(r.events.some(e=>/Legalweek/.test(e.name)));assert(r.events.some(e=>/LTH Horizons NY/.test(e.name)));
});
test('A typo finds Legalweek, but only when nothing matches exactly',()=>{
  const r=searchEvents({as_of,query:'legalwek'});assert(r.events.some(e=>/Legalweek/.test(e.name)));assert.equal(r.close_spelling_used,true);assert(r.hint);
  assert.equal(searchEvents({as_of,query:'Legalweek'}).close_spelling_used,undefined);
  // Short words stay exact, so a two-letter slip never widens the search.
  assert.equal(searchEvents({as_of,query:'zzq'}).total_matches,0);
});
test('Event country and city filters accept aliases without matching inside other names',()=>{
  const us=searchEvents({as_of,country:'United States',limit:100}).total_matches;assert(us>0);
  for(const country of ['USA','US','U.S.','America'])assert.equal(searchEvents({as_of,country,limit:100}).total_matches,us);
  // "US" used to match inside "Australia".
  assert(searchEvents({as_of,country:'US',limit:100}).events.every(e=>e.country==='United States'));
  const uk=searchEvents({as_of,country:'United Kingdom',limit:100}).total_matches;assert(uk>0);
  for(const country of ['UK','U.K.','Britain','England'])assert.equal(searchEvents({as_of,country,limit:100}).total_matches,uk);
  assert.equal(searchEvents({as_of,country:'Swiss',include_dates_pending:true,limit:100}).total_matches,searchEvents({as_of,country:'Switzerland',include_dates_pending:true,limit:100}).total_matches);
  assert.equal(searchEvents({as_of,city:'NYC',limit:100}).total_matches,searchEvents({as_of,city:'New York',limit:100}).total_matches);
});
test('Natural deal questions use type and category instead of literal words',()=>{
  const r=search(store,{query:'AI contract review startups acquired',limit:100});
  assert(r.transactions.every(t=>t.category==='contracts'&&['acquisition','merger','asset_purchase'].includes(t.type)));
  assert(r.query_interpreted_as);
  const legly=store.all().find(t=>t.company_name==='Legly'&&t.type==='acquisition');
  if(legly)assert(r.transactions.some(t=>t.id===legly.id),'Legly (bought by Oneflow) should match');
  // The original whole-phrase match still works.
  assert.equal(search(store,{query:'Tyler',start_date:'2026-04-01',end_date:'2026-04-30',date_basis:'completion'}).total_matches,1);
});
test('Deal word matching keeps pending records opt-in and short words exact',()=>{
  const all=search(store,{query:'funding',limit:100,include_pending:true}),def=search(store,{query:'funding',limit:100});
  assert(def.transactions.every(t=>t.review_status==='reviewed'&&t.scope==='core'));assert(all.total_matches>=def.total_matches);
  // "ai" is a whole word: it must not match inside names such as "Aida".
  assert(search(store,{query:'ai',limit:100,include_pending:true}).transactions.map(t=>store.get(t.id)!).every(t=>/(^|[^a-z0-9])ai([^a-z0-9]|$)/i.test(JSON.stringify([t.company_name,t.company_aliases,t.product,t.buyer,t.investors,t.round,t.website,t.category]))));
});
test('Company filter accepts a domain or URL and matches the website field',()=>{
  const plain=search(store,{company:'Harvey',limit:100}).total_matches;assert(plain>0);
  assert.equal(search(store,{company:'harvey.ai',limit:100}).total_matches,plain);
  assert.equal(search(store,{company:'https://www.harvey.ai/',limit:100}).total_matches,plain);
  assert.equal(search(store,{company:'https://www.legora.com/',limit:100}).total_matches,search(store,{company:'Legora',limit:100}).total_matches);
  assert.equal(history(store,'harvey.ai').total_transactions,history(store,'Harvey').total_transactions);
});
test('Typo tolerance in deals only applies when nothing matches exactly',()=>{
  const r=search(store,{query:'Harvy',include_pending:true,limit:100});assert(r.transactions.some(t=>t.company==='Harvey'));assert.equal(r.close_spelling_used,true);
  assert.equal(search(store,{query:'Harvey'}).close_spelling_used,undefined);
});
// Second test round, 22 Dec 2026: accents, category aliases, round case, pending counts and non-Latin aliases.
test('Matching ignores accents and case in queries and filters',()=>{
  assert.equal(norm('Zürich'),'zurich');assert.equal(norm('ÉCOLE Straße'),'ecole strasse');
  const q=searchEvents({as_of,query:'Zurich',include_dates_pending:true,limit:100});assert(q.events.some(e=>e.city==='Zürich'));
  const c=searchEvents({as_of,city:'zurich',include_dates_pending:true,limit:100});assert(c.total_matches>0&&c.events.every(e=>e.city==='Zürich'));
  assert.equal(searchEvents({as_of,country:'SWITZERLAND',include_dates_pending:true}).total_matches,searchEvents({as_of,country:'Switzerland',include_dates_pending:true}).total_matches);
  assert.equal(search(store,{company:'HARVEY',limit:100}).total_matches,search(store,{company:'Harvey',limit:100}).total_matches);
});
test('Deal category filter is case-insensitive, takes aliases and names valid values when unknown',()=>{
  const known=[...new Set(store.all().map(t=>t.category))];
  assert.deepEqual(dealCategories('Contracts',known),['contracts']);
  for(const a of ['litigation','ediscovery','e-discovery','discovery'])assert(dealCategories(a,known)!.includes('litigation_and_discovery'));
  for(const a of ['ip','IP','patents','trademarks'])assert.deepEqual(dealCategories(a,known),['intellectual_property']);
  assert.deepEqual(dealCategories('research',known),['legal_research']);assert.deepEqual(dealCategories('legal ops',known),['legal_operations']);
  for(const a of ['billing','Courts','immigration'])assert(dealCategories(a,known)!.length===1);
  const n=search(store,{category:'contracts',limit:100}).total_matches;assert(n>0);assert.equal(search(store,{category:'Contracts',limit:100}).total_matches,n);
  const bad=search(store,{category:'bananas'});assert.equal(bad.total_matches,0);assert(bad.valid_categories?.includes('contracts'));assert(/Unknown category/.test(bad.hint??''));
  assert(/Unknown category/.test(summarize(store,{category:'bananas'}).hint??''));
});
test('Event category filter matches words in any case and lists standard values when unknown',()=>{
  assert(searchEvents({as_of,category:'Dedicated Legaltech',limit:100}).total_matches>0);
  assert.equal(searchEvents({as_of,category:'DEDICATED_LEGALTECH',limit:100}).total_matches,searchEvents({as_of,category:'dedicated legaltech',limit:100}).total_matches);
  assert(searchEvents({as_of,category:'ediscovery',limit:100}).total_matches>0);
  const bad=searchEvents({as_of,category:'bananas'});assert.equal(bad.total_matches,0);assert(bad.valid_categories?.includes('dedicated_legaltech'));assert(bad.hint);
});
test('Round filter and query ignore case and hyphens without depending on stored spelling',()=>{
  assert(roundMatches('Series B','series b')&&roundMatches('series b','SERIES B')&&roundMatches('Seed','seed')&&roundMatches('seed','Seed'));
  assert(roundMatches('Series A-1','series a')&&roundMatches('Pre-seed','pre seed'));assert(!roundMatches('Pre-seed','seed')&&!roundMatches('Series B','series a'));
  const b=search(store,{round:'series b',limit:100});assert(b.total_matches>0&&b.transactions.every(t=>/^series b/i.test(t.round??'')));
  assert.equal(search(store,{round:'Series B',limit:100}).total_matches,b.total_matches);
  assert.equal(search(store,{round:'SEED',limit:100}).total_matches,search(store,{round:'seed',limit:100}).total_matches);
  assert(search(store,{query:'series b',limit:100}).transactions.every(t=>/series b/i.test(JSON.stringify(store.get(t.id)))));
});
test('Search and summary report how many pending records the default hid',()=>{
  const all=search(store,{category:'contracts',include_pending:true,limit:100}),def=search(store,{category:'contracts',limit:100});
  assert.equal(def.pending_records_hidden??0,all.total_matches-def.total_matches);assert.equal(all.pending_records_hidden,undefined);
  if(def.pending_records_hidden)assert(/include_pending=true/.test(def.hint??''));
  const s=summarize(store,{category:'contracts'});assert.equal(s.pending_records_hidden??0,summarize(store,{category:'contracts',include_pending:true}).unique_transactions-s.unique_transactions);
});
test('Company aliases, including non-Latin ones, are searched by query and company filter',()=>{
  assert(hasWord(norm('MNTSQ マンツク'),norm('マンツク')));
  const withAlias=store.all().filter(t=>t.company_aliases.length);assert(withAlias.length>0);
  for(const t of withAlias.slice(0,5)){
    const alias=t.company_aliases[0];
    assert(search(store,{company:alias,include_pending:true,limit:100}).transactions.some(x=>x.id===t.id),alias);
    assert(search(store,{query:alias,include_pending:true,limit:100}).transactions.some(x=>x.id===t.id),alias);
  }
  const mntsq=store.all().find(t=>t.company_aliases.includes('マンツク'));
  if(mntsq){assert(search(store,{company:'マンツク',include_pending:true}).transactions.some(t=>t.id===mntsq.id));assert(search(store,{query:'マンツク',include_pending:true}).transactions.some(t=>t.id===mntsq.id));}
});
test('Corrected IDs still resolve',()=>{
  assert.equal(details(store,'rasa-legal-2026-05-19-funding').transaction.id,'rasa-legal-2026-05-18-funding');
});
