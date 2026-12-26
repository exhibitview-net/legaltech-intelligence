// Conference calendar feed: every upcoming dated legal conference in the events research as one iCalendar file
// (RFC 5545), at /events.ics and /api/v1/events.ics.
// Why: people who track legal conferences live in their calendar, not in an assistant. Subscribing to this feed
// (webcal://mcp.exhibitview.net/events.ics) keeps Google Calendar, Outlook and Apple Calendar in step with each
// research update, with a link back to the organizer and to this site on every event.
// Same per-IP limit as the MCP and REST API (worker/limits.ts). The pause switch does not apply: the feed is static
// research, like the docs pages, and a paused feed would silently empty every subscriber's calendar.
import type {EventsDataset,EventRecord} from '../src/events-core.ts';
import {SITE} from '../src/guide.ts';
import {retryAfter,type LimitEnv} from './limits.ts';

export const CALENDAR_PATHS=new Set(['/events.ics','/api/v1/events.ics']);
export const CALENDAR_NAME='Legal conferences (ExhibitView)';
const HOST=new URL(SITE).host;

// TEXT values (RFC 5545 3.3.11): backslash, semicolon and comma are escaped, line breaks become \n.
export const escapeText=(s:string)=>s.replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r\n|\r|\n/g,'\\n');

// Content lines longer than 75 octets are folded (RFC 5545 3.1): CRLF plus one space, and the space counts toward
// the next line's 75. Splits fall between characters, never inside a multi-byte UTF-8 sequence.
const encoder=new TextEncoder();
export function foldLine(line:string):string{
  if(encoder.encode(line).length<=75)return line;
  const parts:string[]=[];let current='',size=0,limit=75;
  for(const ch of line){
    const n=encoder.encode(ch).length;
    if(size+n>limit){parts.push(current);current='';size=0;limit=74;}
    current+=ch;size+=n;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const basic=(date:string)=>date.replace(/-/g,'');
// All-day DTEND is exclusive, so it is the day after the last conference day.
const nextDay=(date:string)=>{const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);};
const label=(s:string)=>s.replace(/_/g,' ');

// The event's own site first, then registration, then the first research source.
export const eventUrl=(e:EventRecord):string|null=>{
  const r=e as EventRecord&{official_website?:string|null,registration_url?:string|null};
  return [r.official_website,r.registration_url,...e.source_urls].find(u=>typeof u==='string'&&/^https?:\/\//.test(u))??null;
};

// Dated events whose last day is today or later (UTC), soonest first. Events with dates pending are left out.
export function upcomingEvents(data:EventsDataset,today:string):EventRecord[]{
  return data.events.filter(e=>e.schedule_status==='dated'&&e.start_date&&(e.end_date??e.start_date)>=today)
    .sort((a,b)=>a.start_date!.localeCompare(b.start_date!)||a.id.localeCompare(b.id));
}

function vevent(e:EventRecord,version:string):string[]{
  const url=eventUrl(e),source=e.source_urls[0]??url;
  const where=[e.venue,e.city,e.country].filter((v):v is string=>!!v).join(', ');
  const cats=[...new Set(e.categories.filter(c=>/^[a-z_]+$/.test(c)))];
  const conflicts=Object.keys(e.conflicts);
  const description=[
    e.organizer?`Organizer: ${e.organizer}`:'',
    e.attendance_format?`Format: ${e.attendance_format}`:'',
    e.topics.length?`Topics: ${[...new Set(e.topics)].slice(0,6).join(', ')}`:'',
    conflicts.length?`Research sources disagree on: ${conflicts.map(label).join(', ')}.`:'',
    'Research, not independently verified. Confirm dates, venue and registration with the organizer before booking.',
    source?`Source: ${source}`:'',
    `Events research version ${version}.`,
    `From ExhibitView Legaltech Intelligence, ${SITE}`
  ].filter(Boolean).join('\n');
  // DTSTAMP: when the research on this event was last revised, so the feed is the same between updates.
  const stamp=basic(e.last_verified??e.research_as_of)+'T000000Z';
  return ['BEGIN:VEVENT',
    `UID:${e.id}@${HOST}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${basic(e.start_date!)}`,
    `DTEND;VALUE=DATE:${basic(nextDay(e.end_date??e.start_date!))}`,
    `SUMMARY:${escapeText(e.name)}`,
    ...(where?[`LOCATION:${escapeText(where)}`]:[]),
    ...(url?[`URL:${url}`]:[]),
    `DESCRIPTION:${escapeText(description)}`,
    ...(cats.length?[`CATEGORIES:${cats.map(c=>escapeText(label(c))).join(',')}`]:[]),
    'TRANSP:TRANSPARENT',
    'END:VEVENT'];
}

export function buildCalendar(data:EventsDataset,today:string):string{
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ExhibitView//Legaltech Intelligence//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH',
    `NAME:${escapeText(CALENDAR_NAME)}`,`X-WR-CALNAME:${escapeText(CALENDAR_NAME)}`,
    `X-WR-CALDESC:${escapeText(`Upcoming legal and legaltech conferences from the ExhibitView events research (version ${data.dataset_version}). Confirm details with each organizer. ${SITE}`)}`,
    `SOURCE;VALUE=URI:${SITE}/events.ics`,
    // Calendar apps that honour these check back daily; the research changes every two weeks.
    'REFRESH-INTERVAL;VALUE=DURATION:P1D','X-PUBLISHED-TTL:P1D',
    ...upcomingEvents(data,today).flatMap(e=>vevent(e,data.dataset_version)),
    'END:VCALENDAR'];
  return lines.map(foldLine).join('\r\n')+'\r\n';
}

const text=(status:number,body:string,headers:Record<string,string>={})=>new Response(body,{status,headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store',...headers}});

export async function serveCalendar(request:Request,env:LimitEnv,data:EventsDataset,now=new Date()):Promise<Response>{
  if(request.method!=='GET'&&request.method!=='HEAD')return text(405,'Method not allowed. The calendar feed accepts GET and HEAD.',{allow:'GET, HEAD'});
  const retry=await retryAfter(request,env);
  if(retry!==null)return text(429,`Rate limit exceeded. Retry in ${retry} seconds.`,{'retry-after':String(retry)});
  const today=now.toISOString().slice(0,10),body=buildCalendar(data,today);
  // The feed changes once a day (past events drop off) and with each research update, so the ETag carries both.
  const etag=`"${data.dataset_version}-${today}"`;
  const headers={'content-type':'text/calendar; charset=utf-8','cache-control':'public, max-age=3600','content-disposition':'inline; filename="legal-conferences.ics"',etag,'access-control-allow-origin':'*'};
  if(request.headers.get('if-none-match')===etag)return new Response(null,{status:304,headers});
  return new Response(request.method==='HEAD'?null:body,{headers});
}
