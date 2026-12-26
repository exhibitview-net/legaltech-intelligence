// Writes the dataset release files: ../../datasets/ (deals.csv, deals.json, events.csv, events.json, the Kaggle
// dataset-metadata.json and the Hugging Face dataset card README.md), plus ../../.zenodo.json and ../../CITATION.cff.
// Why: researchers and data people look for datasets on Zenodo, Kaggle and Hugging Face, not in MCP servers. These
// files let each platform take the research as a citable, versioned release, under the same CC BY 4.0 license
// (DATA-LICENSE.md, /terms). Only reviewed, in-scope deals and dated events go in: records labelled pending,
// borderline or unresolved, pending milestones and events with dates still pending are left out.
// Run after every data update:
//   npm run export:datasets             write the files
//   npm run export:datasets -- --check  fail if a file is out of date (also run by npm test)
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {datasetSchema,type Transaction} from '../src/schema.ts';
import {parseEvents,type EventRecord} from '../src/events-core.ts';
import {readable} from '../src/mcp-core.ts';
import {SITE,dealsCite,eventsCite} from '../src/guide.ts';

const here=import.meta.dirname,root=resolve(here,'../..'),out=resolve(root,'datasets');
const REPO='https://github.com/exhibitview-net/legaltech-intelligence';
const TITLE='Legaltech deals and legal conferences';
const KEYWORDS=['legal','legaltech','legal technology','funding','venture capital','mergers and acquisitions','conferences','events'];

