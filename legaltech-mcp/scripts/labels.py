"""One spelling for round labels and a fixed list of categories, applied by add_research_updates.py.

Why: the monthly reports and the JSON updates spelled rounds differently ("seed", "Seed", "Pre-Seed"),
and an update brought in categories the tools do not list ("litigation", "practice_management").
Filters and counts only work when every source uses the same values, so the build normalises rounds
and fails on any unknown category.
"""
import re

CATEGORIES = {'intellectual_property', 'immigration', 'contracts', 'litigation_and_discovery', 'courts', 'billing',
              'legal_research', 'legal_operations', 'other_legaltech', 'unclassified'}
WORDS = {'seed': 'Seed', 'pre-seed': 'Pre-seed', 'seed extension': 'Seed extension', 'strategic': 'Strategic',
         'growth': 'Growth', 'bridge': 'Bridge'}


def round_label(r):
    if not r or not r.strip():
        return None
    r = r.strip()
    low = r.lower()
    if low in WORDS:
        return WORDS[low]
    m = re.fullmatch(r'(pre-)?series ([a-z])(-\d+)?(.*)', low)
    if m:
        return ('Pre-' if m[1] else '') + 'Series ' + m[2].upper() + (m[3] or '') + m[4]
    return r[0].upper() + r[1:]


def check_categories(transactions):
    bad = sorted({(t['id'], t['category']) for t in transactions if t['category'] not in CATEGORIES})
    if bad:
        raise SystemExit('Unknown categories (use one of ' + ', '.join(sorted(CATEGORIES)) + '):\n' + '\n'.join(f'  {i}: {c}' for i, c in bad))
