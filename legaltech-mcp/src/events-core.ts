import {z} from 'zod';
import {dateSchema,CITE_RULE} from './schema.ts';
import {norm,hasPhrase,parseQuery,matchWords,canonicalCountry,canonicalCity,eventCategoryMatcher} from './text-match.ts';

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
  query:z.string().max(300).optional().describe('Keywords or a short question, for example "legaltech conferences in New York". Every meaningful word must match; close spellings are used only when nothing matches exactly.'),country:z.string().max(100).optional().describe('Country name or alias (USA, US, UK, England, Swiss). Case- and accent-insensitive.'),city:z.string().max(100).optional().describe('City name or alias (NYC, Zurich). Case- and accent-insensitive.'),category:z.string().max(150).optional().describe('Case-insensitive word match, for example dedicated_legaltech, broader_legal_industry, legal_operations, litigation_ediscovery (ediscovery), bar_association, technology_law, in_house_counsel. Unknown values return valid_categories.'),attendance_format:z.enum(['in-person','hybrid','virtual']).optional(),year:z.number().int().min(2026).max(2027).optional(),
  start_date:dateSchema.optional(),end_date:dateSchema.optional(),as_of:dateSchema.optional(),include_dates_pending:z.boolean().default(false),limit:z.number().int().min(1).max(100).default(25),offset:z.number().int().min(0).default(0)
});
const contains=(value:unknown,q:string)=>norm(String(value??'')).includes(q);
// Country and city filters accept common aliases ("USA", "U.K.", "England", "Swiss", "NYC"). Aliases replace the raw text,
// so "US" no longer matches inside "Australia".
const inPlace=(value:string|null,q:string,canon:(s:string)=>string)=>contains(value,canon(q));
// Whole phrase first, then every meaningful word must appear somewhere in the event, so
// "Legal Innovation Switzerland", "Swiss legal tech" and "legaltech conferences in New York" all match.
// Filler ("conferences", "in", "legal tech" as a qualifier) is dropped; places accept aliases (see text-match.ts).
function matchesQuery(e:EventsDataset['events'][number],query:string,fuzzy=false){
  const hay=norm(JSON.stringify([e.name,e.aliases,e.organizer,e.city,e.country,e.venue,e.edition_year,e.categories,e.topics,e.audience]));
  if(hasPhrase(hay,query))return true;
  return matchWords(hay,parseQuery(query),fuzzy);
}
// The snake_case labels are the standardised ones; the free-text labels are original research wording.
const EVENT_CATEGORIES=(data:EventsDataset)=>[...new Set(data.events.flatMap(e=>e.categories).filter(c=>/^[a-z_]+$/.test(c)))].sort();
export function searchEventsIn(data:EventsDataset,input:unknown={}){
  const f=eventFilterSchema.parse(input);
  if(f.start_date&&f.end_date&&f.start_date>f.end_date)throw new Error('start_date must precede end_date');
  const asOf=f.as_of??new Date().toISOString().slice(0,10);
  const cutoff=f.start_date&&f.start_date>asOf?f.start_date:asOf;
  // Close spellings ("legalwek") only when no event at all matches exactly, so ordinary searches stay precise.
  const fuzzy=!!f.query&&!data.events.some(e=>matchesQuery(e,f.query!));
  const cat=f.category?eventCategoryMatcher(f.category):null;
  // An unknown category gets the list of standard values instead of a silent zero.
  const unknownCategory=!!cat&&!data.events.some(e=>e.categories.some(cat));
  const matches=data.events.filter(e=>{
    if(f.year&&e.edition_year!==f.year)return false;
    if(f.country&&!inPlace(e.country,f.country,canonicalCountry)||f.city&&!inPlace(e.city,f.city,canonicalCity)||cat&&!e.categories.some(cat))return false;
    // Preserve alternatives when supplied attendance formats disagree.
    if(f.attendance_format&&e.attendance_format!==f.attendance_format&&!e.conflicts.attendance_format?.includes(f.attendance_format))return false;
    if(f.query&&!matchesQuery(e,f.query,fuzzy))return false;
    if(!e.start_date)return f.include_dates_pending&&!f.start_date&&!f.end_date&&(!e.edition_year||e.edition_year>=Number(asOf.slice(0,4)));
    return (e.end_date??e.start_date)>=cutoff&&(!f.end_date||e.start_date<=f.end_date);
  });
  // Tell the assistant when undated events were left out, so a named lookup never reads as "no record".
  const hiddenUndated=f.include_dates_pending||!f.query?0:data.events.filter(e=>!e.start_date&&matchesQuery(e,f.query!,fuzzy)&&(!e.edition_year||e.edition_year>=Number(asOf.slice(0,4)))).length;
  return {dataset_version:data.dataset_version,as_of:asOf,coverage:{start:data.coverage_start,end:data.coverage_end},verification_notice:data.methodology+' '+CITE_RULE,total_matches:matches.length,...(unknownCategory?{valid_categories:EVENT_CATEGORIES(data)}:{}),...(fuzzy?{close_spelling_used:true}:{}),...(hiddenUndated||fuzzy||unknownCategory?{hint:[unknownCategory?`Unknown category "${f.category}". Standard values: ${EVENT_CATEGORIES(data).join(', ')}. Matching is by word, so "legaltech" or "legal operations" also work.`:'',hiddenUndated?'Some matching events have no confirmed dates. Repeat with include_dates_pending=true to see them.':'',fuzzy?'No event matched the query exactly, so close spellings were used. Check the names before relying on them.':''].filter(Boolean).join(' ')}:{}),...(hiddenUndated?{undated_matches_hidden:hiddenUndated}:{}),next_offset:f.offset+f.limit<matches.length?f.offset+f.limit:null,events:matches.slice(f.offset,f.offset+f.limit).map(({claims,...event})=>event)};
}
export function getEventIn(data:EventsDataset,id:string){
  const event=data.events.find(e=>e.id===id);
  if(!event)throw new Error('Event not found');
  return {dataset_version:data.dataset_version,verification_notice:data.methodology+' '+CITE_RULE,event};
}
