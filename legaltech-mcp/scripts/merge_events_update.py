"""Merge a reconciled events research update (e.g. 2 Nov 2026) onto the live events dataset.

Why: build_events.py rebuilds from raw LLM lists. Later research passes arrive as a delta against the
live list (rechecked records keyed by baseline_record_id, new records, past/cancelled updates, change
log). This keeps every earlier claim, applies the newer values, and writes what changed into notes,
so nothing from the older research is silently lost. Still supplied research, not ExhibitView verification.

An update can list "dead_urls" (links that no longer load), which are removed from every event's links.
An update can also drop an existing event: an "exclusions" entry with a baseline_record_id moves that
event, with all its claims, into "excluded" with the given reason. Notes are rewritten into reader-facing
wording by public_notes.py, and the merge fails if working chatter would reach readers.

Usage: python3 scripts/merge_events_update.py <update.json> <dataset_version>
"""
import json, pathlib, re, sys, hashlib, shutil, collections, copy
from public_notes import clean, clean_list, check

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'data'
src = pathlib.Path(sys.argv[1]); version = sys.argv[2]
raw = src.read_bytes(); upd = json.loads(raw); asof = upd['research_as_of']
live = json.loads((OUT / 'events.json').read_text())
FIELDS = ['start_date', 'end_date', 'city', 'country', 'venue', 'attendance_format', 'organizer', 'official_website', 'registration_url']
ISO = re.compile(r'^\d{4}-\d{2}-\d{2}$')
URL = re.compile(r'^https?://[^\s"<>]+$')

def fmt(v):
    if not v: return None
    v = v.lower()
    return 'hybrid' if 'hybrid' in v else 'virtual' if 'virtual' in v or 'online' in v else 'in-person' if 'person' in v else None

def val(u, f):
    v = u.get(f)
    if f == 'attendance_format': return fmt(v)
    if f in ('start_date', 'end_date'): return v if isinstance(v, str) and ISO.match(v) else None
    return v.strip() if isinstance(v, str) and v.strip() else None

changes = collections.defaultdict(list)
for c in upd.get('changes_to_existing_records', []):
    if c.get('record'): changes[c['record']].append(c)
withdrawn = {r for r, cs in changes.items() if any(re.search('withdrawn|withheld', c.get('change', '')) for c in cs)}
# A record whose own notes say its dates are withheld must not keep older dates either.
withdrawn |= {u.get('baseline_record_id') or u['id'] for u in upd['upcoming_events'] if any(re.search(r'dates? (?:\w+ )?withheld', n, re.I) for n in (u.get('notes') or []))}

