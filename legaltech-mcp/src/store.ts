import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {datasetSchema,type Dataset,type Transaction} from './schema.ts';

const sourceRoot=fileURLToPath(new URL('../',import.meta.url));
export const root=existsSync(resolve(sourceRoot,'data/transactions.json'))?sourceRoot:resolve(sourceRoot,'..');
export const defaultDb=resolve(root,'data/deals.sqlite');
export function importDataset(path=resolve(root,'data/transactions.json'), dbPath=process.env.MCP_DB_PATH||defaultDb){
  const raw=readFileSync(path);const data=datasetSchema.parse(JSON.parse(raw.toString()));
  const ids=new Set<string>();const knownReports=new Set(data.reports.map(r=>r.file));
  for(const r of data.reports){
    if(r.file!==r.file.split('/').pop()||!/\.(rtf|json)$/.test(r.file))throw new Error('Unsafe source report name');
    const hash=createHash('sha256').update(readFileSync(resolve(dirname(path),'source-reports',r.file))).digest('hex');
    if(hash!==r.sha256)throw new Error(`Source report hash mismatch: ${r.file}`);
  }
  for(const t of data.transactions){
    if(ids.has(t.id))throw new Error(`Duplicate transaction ID: ${t.id}`);ids.add(t.id);
    if(t.review_status==='reviewed'&&(t.scope!=='core'||!t.sources.length))throw new Error(`Reviewed record needs core scope and sources: ${t.id}`);
    const milestones=new Set<string>();
    for(const m of t.milestones){
      const key=m.date+'/'+m.kind;if(milestones.has(key))throw new Error(`Duplicate milestone: ${t.id} ${key}`);milestones.add(key);
      if(!knownReports.has(m.source_report))throw new Error('Unknown milestone report');
      if(m.amount_eligible_for_subtotal&&(!m.amount||m.amount.qualifier==='lower_bound'||!['announcement','extension'].includes(m.kind)))throw new Error('Invalid subtotal eligibility');
    }
    for(const s of [...t.sources,...t.report_evidence])if(!knownReports.has(s.report))throw new Error('Unknown evidence report');
  }
  mkdirSync(dirname(dbPath),{recursive:true});const db=new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS snapshots(version TEXT PRIMARY KEY, sha256 TEXT NOT NULL, metadata TEXT NOT NULL); CREATE TABLE IF NOT EXISTS transactions(id TEXT PRIMARY KEY, company_id TEXT NOT NULL, kind TEXT NOT NULL, announcement_date TEXT, review_status TEXT NOT NULL, payload TEXT NOT NULL); CREATE INDEX IF NOT EXISTS company_idx ON transactions(company_id); CREATE INDEX IF NOT EXISTS announcement_idx ON transactions(announcement_date);');
  const hash=createHash('sha256').update(raw).digest('hex');
  const old=db.prepare('SELECT sha256 FROM snapshots WHERE version=?').get(data.dataset_version);
  if(old&&old.sha256!==hash){db.close();throw new Error('Dataset version already exists with different content. Bump dataset_version.');}
  db.exec('BEGIN IMMEDIATE');
  try{
    db.exec('DELETE FROM transactions');
    const insert=db.prepare('INSERT INTO transactions VALUES(?,?,?,?,?,?)');
    for(const t of data.transactions)insert.run(t.id,t.company_id,t.type,t.announcement_date,t.review_status,JSON.stringify(t));
    const {transactions,...metadata}=data;
    db.prepare('INSERT OR IGNORE INTO snapshots VALUES(?,?,?)').run(data.dataset_version,hash,JSON.stringify(metadata));
    db.exec('CREATE TABLE IF NOT EXISTS active_snapshot(version TEXT NOT NULL); DELETE FROM active_snapshot;');
    db.prepare('INSERT INTO active_snapshot VALUES(?)').run(data.dataset_version);
    db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e;}finally{db.close();}
  return {version:data.dataset_version,transactions:data.transactions.length,sha256:hash};
}
export function openStore(path=process.env.MCP_DB_PATH||defaultDb){
  if(!existsSync(path))throw new Error('Database missing. Run npm run import first.');
  const db=new DatabaseSync(path,{readOnly:true});
  const row=db.prepare('SELECT metadata FROM snapshots WHERE version=(SELECT version FROM active_snapshot)').get();
  if(!row)throw new Error('No active dataset');
  return {metadata:JSON.parse(String(row.metadata)) as Omit<Dataset,'transactions'>,
    all:()=>db.prepare('SELECT payload FROM transactions ORDER BY COALESCE(announcement_date,\'9999\'),id').all().map(r=>JSON.parse(String(r.payload)) as Transaction),
    get:(id:string)=>{const r=db.prepare('SELECT payload FROM transactions WHERE id=?').get(id);return r?JSON.parse(String(r.payload)) as Transaction:null;},
    close:()=>db.close()};
}
export type Store=ReturnType<typeof openStore>;
