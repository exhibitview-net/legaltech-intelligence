// Dataset release files for Zenodo, Kaggle and Hugging Face (scripts/export-datasets.ts): the committed files match
// the current data, hold only reviewed deals and dated events, and every platform file names the same license.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const exp=await import(new URL('../scripts/export-datasets.ts',import.meta.url).href) as typeof import('../scripts/export-datasets.ts');
const root=new URL('../../',import.meta.url);
const read=(p:string)=>readFileSync(new URL(p,root),'utf8');

// Minimal RFC 4180 reader, enough to check the files parse back to the right rows.
function parseCsv(text:string){
  const rows:string[][]=[];let row:string[]=[],field='',quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"')quoted=false;else field+=c;continue;}
    if(c==='"')quoted=true;else if(c===','){row.push(field);field='';}else if(c==='\n'){row.push(field);rows.push(row);row=[];field='';}else field+=c;
  }
  const [head,...body]=rows;return body.map(r=>{assert.equal(r.length,head.length,'column count');return Object.fromEntries(head.map((h,i)=>[h,r[i]]));});
}

test('the committed dataset files match the data (run npm run export:datasets after a data update)',()=>{
  for(const {path,content} of exp.buildDatasetFiles().files)assert.equal(readFileSync(path,'utf8'),content,path);
});

test('only reviewed, in-scope deals and dated events are released',()=>{
  const {deals,events}=exp.loadData();
  const dealsJson=JSON.parse(read('datasets/deals.json')),eventsJson=JSON.parse(read('datasets/events.json'));
  const reviewed=deals.transactions.filter(t=>t.review_status==='reviewed'&&t.scope==='core');
  assert.equal(dealsJson.records.length,reviewed.length);
  assert.ok(dealsJson.records.every((t:any)=>t.review_status==='reviewed'&&t.scope==='core'&&t.milestones.every((m:any)=>m.review_status==='reviewed')));
  assert.ok(dealsJson.records.every((t:any)=>!('report_evidence' in t)));
  const dated=events.events.filter(e=>e.schedule_status==='dated');
  assert.equal(eventsJson.records.length,dated.length);
  assert.ok(eventsJson.records.every((e:any)=>e.start_date&&!('claims' in e)));
  assert.equal(dealsJson.version,deals.dataset_version);assert.equal(eventsJson.version,events.dataset_version);
  const dealRows=parseCsv(read('datasets/deals.csv')),eventRows=parseCsv(read('datasets/events.csv'));
  assert.deepEqual(dealRows.map(r=>r.id),dealsJson.records.map((t:any)=>t.id));
  assert.deepEqual(eventRows.map(r=>r.id),eventsJson.records.map((e:any)=>e.id));
  const harvey=dealRows.find(r=>r.id==='harvey-2026-03-25-funding');
  assert.ok(harvey&&harvey.company_name==='Harvey'&&/^\d+(\.\d+)?$/.test(harvey.amount_value)&&harvey.amount_currency==='USD');
});

test('every platform file names CC BY 4.0 and credits ExhibitView, with no personal names',()=>{
  const kaggle=JSON.parse(read('datasets/dataset-metadata.json')),zenodo=JSON.parse(read('.zenodo.json'));
  const card=read('datasets/README.md'),cff=read('CITATION.cff');
  assert.deepEqual(kaggle.licenses,[{name:'CC-BY-4.0'}]);
  assert.deepEqual(kaggle.resources.map((r:any)=>r.path),['deals.csv','deals.json','events.csv','events.json']);
  assert.match(kaggle.id,/^[a-z0-9-]+\/[a-z0-9-]+$/);
  assert.equal(zenodo.license,'cc-by-4.0');assert.equal(zenodo.upload_type,'dataset');
  assert.deepEqual(zenodo.creators,[{name:'ExhibitView'}]);
  assert.ok(zenodo.related_identifiers.some((r:any)=>r.identifier==='https://mcp.exhibitview.net'));
  assert.ok(zenodo.related_identifiers.some((r:any)=>r.identifier==='https://github.com/exhibitview-net/legaltech-intelligence'));
  const front=card.split('---\n')[1];
  for(const line of ['license: cc-by-4.0','pretty_name: ','task_categories:','- legal','- legaltech','- funding','path: deals.csv','path: events.csv'])assert.ok(front.includes(line),line);
  assert.match(cff,/^cff-version: 1\.2\.0$/m);assert.match(cff,/^type: dataset$/m);assert.match(cff,/^license: CC-BY-4\.0$/m);
  assert.match(cff,/^ {2}- name: ExhibitView$/m);
  assert.match(read('DATA-LICENSE.md'),/CC BY 4\.0/);
  for(const t of [card,cff,JSON.stringify(kaggle),JSON.stringify(zenodo)])assert.doesNotMatch(t,/[–—]|Windgrove/);
});
