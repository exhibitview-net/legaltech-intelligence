"""Merge JSON research updates (data/source-reports/*.json) into data/transactions.json.

Why: monthly research after September 2026 arrives as structured JSON, not RTF
reports, so it is added on top of the RTF-built dataset instead of being parsed.
Run after scripts/build_dataset.py (npm run data:build does both). Idempotent:
records and milestones from an update file are removed and re-added each run.

Update file shape:
{"report": "<this file name>", "coverage_end": "YYYY-MM-DD", "dataset_version": "...",
 "transactions": [<full transaction records, milestones/sources pointing at this report>],
 "milestones_for_existing": [{"transaction_id": "...", "milestone": {...}, "sources": [...]}],
 "supersedes": ["<ids of undated 'unresolved' leads from the monthly reports that a dated record here replaces>"]}
"""
from pathlib import Path
import json, hashlib, sys
from public_notes import check
from labels import round_label, check_categories
ROOT=Path(__file__).resolve().parents[1]
path=ROOT/'data/transactions.json'
data=json.loads(path.read_text())
updates=sorted((ROOT/'data/source-reports').glob('*.json'))
# Drop anything a previous run added from any JSON update (including files since renamed).
added=lambda r:r.endswith('.json')
kept=[]
for t in data['transactions']:
    had=any(added(m['source_report']) for m in t['milestones'])
    t['milestones']=[m for m in t['milestones'] if not added(m['source_report'])]
    t['sources']=[s for s in t['sources'] if not added(s['report'])]
    if t['milestones'] or not had: kept.append(t)
data['transactions']=kept
data['reports']=[r for r in data['reports'] if not added(r['file'])]
for f in updates:
    name=f.name
    u=json.loads(f.read_text())
    if u.get('report')!=name: sys.exit(f'{name}: "report" must equal the file name')
    gone=set(u.get('supersedes',[]))
    data['transactions']=[t for t in data['transactions'] if t['id'] not in gone]
    data['reports'].append({'file':name,'sha256':hashlib.sha256(f.read_bytes()).hexdigest()})
    by_id={t['id']:t for t in data['transactions']}
    for t in u.get('transactions',[]):
        if t['id'] in by_id: sys.exit(f'{name}: {t["id"]} already exists; use milestones_for_existing')
        data['transactions'].append(t); by_id[t['id']]=t
    for add in u.get('milestones_for_existing',[]):
        t=by_id.get(add['transaction_id'])
        if not t: sys.exit(f'{name}: unknown transaction_id {add["transaction_id"]}')
        t['milestones'].append(add['milestone']); t['milestones'].sort(key=lambda m:m['date'])
        t['sources'].extend(add.get('sources',[]))
    if u.get('coverage_end',data['coverage']['end'])>data['coverage']['end']:
        data['coverage']['end']=u['coverage_end']
    if u.get('dataset_version'): data['dataset_version']=u['dataset_version']
data['coverage']['verification_basis']='Selected web checks described in monthly reports (Jan-Sep 2026) and in the JSON research updates listed under reports; no new source-page verification during import.'
data['transactions'].sort(key=lambda t:(t['announcement_date'] or '9999',t['id']))
for t in data['transactions']:t['round']=round_label(t['round'])
check_categories(data['transactions'])
# Fail the build if working notes (internal IDs, tool names, schema limits) would reach readers.
where,texts=[],[]
for t in data['transactions']:
    for k in ('product','investors','buyer','round'):where.append(f"{t['id']}.{k}");texts.append(t[k])
    for n in t['notes']:where.append(f"{t['id']}.notes");texts.append(n)
    for m in t['milestones']:where.append(f"{t['id']}.{m['date']}.{m['kind']}");texts.append(m['notes'])
check(where,texts)
path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'updates':[f.name for f in updates],'transactions':len(data['transactions']),'coverage':data['coverage']['end'],'dataset_version':data['dataset_version']}))