by_id = {e['id']: e for e in live['events']}
events, touched = [], set()
for i, u in enumerate(upd['upcoming_events']):
    base_id = u.get('baseline_record_id') or (u['id'] if u['id'] in by_id else None)
    old = by_id.get(base_id)
    e = copy.deepcopy(old) if old else {'id': u['id'], 'name': u['name'], 'aliases': [], 'edition_year': u.get('edition_year'), **{f: None for f in FIELDS},
        'categories': [], 'topics': [], 'audience': [], 'review_status': 'supplied_unverified', 'reported_statuses': [], 'source_urls': [],
        'last_verified': None, 'notes': [], 'conflicts': {}, 'input_record_count': 0, 'input_file_count': 0, 'claims': []}
    if old: touched.add(base_id)
    keep_old = (u.get('evidence_status') or '').startswith('unverified_baseline')
    for f in FIELDS:
        new = val(u, f)
        if new is None and not (f in ('start_date', 'end_date') and base_id in withdrawn): continue
        if keep_old and new is None and base_id not in withdrawn: continue
        if old and e.get(f) != new and e.get(f) is not None:
            e['notes'].append(f'Earlier research ({old["research_as_of"]}) said {f}: {e[f]}.')
        e[f] = new
    if e['start_date'] and e['end_date'] and e['start_date'] > e['end_date']: e['end_date'] = None
    for k, v in (u.get('conflicts') or {}).items():
        alts = [str(x) for x in (v.values() if isinstance(v, dict) else v if isinstance(v, list) else [v]) if x is not None]
        e['conflicts'][k] = list(dict.fromkeys(e['conflicts'].get(k, []) + alts))
    e['name'] = u['name']; e['aliases'] = list(dict.fromkeys(e['aliases'] + [u['name']] + (u.get('aliases') or [])))
    if u.get('edition_year'): e['edition_year'] = u['edition_year']
    if u.get('category'): e['categories'] = list(dict.fromkeys(e['categories'] + [u['category']]))
    e['topics'] = list(dict.fromkeys(e['topics'] + (u.get('topics') or [])))
    e['audience'] = list(dict.fromkeys(e['audience'] + (u.get('audience') or [])))
    urls = [s.get('url') if isinstance(s, dict) else s for s in (u.get('sources') or [])] + [u.get('official_website'), u.get('registration_url')]
    e['source_urls'] = list(dict.fromkeys(e['source_urls'] + [x for x in urls if isinstance(x, str) and URL.match(x)]))
    e['reported_statuses'] = list(dict.fromkeys(e.get('reported_statuses', []) + [x for x in (u.get('schedule_status'), u.get('registration_status')) if x]))
    e['notes'] += [f'Evidence level in {asof} research: {u.get("evidence_status")}.'] + (u.get('notes') or [])
    e['notes'] += [f'{asof} research: {c["change"]}' + (f' ({c.get("from")} to {c.get("to")})' if c.get('from') or c.get('to') else '') + (f'. {c["evidence"]}' if c.get('evidence') else '') for c in changes.get(base_id or u['id'], [])]
    # Once a later pass confirms dates, an older "dates withheld" note would contradict them.
    if e['start_date']:
        e['notes'] = ['An earlier research pass found no confirmed dates; a later pass confirmed them.' if re.search(r'dates? (?:\w+ )?withheld|no dates? (?:is |are )?given', n, re.I) else n for n in e['notes']]
    e['notes'] = list(dict.fromkeys(e['notes']))
    e['schedule_status'] = 'dated' if e['start_date'] else 'conflicting_dates' if any(k in e['conflicts'] for k in ('start_date', 'end_date')) else 'dates_pending'
    e['research_as_of'] = asof
    e['claims'].append({'input_file': src.name, 'input_section': 'upcoming_events', 'input_index': i, **{k: v for k, v in u.items() if k not in ('input_file', 'input_section', 'input_index')}})
    e['input_record_count'] = len(e['claims']); e['input_file_count'] = len({c['input_file'] for c in e['claims']})
    events.append(e)

past = {p.get('baseline_record_id'): p for p in upd.get('past_or_cancelled_updates', []) if p.get('baseline_record_id')}
for e in live['events']:
    if e['id'] in touched: continue
    e = copy.deepcopy(e)
    p = past.get(e['id'])
    e['notes'].append(f'{asof} research: marked {p.get("status")}. {p.get("evidence", "")}'.strip() if p else f'Not rechecked in the {asof} research.')
    events.append(e)
# Dead links the update lists ("dead_urls") leave every event's source list and link fields.
dead = set(upd.get('dead_urls', []))
for e in events:
    e['source_urls'] = [x for x in e['source_urls'] if x not in dead]
    for f in ('official_website', 'registration_url'):
        if e.get(f) in dead: e[f] = None
