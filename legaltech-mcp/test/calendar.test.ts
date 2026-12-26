// The conference calendar feed at /events.ics (worker/calendar.ts): a valid RFC 5545 file that calendar apps can
// subscribe to. These tests pin the format rules apps are strict about (CRLF, folding at 75 octets, escaping,
// exclusive all-day DTEND, stable UIDs), which events go in, and the headers, limit and methods.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {readFileSync} from 'node:fs';

register('./worker-hooks.mjs',import.meta.url);
const worker=(await import(new URL('../worker/index.ts',import.meta.url).href)).default as {fetch:(r:Request,env:any,ctx:any)=>Promise<Response>};
const cal=await import(new URL('../worker/calendar.ts',import.meta.url).href) as typeof import('../worker/calendar.ts');
const {parseEvents}=await import(new URL('../src/events-core.ts',import.meta.url).href) as typeof import('../src/events-core.ts');

const data=parseEvents(JSON.parse(readFileSync(new URL('../data/events.json',import.meta.url),'utf8')));
const ctx={waitUntil:(_p:Promise<unknown>)=>{}};
const assets={fetch:async(_r:Request)=>new Response('Not found',{status:404})};
const env={ASSETS:assets,MCP_PAUSED:'false'};
const get=(path:string,e:any=env,init:RequestInit={})=>worker.fetch(new Request('https://mcp.exhibitview.net'+path,init),e,ctx);
const TODAY='2026-12-26';

// Unfolds content lines (RFC 5545 3.1) and splits each into name, parameters and value.
const unfold=(ics:string)=>ics.replace(/\r\n[ \t]/g,'').split('\r\n').filter(Boolean);
const vevents=(ics:string)=>{
  const out:Record<string,string>[]=[];let cur:Record<string,string>|null=null;
  for(const line of unfold(ics)){
    if(line==='BEGIN:VEVENT'){cur={};continue;}
    if(line==='END:VEVENT'){out.push(cur!);cur=null;continue;}
    if(cur){const i=line.indexOf(':');cur[line.slice(0,i)]=line.slice(i+1);}
  }
  return out;
};
const unescape=(v:string)=>v.replace(/\\n/gi,'\n').replace(/\\([,;\\])/g,'$1');

test('the feed is a well-formed iCalendar file: CRLF only, folded at 75 octets, balanced components',()=>{
  const ics=cal.buildCalendar(data,TODAY);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.doesNotMatch(ics.replace(/\r\n/g,''),/[\r\n]/,'no bare CR or LF');
  for(const line of ics.split('\r\n'))assert.ok(new TextEncoder().encode(line).length<=75,'line over 75 octets: '+line);
  const lines=unfold(ics);
  for(const prop of ['VERSION:2.0','PRODID:-//ExhibitView//Legaltech Intelligence//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Legal conferences (ExhibitView)'])assert.ok(lines.includes(prop),prop);
  assert.equal(lines.filter(l=>l==='BEGIN:VEVENT').length,lines.filter(l=>l==='END:VEVENT').length);
});