// RFC 4180 CSV: fields with a comma, quote or line break are quoted, quotes doubled. Lists are joined with " | ".
const LIST=' | ';
const cell=(v:unknown)=>{const s=v===null||v===undefined?'':Array.isArray(v)?v.join(LIST):String(v);return /[",\r\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s;};
const csv=(columns:string[],rows:Record<string,unknown>[])=>[columns.join(','),...rows.map(r=>columns.map(c=>cell(r[c])).join(','))].join('\n')+'\n';
const json=(v:unknown)=>JSON.stringify(v,null,2)+'\n';
const uniq=(a:string[])=>[...new Set(a)];

export function loadData(){
  const deals=datasetSchema.parse(JSON.parse(readFileSync(resolve(here,'../data/transactions.json'),'utf8')));
  const events=parseEvents(JSON.parse(readFileSync(resolve(here,'../data/events.json'),'utf8')));
  return {deals,events};
}

// Reviewed, core-scope deals, the records the tools return by default, with only their reviewed milestones.
// report_evidence (paragraphs copied from the research reports) stays in the repository data; sources keep their links.
export function releaseDeals(all:Transaction[]){
  return all.filter(t=>t.review_status==='reviewed'&&t.scope==='core')
    .map(({report_evidence:_r,...t})=>readable({...t,milestones:t.milestones.filter(m=>m.review_status==='reviewed')}))
    .sort((a,b)=>(a.announcement_date??'').localeCompare(b.announcement_date??'')||a.id.localeCompare(b.id));
}
// Dated events (past editions included, as a record of what took place). claims holds the raw research inputs and stays in the repository data.
export function releaseEvents(all:EventRecord[]){
  return all.filter(e=>e.schedule_status==='dated'&&e.start_date)
    .map(({claims:_c,...e})=>readable(e))
    .sort((a,b)=>a.start_date!.localeCompare(b.start_date!)||a.id.localeCompare(b.id));
}
const eventCategories=(e:EventRecord)=>{const std=e.categories.filter(c=>/^[a-z_]+$/.test(c));return uniq(std.length?std:e.categories.map(c=>c.toLowerCase()));};

const DEAL_COLUMNS:[string,string][]=[
  ['id','Stable record id, as used by the MCP tools and the REST API'],
  ['company_name','Company that raised money or was acquired'],['company_id','Stable company id'],['website','Company website'],
  ['product','What the company makes'],['category','Legal technology segment'],
  ['type','funding, funding_disclosure (historical totals), debt_financing, acquisition, merger, majority_investment or asset_purchase'],
  ['round','Funding round label (Seed, Series A and so on), blank for acquisitions'],
  ['announcement_date','Date the deal was first announced (YYYY-MM-DD)'],['completion_date','Date an acquisition was reported complete, if any'],
  ['buyer','Acquirer, for acquisitions and mergers'],['investors','Investors named in the sources'],
  ['amount_value','First disclosed amount, in its original currency; blank when undisclosed'],['amount_currency','ISO currency code of amount_value'],
  ['amount_qualifier','reported, approximate or lower_bound'],['amount_milestone','Which milestone the amount belongs to (announcement, extension, completion)'],
  ['milestones','Number of dated milestones (full detail in deals.json)'],
  ['source_urls','Source links, separated by " | "'],['notes','Research notes, separated by " | "']];
const EVENT_COLUMNS:[string,string][]=[
  ['id','Stable record id, as used by the MCP tools and the REST API'],['name','Conference name and edition'],['edition_year','Edition year'],
  ['start_date','First day (YYYY-MM-DD)'],['end_date','Last day (YYYY-MM-DD)'],['city','City'],['country','Country'],['venue','Venue'],
  ['attendance_format','in-person, hybrid or virtual'],['organizer','Organizer'],['official_website','Official event website'],['registration_url','Registration page'],
  ['categories','Event categories, separated by " | "'],['topics','Topics, separated by " | "'],['audience','Intended audience, separated by " | "'],
  ['conflicting_fields','Fields where research sources disagree; every version is in events.json under conflicts'],
  ['review_status','Always supplied_unverified: research, not independent verification'],['research_as_of','Date of the research this record comes from'],
  ['source_urls','Source links, separated by " | "'],['notes','Research notes, separated by " | "']];

function dealRow(t:ReturnType<typeof releaseDeals>[number]){
  const withAmount=t.milestones.find(m=>m.amount),completion=t.milestones.find(m=>m.kind==='completion');
  return {...t,completion_date:completion?.date??null,amount_value:withAmount?.amount?.value??null,amount_currency:withAmount?.amount?.currency??null,
    amount_qualifier:withAmount?.amount?.qualifier??null,amount_milestone:withAmount?.kind??null,milestones:t.milestones.length,
    source_urls:uniq(t.sources.map(s=>s.url))};
}
function eventRow(e:ReturnType<typeof releaseEvents>[number]){
  const r=e as typeof e&{official_website?:string|null,registration_url?:string|null};
  return {...e,official_website:r.official_website??null,registration_url:r.registration_url??null,categories:eventCategories(e as EventRecord),
    topics:uniq(e.topics),audience:uniq(e.audience),conflicting_fields:Object.keys(e.conflicts)};
}

export function buildDatasetFiles(){
  const {deals,events}=loadData();
  const dealRecords=releaseDeals(deals.transactions),eventRecords=releaseEvents(events.events);
  const dv=deals.dataset_version,ev=events.dataset_version;
  const version=`deals ${dv}, events ${ev}`;
  // The release date is the later of the two dataset dates, so it changes only when the data does.
  const released=[dv,ev].map(v=>v.match(/\d{4}-\d{2}-\d{2}/)![0]).sort().at(-1)!;
  const eventDates=eventRecords.map(e=>e.start_date!).sort();
  const summary=`${dealRecords.length} reviewed legaltech funding rounds, acquisitions and related deals announced from ${deals.coverage.start} to ${deals.coverage.end}, and ${eventRecords.length} dated legal and legaltech conferences from ${eventDates[0]} to ${eventDates.at(-1)}, each with source links.`;
  const license='CC BY 4.0';
  const credit=`Credit ExhibitView with a link to ${SITE}.`;
  const dealsCiteLine=dealsCite(dv),eventsCiteLine=eventsCite(ev);
  const wrap=(name:string,cite:string,v:string,records:unknown[])=>({name,version:v,license:`${license} (https://creativecommons.org/licenses/by/4.0/). ${credit}`,how_to_cite:cite,source:SITE,repository:REPO,records_note:'Reviewed records only. Pending, borderline and undated records are in the repository data and the MCP server.',record_count:records.length,records});

  const files:{path:string,content:string}[]=[];
  const add=(path:string,content:string)=>files.push({path:resolve(root,path),content});
  add('datasets/deals.csv',csv(DEAL_COLUMNS.map(c=>c[0]),dealRecords.map(dealRow)));
  add('datasets/deals.json',json(wrap('ExhibitView legaltech deals',dealsCiteLine,dv,dealRecords)));
  add('datasets/events.csv',csv(EVENT_COLUMNS.map(c=>c[0]),eventRecords.map(eventRow)));
  add('datasets/events.json',json(wrap('ExhibitView legal conferences',eventsCiteLine,ev,eventRecords)));

  const description=`${summary} Compiled by ExhibitView from public sources such as company announcements, legal industry news and organizer pages. Amounts stay in their original currency and undisclosed amounts stay blank. Event records are research, not independent verification: confirm details with the organizer. Not every deal or event is included. The same research is available to AI assistants through a free MCP server and a REST API at ${SITE}. Updated every two weeks.`;
  // Kaggle: `kaggle datasets create -p datasets` (first time) or `kaggle datasets version -p datasets -m "..."`.
  add('datasets/dataset-metadata.json',json({
    title:TITLE,id:'exhibitview/legaltech-deals-and-legal-conferences',subtitle:'Legaltech funding, acquisitions and legal conferences, with sources',
    description,isPrivate:false,licenses:[{name:'CC-BY-4.0'}],keywords:['law','business','finance','investing','events'],
    resources:[
      {path:'deals.csv',description:'Reviewed legaltech deals, one row per deal.',schema:{fields:DEAL_COLUMNS.map(([name,description])=>({name,description,type:name==='amount_value'?'number':name==='milestones'?'integer':'string'}))}},
      {path:'deals.json',description:'The same deals with every milestone, source and note.'},
      {path:'events.csv',description:'Dated legal and legaltech conferences, one row per edition.',schema:{fields:EVENT_COLUMNS.map(([name,description])=>({name,description,type:name==='edition_year'?'integer':'string'}))}},
      {path:'events.json',description:'The same events with conflicting values and notes.'}]}));

  // Hugging Face dataset card. Upload the datasets/ folder as the dataset repository.
  const table=(cols:[string,string][])=>['| Column | Description |','|---|---|',...cols.map(([n,d])=>`| \`${n}\` | ${d.replace(/\|/g,'\\|')} |`)].join('\n');
  add('datasets/README.md',`---
license: cc-by-4.0
pretty_name: ${TITLE}
language:
- en
task_categories:
- table-question-answering
- question-answering
tags:
- legal
- legaltech
- funding
- mergers-and-acquisitions
- conferences
size_categories:
- n<1K
configs:
- config_name: deals
  data_files:
  - split: train
    path: deals.csv
  default: true
- config_name: events
  data_files:
  - split: train
    path: events.csv
---

# ${TITLE}

${summary}

Compiled by ExhibitView from public sources such as company announcements, legal industry news and organizer pages. The research is updated every two weeks. This release is version ${version}.

- **Deals** (\`deals.csv\`, \`deals.json\`): funding rounds, acquisitions, mergers, majority investments and asset purchases in legal technology. Amounts stay in their original currency and are never converted. Undisclosed amounts and investors stay blank rather than estimated.
- **Events** (\`events.csv\`, \`events.json\`): legal and legaltech conferences with dates, place, organizer and official links. Where research sources disagree on a field, every version is kept in \`events.json\` under \`conflicts\`.

The JSON files hold the full records (every milestone, source and note); the CSV files flatten them to one row per deal or event, with lists separated by \` | \`.

## What is left out

- Deal records still labelled pending, borderline or unresolved, and events whose dates are still pending. They are in the [repository data](${REPO}/tree/main/legaltech-mcp/data) and the MCP server, clearly labelled.
- Not every deal or event is included: a missing record does not mean it did not happen.
- No valuations, revenue or deal prices unless a source reported them.
- Event records are research, not independent verification. Confirm dates, venue and registration with the organizer.

## Columns

### deals.csv

${table(DEAL_COLUMNS)}

### events.csv

${table(EVENT_COLUMNS)}

## Use it from an AI assistant

The same research is served by a free, read-only MCP server at \`${SITE}/public/mcp\` (no sign-in), a REST API at \`${SITE}/api/v1/\` and a conference calendar feed at \`${SITE}/events.ics\`. Coverage, sourcing and labels: ${SITE}/data.

## License and citation

${license} (https://creativecommons.org/licenses/by/4.0/). You may share and adapt the data for any purpose, including commercially. ${credit} Articles and announcements linked as sources belong to their publishers.

> ${dealsCiteLine}

> ${eventsCiteLine}

Corrections: growth@exhibitview.net, with the record id and a link to a public source.
`);

  // Zenodo reads .zenodo.json from the repository root when a GitHub release is archived.
  add('.zenodo.json',json({
    title:`${TITLE} (ExhibitView)`,upload_type:'dataset',version,publication_date:released,
    description:`<p>${description}</p><p>Files: deals.csv and deals.json (reviewed legaltech deals), events.csv and events.json (dated legal conferences), in the datasets/ folder. Code in the repository is under the MIT License.</p>`,
    creators:[{name:'ExhibitView'}],license:'cc-by-4.0',access_right:'open',keywords:KEYWORDS,
    related_identifiers:[
      {identifier:SITE,relation:'isDocumentedBy',resource_type:'other'},
      {identifier:`${SITE}/data`,relation:'isDocumentedBy',resource_type:'other'},
      {identifier:REPO,relation:'isSupplementTo',resource_type:'software'}]}));

  // GitHub shows "Cite this repository" from CITATION.cff.
  const q=(s:string)=>JSON.stringify(s);
  add('CITATION.cff',`cff-version: 1.2.0
message: ${q(`If you use this data, please cite it as below and link to ${SITE}.`)}
type: dataset
title: ${q(`${TITLE} (ExhibitView)`)}
abstract: ${q(summary)}
authors:
  - name: ExhibitView
    website: "https://exhibitview.net"
    email: growth@exhibitview.net
version: ${q(version)}
date-released: ${released}
license: CC-BY-4.0
url: ${q(SITE)}
repository-code: ${q(REPO)}
keywords:
${KEYWORDS.map(k=>`  - ${q(k)}`).join('\n')}
`);
  return {files,counts:{deals:dealRecords.length,events:eventRecords.length}};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const check=process.argv.includes('--check');
  const stale:string[]=[];
  const {files,counts}=buildDatasetFiles();
  mkdirSync(out,{recursive:true});
  for(const {path,content} of files){
    let current='';try{current=readFileSync(path,'utf8');}catch{}
    if(current===content)continue;
    if(check)stale.push(relative(root,path));else{writeFileSync(path,content);console.log('Wrote',relative(root,path));}
  }
  if(stale.length){console.error('Out of date, run npm run export:datasets:\n'+stale.join('\n'));process.exit(1);}
  console.log(check?'Dataset files are up to date':'Done',`(${counts.deals} deals, ${counts.events} events)`);
}
