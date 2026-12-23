import {z} from 'zod';
import {dateSchema} from './schema.ts';

// Runtime-neutral event logic (no filesystem), shared by Node and Cloudflare Workers.
const claimSchema=z.object({input_file:z.string(),input_section:z.string(),input_index:z.number().int().nonnegative()}).passthrough();
const eventSchema=z.object({id:z.string(),name:z.string(),aliases:z.array(z.string()),edition_year:z.number().int().nullable(),start_date:dateSchema.nullable(),end_date:dateSchema.nullable(),city:z.string().nullable(),country:z.string().nullable(),venue:z.string().nullable(),attendance_format:z.string().nullable(),organizer:z.string().nullable(),categories:z.array(z.string()),topics:z.array(z.string()),audience:z.array(z.string()),source_urls:z.array(z.url()),review_status:z.literal('supplied_unverified'),schedule_status:z.enum(['dated','dates_pending','conflicting_dates']),last_verified:dateSchema.nullable(),research_as_of:dateSchema,conflicts:z.record(z.string(),z.array(z.string())),claims:z.array(claimSchema)}).passthrough();
export const eventsDatasetSchema=z.object({dataset_version:z.string(),coverage_start:dateSchema,coverage_end:dateSchema,methodology:z.string(),summary:z.record(z.string(),z.unknown()),inputs:z.array(z.object({file:z.string(),sha256:z.string()})),events:z.array(eventSchema),excluded:z.array(z.unknown()),recurring_leads:z.array(z.unknown())});
export type EventRecord=z.infer<typeof eventSchema>;
export type EventsDataset=z.infer<typeof eventsDatasetSchema>;
export function parseEvents(raw:unknown):EventsDataset{
  const data=eventsDatasetSchema.parse(raw);
  const files=new Set(data.inputs.map(i=>i.file));
  for(const input of data.inputs)if(input.file!==input.file.split('/').pop()||input.file.includes('\\')||!input.file.endsWith('.json'))throw new Error('Unsafe event source filename');
  const ids=new Set<string>();
  for(const event of data.events){
    if(ids.has(event.id))throw new Error('Duplicate event ID');ids.add(event.id);
    if(event.start_date&&event.end_date&&event.start_date>event.end_date)throw new Error('Reversed event dates');
    for(const claim of event.claims)if(!files.has(claim.input_file))throw new Error('Unknown event source file');
  }
  return data;
}
export const eventFilterSchema=z.object({
  query:z.string().max(300).optional(),country:z.string().max(100).optional(),city:z.string().max(100).optional(),category:z.string().max(150).optional(),attendance_format:z.enum(['in-person','hybrid','virtual']).optional(),year:z.number().int().min(2026).max(2027).optional(),
  start_date:dateSchema.optional(),end_date:dateSchema.optional(),as_of:dateSchema.optional(),include_dates_pending:z.boolean().default(false),limit:z.number().int().min(1).max(100).default(25),offset:z.number().int().min(0).default(0)
});
const contains=(value:unknown,q:string)=>String(value??'').toLowerCase().includes(q.toLowerCase());
// Every word in the query must appear somewhere in the event, so "Legal Innovation Switzerland" or "Swiss legal tech" match.
const STOP=new Set(['the','of','and','in','at','for','a','an','on','conference','event','events']);
const PLACE:Record<string,string>={swiss:'switzerland',us:'united states',usa:'united states',american:'united states',uk:'united kingdom',british:'united kingdom',german:'germany',french:'france',dutch:'netherlands',australian:'australia',canadian:'canada'};
function matchesQuery(e:EventsDataset['events'][number],query:string){
  const hay=JSON.stringify([e.name,e.aliases,e.organizer,e.city,e.country,e.venue,e.edition_year,e.categories,e.topics,e.audience]).toLowerCase();
  if(hay.includes(query.toLowerCase()))return true;
  const words=query.toLowerCase().split(/[^\p{L}\p{N}&]+/u).filter(w=>w&&!STOP.has(w));
  return words.length>0&&words.every(w=>PLACE[w]?hay.includes(PLACE[w])||new RegExp(`\\b${w}\\b`).test(hay):hay.includes(w));
}
export function searchEventsIn(data:EventsDataset,input:unknown={}){
  const f=eventFilterSchema.parse(input);
  if(f.start_date&&f.end_date&&f.start_date>f.end_date)throw new Error('start_date must precede end_date');
  const asOf=f.as_of??new Date().toISOString().slice(0,10);
  const cutoff=f.start_date&&f.start_date>asOf?f.start_date:asOf;
  const matches=data.events.filter(e=>{
    if(f.year&&e.edition_year!==f.year)return false;
    if(f.country&&!contains(e.country,f.country)||f.city&&!contains(e.city,f.city)||f.category&&!e.categories.some(c=>contains(c,f.category!)))return false;
    // Preserve alternatives when supplied attendance formats disagree.
    if(f.attendance_format&&e.attendance_format!==f.attendance_format&&!e.conflicts.attendance_format?.includes(f.attendance_format))return false;
    if(f.query&&!matchesQuery(e,f.query))return false;
    if(!e.start_date)return f.include_dates_pending&&!f.start_date&&!f.end_date&&(!e.edition_year||e.edition_year>=Number(asOf.slice(0,4)));
    return (e.end_date??e.start_date)>=cutoff&&(!f.end_date||e.start_date<=f.end_date);
  });
  // Tell the assistant when undated events were left out, so a named lookup never reads as "no record".
  const hiddenUndated=f.include_dates_pending||!f.query?0:data.events.filter(e=>!e.start_date&&matchesQuery(e,f.query!)&&(!e.edition_year||e.edition_year>=Number(asOf.slice(0,4)))).length;
  return {dataset_version:data.dataset_version,as_of:asOf,coverage:{start:data.coverage_start,end:data.coverage_end},verification_notice:data.methodology,total_matches:matches.length,...(hiddenUndated?{undated_matches_hidden:hiddenUndated,hint:'Some matching events have no confirmed dates. Repeat with include_dates_pending=true to see them.'}:{}),next_offset:f.offset+f.limit<matches.length?f.offset+f.limit:null,events:matches.slice(f.offset,f.offset+f.limit).map(({claims,...event})=>event)};
}
export function getEventIn(data:EventsDataset,id:string){
  const event=data.events.find(e=>e.id===id);
  if(!event)throw new Error('Event not found');
  return {dataset_version:data.dataset_version,verification_notice:data.methodology,event};
}