test('every upcoming dated event is in, once, with a stable UID and an exclusive all-day DTEND',()=>{
  const ics=cal.buildCalendar(data,TODAY),list=vevents(ics);
  const expected=data.events.filter(e=>e.schedule_status==='dated'&&(e.end_date??e.start_date!)>=TODAY);
  assert.ok(expected.length>50);
  assert.equal(list.length,expected.length);
  const uids=list.map(v=>v.UID);
  assert.equal(new Set(uids).size,uids.length,'UIDs are unique');
  for(const e of expected){
    const v=list.find(x=>x.UID===`${e.id}@mcp.exhibitview.net`);assert.ok(v,e.id);
    assert.equal(v['DTSTART;VALUE=DATE'],e.start_date!.replace(/-/g,''));
    const end=new Date((e.end_date??e.start_date)+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+1);
    assert.equal(v['DTEND;VALUE=DATE'],end.toISOString().slice(0,10).replace(/-/g,''),e.id+' DTEND is the day after the last day');
    assert.match(v.DTSTAMP,/^\d{8}T000000Z$/);
    assert.equal(unescape(v.SUMMARY),e.name);
    assert.match(v.URL,/^https?:\/\//);
    const d=unescape(v.DESCRIPTION);
    assert.match(d,/\nSource: https?:\/\//);
    assert.match(d,/From ExhibitView Legaltech Intelligence, https:\/\/mcp\.exhibitview\.net$/);
  }
  // Past and undated events stay out.
  assert.ok(!uids.some(u=>u.startsWith('legal-geek-conference-2026@')),'a past event');
  for(const e of data.events.filter(e=>e.schedule_status!=='dated'))assert.ok(!uids.includes(`${e.id}@mcp.exhibitview.net`),e.id);
  // The same data gives the same UIDs on a later day, so subscribers see updates, not duplicates.
  const later=vevents(cal.buildCalendar(data,'2027-03-01')).map(v=>v.UID);
  assert.ok(later.length<list.length&&later.every(u=>uids.includes(u)));
});

test('the official site is the URL, with registration and sources as fallbacks; location joins venue, city, country',()=>{
  const list=vevents(cal.buildCalendar(data,TODAY));
  for(const e of data.events.filter(e=>e.schedule_status==='dated'&&(e.end_date??e.start_date!)>=TODAY)){
    const v=list.find(x=>x.UID===`${e.id}@mcp.exhibitview.net`)!;
    const r=e as any;assert.equal(v.URL,r.official_website??r.registration_url??e.source_urls[0],e.id);
    const where=[e.venue,e.city,e.country].filter(Boolean).join(', ');
    assert.equal(v.LOCATION===undefined?'':unescape(v.LOCATION),where,e.id);
  }
});

test('text escaping and folding follow RFC 5545',()=>{
  assert.equal(cal.escapeText('a,b;c\\d\ne'),'a\\,b\\;c\\\\d\\ne');
  assert.equal(cal.foldLine('x'.repeat(75)),'x'.repeat(75));
  const long='DESCRIPTION:'+'é'.repeat(80);
  const folded=cal.foldLine(long);
  for(const part of folded.split('\r\n'))assert.ok(new TextEncoder().encode(part).length<=75);
  assert.equal(folded.replace(/\r\n /g,''),long,'unfolding gives back the line, with no character split');
  const sample={...data,events:[{...data.events[0],id:'sample-2027',name:'Law, Tech; and \\ more',start_date:'2027-02-27',end_date:'2027-02-28',schedule_status:'dated' as const,venue:'Hall 1, Level 2',city:'New York',country:'USA',source_urls:['https://example.com/a,b']}]};
  const [v]=vevents(cal.buildCalendar(sample as any,TODAY));
  assert.equal(v.SUMMARY,'Law\\, Tech\\; and \\\\ more');
  assert.equal(v.LOCATION,'Hall 1\\, Level 2\\, New York\\, USA');
  assert.equal(v['DTEND;VALUE=DATE'],'20270301','month end rolls over');
});

test('GET /events.ics and /api/v1/events.ics return the calendar with calendar headers',async()=>{
  for(const path of ['/events.ics','/api/v1/events.ics']){
    const res=await get(path);
    assert.equal(res.status,200,path);
    assert.equal(res.headers.get('content-type'),'text/calendar; charset=utf-8');
    assert.match(res.headers.get('cache-control')||'',/max-age=\d+/);
    assert.ok(res.headers.get('etag'));
    const body=await res.text();
    assert.ok(body.startsWith('BEGIN:VCALENDAR\r\n'));
    assert.ok(body.includes('X-WR-CALNAME:Legal conferences (ExhibitView)'));
  }
  const etag=(await get('/events.ics')).headers.get('etag')!;
  assert.equal((await get('/events.ics',env,{headers:{'if-none-match':etag}})).status,304);
  const head=await get('/events.ics',env,{method:'HEAD'});
  assert.equal(head.status,200);assert.equal(await head.text(),'');
});

test('the feed is read-only, shares the rate limit and stays up while the MCP is paused',async()=>{
  const post=await get('/events.ics',env,{method:'POST'});
  assert.equal(post.status,405);assert.equal(post.headers.get('allow'),'GET, HEAD');
  const limited=await get('/events.ics',{...env,MCP_LIMITER:{limit:async()=>({success:false})}});
  assert.equal(limited.status,429);assert.equal(limited.headers.get('retry-after'),'60');
  assert.equal((await get('/events.ics',{...env,MCP_PAUSED:'true'})).status,200);
});

test('the docs page, its markdown copy and llms.txt link the feed; run_worker_first lists it',()=>{
  const mcp=new URL('../../MCP/',import.meta.url);
  for(const f of ['data.html','data.md','llms.txt']){
    const t=readFileSync(new URL(f,mcp),'utf8');
    assert.ok(t.includes('webcal://mcp.exhibitview.net/events.ics'),f+' webcal link');
    assert.ok(t.includes('https://mcp.exhibitview.net/events.ics'),f+' https link');
  }
  const wrangler=readFileSync(new URL('../wrangler.example.jsonc',import.meta.url),'utf8');
  for(const p of ['"/events.ics"','"/.well-known/atproto-did"','"/api/v1/*"'])assert.ok(wrangler.includes(p),p);
});
