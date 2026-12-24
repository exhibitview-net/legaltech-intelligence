import type {Store} from './store.ts';
import type {EventsDataset} from './events-core.ts';
import {DEAL_CATEGORIES,ROUNDS,CITE_RULE} from './schema.ts';

// Shared wording for the server instructions, the reference resource and the prompts, so they never drift apart.
export const SITE='https://mcp.exhibitview.net';
export const dealsCite=(v:string)=>`ExhibitView legaltech deals dataset, version ${v}, ${SITE}`;
export const eventsCite=(v:string)=>`ExhibitView legal events research, version ${v}, ${SITE}`;
// Taken from the real test list, so the examples are questions the data can answer.
export const EXAMPLES=[
  'Which legaltech deals were announced between 11 and 22 December 2026?',
  'How much disclosed legaltech funding was raised each month in 2026, by currency?',
  'Did Wolters Kluwer acquire Zeno, and when was it announced?',
  'What funding rounds and acquisitions did Harvey make in 2026?',
  'Which December 2026 deals are still pending review?',
  'Which legal tech conferences take place in the United States in Q1 2027?',
  'How reliable are the Legalweek 2027 dates?',
  'When and where is Legal Innovation 2027 in Switzerland?'
];
export const coverageText=(store:Store,events:EventsDataset)=>({
  covered:[`Legaltech funding rounds, acquisitions, mergers and majority investments announced ${store.metadata.coverage.start} to ${store.metadata.coverage.end}, with source links.`,
    `Legal and legaltech conferences from ${events.coverage_start} to ${events.coverage_end}, with organizer links, date status and conflicts.`,
    'Company histories as target or buyer, investor lookups by name, monthly counts, and disclosed amounts split by currency.'],
  not_covered:['Deals announced before 2026 (a few earlier records appear only as context or pending leads).',
    'Not exhaustive: a missing deal or event does not mean it did not happen.',
    'No valuations, revenue or deal prices unless a source reported them. No currency conversion or market totals.',
    'Events are research awaiting source-page checks; dates and venues can change.']
});
const count=(values:(string|null|undefined)[])=>{const m:Record<string,number>={};for(const v of values)if(v)m[v]=(m[v]||0)+1;return Object.fromEntries(Object.entries(m).sort((a,b)=>b[1]-a[1]));};
// Counts come from the live data on every read, so the reference matches what the tools return.
export function reference(store:Store,events:EventsDataset){
  const all=store.all(),reviewed=all.filter(t=>t.review_status==='reviewed'&&t.scope==='core');
  const split=(key:'category'|'type'|'round')=>{const a=count(all.map(t=>t[key])),r=count(reviewed.map(t=>t[key]));return Object.fromEntries(Object.entries(a).map(([k,n])=>[k,{reviewed:r[k]??0,all:n}]));};
  const amounts=all.flatMap(t=>t.milestones).filter(m=>m.amount);
  return {license:{data:'CC BY 4.0: reuse is allowed with credit to ExhibitView and a link to https://mcp.exhibitview.net',code:'MIT, https://github.com/exhibitview-net/legaltech-intelligence'},deals:{dataset_version:store.metadata.dataset_version,coverage:store.metadata.coverage,records:{reviewed:reviewed.length,all:all.length},
      counts_note:'reviewed = default results; all includes pending and borderline records (include_pending=true).',
      categories:split('category'),canonical_categories:DEAL_CATEGORIES,types:split('type'),rounds:split('round'),canonical_rounds:ROUNDS,
      currencies:count(amounts.map(m=>m.amount!.currency)),currencies_note:'Counts of milestones with a disclosed amount. Amounts are never converted between currencies.',
      how_to_cite:dealsCite(store.metadata.dataset_version)},
    events:{dataset_version:events.dataset_version,coverage:{start:events.coverage_start,end:events.coverage_end},records:events.events.length,
      countries:count(events.events.map(e=>e.country)),categories:count(events.events.flatMap(e=>e.categories).filter(c=>/^[a-z_]+$/.test(c))),
      schedule_status:count(events.events.map(e=>e.schedule_status)),how_to_cite:eventsCite(events.dataset_version)},
    what_can_this_answer:{...coverageText(store,events),example_questions:EXAMPLES},
    citation_rule:CITE_RULE};
}
export function dealBriefPrompt(a:{company?:string,month?:string}){
  const subject=a.company?`the company "${a.company}"`:a.month?`legaltech deals in ${a.month}`:'the most recent month of legaltech deals';
  return `Write a short sourced brief on ${subject} using the ExhibitView legaltech MCP.
Steps:
1. ${a.company?'Call resolve_company first and use the exact name it returns. If it returns candidates, say which one you picked. Then call get_company_history with include_pending=true.':'Call summarize_activity for the month, then search_transactions with the same dates and include_pending=true.'}
2. Call get_transaction for each deal you mention, to read its sources and qualifications.
3. Write the brief in two parts: reviewed deals first, then pending records under their own heading, labelled unconfirmed.
Rules:
- ${CITE_RULE}
- Write "undisclosed" for any amount, investor or price the sources do not give. Never estimate.
- Give dates as announcement dates and say when a later completion or extension differs.
- Keep currencies separate. Use summarize_activity subtotals, not your own sums.
- End with: Source: the how_to_cite line from the results.`;
}
export function eventShortlistPrompt(a:{role:string,date_range:string,country?:string}){
  return `Build a shortlist of legal and legaltech events for a ${a.role}, ${a.date_range}${a.country?`, in ${a.country}`:''}, using the ExhibitView legaltech MCP.
Steps:
1. Call search_events with start_date and end_date${a.country?' and country':''}. Add a query or category that fits the role. Then repeat without dates and with include_dates_pending=true (and year) to catch editions with no confirmed dates.
2. Call get_event for each event you keep, to read organizer links, claims and conflicts.
3. Return 5 to 10 events: name, dates, city and country, why it fits the role, organizer link, and date reliability.
Rules:
- Date reliability: "dated" only when the event has dates and no date conflicts; otherwise say "unverified date" and give every date in conflicts.
- All events are research awaiting source-page checks. Never call them confirmed.
- ${CITE_RULE}
- End with: Source: the how_to_cite line from the results.`;
}
const DEAL_RULES=`Rules:
- ${CITE_RULE}
- Write "undisclosed" for any amount, investor or price the sources do not give. Never estimate.
- Keep currencies separate. Use summarize_activity subtotals, not your own sums.
- Pending records go under their own heading, labelled unconfirmed.
- End with: Source: the how_to_cite line from the results.`;
export function marketRoundupPrompt(a:{period:string,category?:string}){
  return `Write a legaltech market roundup for ${a.period}${a.category?`, focused on ${a.category}`:''}, using the ExhibitView legaltech MCP.
Steps:
1. Turn the period into start_date and end_date. Call summarize_activity with them${a.category?' and the category':''} for counts and per-currency totals.
2. Call search_transactions with the same filters, type=funding, then type=acquisition. Page with next_offset until done.
3. Call get_transaction for the deals you name, to read sources and qualifications.
4. Write: a two-sentence overview, the largest disclosed rounds (one table per currency), every acquisition with its buyer, and anything notable such as repeat buyers or round extensions.
${DEAL_RULES}`;
}
export function acquirerActivityPrompt(a:{buyer:string,since?:string}){
  return `Summarize what ${a.buyer} has acquired${a.since?` since ${a.since}`:''}, using the ExhibitView legaltech MCP.
Steps:
1. Call resolve_company with "${a.buyer}" and use the exact name it returns.
2. Call search_transactions with buyer set to that name${a.since?' and start_date':''}, and include_pending=true. Also call get_company_history for its own funding.
3. Call get_transaction for each acquisition to read the announcement and completion dates and sources.
4. Write a table (date, company acquired, what it does, price or "undisclosed", source), then two or three sentences on the pattern: which product areas, how often, and how its own funding lines up.
${DEAL_RULES}`;
}
export function categoryLandscapePrompt(a:{category:string,year?:string}){
  return `Map the ${a.category} segment of legaltech${a.year?` in ${a.year}`:''} using the ExhibitView legaltech MCP.
Steps:
1. Read the exhibitview://reference resource for the valid category names and pick the one that matches "${a.category}".
2. Call summarize_activity and search_transactions with that category${a.year?' and the year as start_date and end_date':''}, include_pending=true.
3. Call get_transaction for the companies you name.
4. Write: who raised (round, amount, lead investor), who was acquired and by whom, the most active investors and buyers, and three short takeaways a founder or in-house team could use.
${DEAL_RULES}`;
}