# Existing events the update drops (e.g. aggregator-only listings) move to "excluded" with their claims.
drop = {x['baseline_record_id']: x for x in upd.get('exclusions', []) if x.get('baseline_record_id')}
dropped = [e for e in events if e['id'] in drop]
assert len(dropped) == len(drop), f'unknown exclusion ids: {set(drop) - {e["id"] for e in dropped}}'
for e in dropped: e['notes'].append(f'Excluded in the {asof} research: {drop[e["id"]]["reason"]}')
events = [e for e in events if e['id'] not in drop]
ids = [e['id'] for e in events]
assert len(ids) == len(set(ids)), 'duplicate ids'
events.sort(key=lambda e: (e['start_date'] or '9999', e['id']))

shutil.copyfile(src, OUT / 'event-source-reports' / src.name)
inputs = live['inputs'] + [{'file': src.name, 'sha256': hashlib.sha256(raw).hexdigest(), 'metadata': {'research_as_of': asof}, 'coverage': None}]
excluded = live['excluded'] + [{'reason': x.get('reason'), 'record': x, 'input_file': src.name} for x in upd.get('exclusions', []) if not x.get('baseline_record_id')] \
    + [{'reason': drop[e['id']]['reason'], 'record': e, 'input_file': src.name} for e in dropped] \
    + [{'reason': f'{p.get("status")}: {p.get("evidence")}', 'record': p, 'input_file': src.name} for p in upd.get('past_or_cancelled_updates', []) if p.get('name') and not p.get('baseline_record_id')]
leads = live['recurring_leads'] + [{'name': r['name'], 'claims': [{**r, 'input_file': src.name}]} for r in upd.get('recurring_leads', [])]
summary = {'rechecked_or_new_in_update': len(touched) + sum(1 for e in events if e['research_as_of'] == asof and e['id'] not in by_id),
           'new_events_in_update': sum(1 for e in events if e['id'] not in by_id), 'carried_over_not_rechecked': len(live['events']) - len(touched),
           'unique_event_records': len(events), 'dated_events': sum(e['schedule_status'] == 'dated' for e in events),
           'dates_pending': sum(e['schedule_status'] == 'dates_pending' for e in events), 'conflicting_dates': sum(e['schedule_status'] == 'conflicting_dates' for e in events),
           'events_with_field_conflicts': sum(bool(e['conflicts']) for e in events), 'excluded_records': len(excluded), 'recurring_leads': len(leads),
           'by_year': dict(collections.Counter(str(e['edition_year']) for e in events))}
methodology = live['methodology'] + f' Updated {asof}: a later research pass rechecked most records against organizer pages and added new ones; each event notes its evidence level and what changed. That pass is still supplied research, not ExhibitView verification.'
# Reader-facing wording for every note the tools show (event notes, claim notes, exclusion reasons).
TEXT_KEYS = {'notes', 'note', 'evidence', 'publisher', 'reported_by', 'lead_status', 'supports', 'reason', 'change', 'organizer'}
def tidy(o, seen):
    if isinstance(o, dict):
        for k, v in o.items():
            if k in TEXT_KEYS and isinstance(v, str): o[k] = clean(v); seen.append((k, o[k]))
            elif k in TEXT_KEYS and isinstance(v, list) and all(isinstance(x, str) for x in v): o[k] = clean_list(v); seen += [(k, x) for x in o[k]]
            else: tidy(v, seen)
    elif isinstance(o, list):
        for v in o: tidy(v, seen)
seen = []
tidy(events, seen); tidy(excluded, seen); tidy(leads, seen)
for e in events:
    e['conflicts'] = {k: [clean(x) for x in v] for k, v in e['conflicts'].items()}
    seen += [('conflicts', x) for v in e['conflicts'].values() for x in v if not x.startswith('http')]
check([k for k, _ in seen], [t for _, t in seen])
dataset = {**live, 'dataset_version': version, 'coverage_start': live['coverage_start'], 'methodology': methodology, 'summary': summary,
           'inputs': inputs, 'events': events, 'excluded': excluded, 'recurring_leads': leads}
(OUT / 'events.json').write_text(json.dumps(dataset, ensure_ascii=False, indent=2) + '\n')
print(json.dumps(summary, indent=2))
