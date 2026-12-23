import {test} from 'node:test';
import assert from 'node:assert/strict';
import {searchEvents,getEvent,loadEvents} from '../src/events.ts';
const as_of='2026-10-10';
test('Import retains all supplied event records as unique editions, merged claims or explicit exclusions',()=>{
 const d=loadEvents();assert.equal(d.inputs.length,6);assert.equal(d.events.length,113);assert.equal(d.events.reduce((n,e)=>n+e.claims.length,0)+d.excluded.length,232);assert.equal(new Set(d.events.map(e=>e.id)).size,113);
});
test('Three overlapping Legalweek records become one event with all original claims',()=>{
 const r=searchEvents({as_of,query:'Legalweek New York'});assert.equal(r.total_matches,1);const e=getEvent(r.events[0].id).event;assert.equal(e.claims.length,5);assert.equal(e.start_date,'2027-03-01');assert.equal(e.review_status,'supplied_unverified');assert.equal(e.last_verified,null);
});
test('Previously ended events, a course and AI research tracks never appear in upcoming results',()=>{
 const d=loadEvents();assert.equal(d.excluded.length,28);const r=searchEvents({as_of,include_dates_pending:true,limit:100});assert.equal(r.total_matches,113);assert(!r.events.some(e=>/Masterclass|ACIIDS|East Coast/.test(e.name)));
});
test('Unknown dates remain opt-in and do not match explicit date ranges',()=>{
 assert.equal(searchEvents({as_of}).total_matches,104);assert.equal(searchEvents({as_of,include_dates_pending:true,limit:100}).total_matches,113);
 assert(searchEvents({as_of,include_dates_pending:true,start_date:'2027-01-01',limit:100}).events.every(e=>e.start_date));
});
// 2 Nov 2026 research: the organizer page gave no 2027 date, so the date was withdrawn and the earlier claim kept as a conflict.
test('Swiss edition keeps every claim and its withdrawn date stays visible as a conflict',()=>{
 const r=searchEvents({as_of,query:'Legal Innovation 2027',include_dates_pending:true,limit:100});const e=r.events.find(e=>e.id==='legal-innovation-2027');assert(e);assert.equal(e.start_date,null);assert(e.conflicts.dates.includes('2027-05-07'));assert.equal(getEvent(e.id).event.claims.length,3);
});
test('Conflicting attendance claims remain visible and queryable without silent resolution',()=>{
 const e=searchEvents({as_of,query:'ClioCon'}).events[0];assert.equal(e.attendance_format,null);assert.deepEqual(e.conflicts.attendance_format,['in-person','hybrid']);assert.equal(searchEvents({as_of,query:'ClioCon',attendance_format:'hybrid'}).total_matches,1);
});
test('Pagination, countries, overlap dates and advancing clock work',()=>{
 const a=searchEvents({as_of,limit:5}),b=searchEvents({as_of,offset:5,limit:5});assert.equal(a.next_offset,5);assert(!a.events.some(x=>b.events.some(y=>x.id===y.id)));
 assert(searchEvents({as_of,country:'United States',limit:100}).events.every(e=>e.country==='United States'));
 assert.equal(searchEvents({as_of:'2026-10-27',query:'ClioCon 2026'}).total_matches,1);assert.equal(searchEvents({as_of:'2026-10-28',query:'ClioCon 2026'}).total_matches,0);
 assert.equal(searchEvents({as_of:'2028-01-01',include_dates_pending:true}).total_matches,0);
 assert.throws(()=>searchEvents({as_of,start_date:'2027-05-01',end_date:'2027-04-01'}));assert.throws(()=>getEvent('missing'));
});
// 22 Dec 2026 test run: "Legal Innovation Switzerland" found nothing, and six records whose research said "dates withheld" still showed dates.
test('Word-by-word search finds named events and says when undated matches are hidden',()=>{
 const r=searchEvents({as_of,query:'Legal Innovation Switzerland'});assert.equal(r.total_matches,0);assert.equal(r.undated_matches_hidden,1);assert(r.hint);
 assert(searchEvents({as_of,query:'Swiss legal innovation',include_dates_pending:true}).events.some(e=>e.id==='legal-innovation-2027'));
 assert(searchEvents({as_of,query:'US legal tech',limit:100}).events.every(e=>e.country==='United States'||/united states|\bus\b/i.test(JSON.stringify(e))));
 assert.equal(searchEvents({as_of,query:'Legalweek New York'}).undated_matches_hidden,undefined);
});
test('Records whose research withheld dates carry no dates, with the earlier dates kept in notes',()=>{
 for(const id of ['corporate-counsel-compliance-exchange-usa-2027','lawfest-2027','legal-operations-konferenz-2027','legal-tech-conference-2027-law-society-of-scotland']){const e=getEvent(id).event;assert.equal(e.start_date,null);assert.equal(e.schedule_status,'dates_pending');assert((e.notes as string[]).some(n=>n.startsWith('Earlier research')));}
});
// 22 Dec 2026: the 32 events on ExhibitView's legal conferences hub were merged in; 25 were new, mostly trial lawyer events.
test('Hub events are searchable with their organizer-checked dates',()=>{
 const r=searchEvents({as_of,query:'AAJ Winter'});assert.equal(r.total_matches,1);assert.equal(r.events[0].start_date,'2027-02-26');
 assert.equal(getEvent('cloc-global-institute-2027').event.start_date,'2027-05-10');
 assert(searchEvents({as_of,query:'trial lawyers',limit:100}).total_matches>=5);
});
