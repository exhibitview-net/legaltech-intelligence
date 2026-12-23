"""Reader-facing wording for the free-text notes the MCP tools return.

Why: research notes were first written for the people building the dataset, so some carried
working chatter (currency "enum" limits, internal record IDs, which research tool found a lead,
"consider excluding"). Readers of the public tools only need the evidence and its caveats.
clean() rewrites that chatter into plain notes; check() fails a build if any is left, so it
cannot come back with a later update. Genuine caveats (conflicting figures, scope reasons,
paywalled or unopened sources) are kept.

Used by build_dataset.py (monthly report notes), add_research_updates.py (check only; the JSON
updates are written clean by their builders) and merge_events_update.py (event notes).
"""
import os, re

CURRENCIES = 'USD, EUR, GBP, AUD or BRL'
NO_AMOUNT = f'No amount is recorded because amounts are only stored in {CURRENCIES}.'

RULES = [
    # Transactions: monthly report wording.
    (r'\bchecked during (?:the )?(\w+) consolidation', r'checked for the \1 report'),
    (r'\bin this consolidation', 'for this report'),
    (r'\bin (\w+) consolidation', r'in the \1 report'),
    # Transactions: internal record IDs of undated leads that a dated record replaced.
    (r'Resolves (?:baseline )?(?:buyer )?candidate [a-z0-9-]+-unresolved\.', 'Replaces an undated lead from the monthly reports.'),
    (r'Resolves the earlier undated lead [a-z0-9, -]+-unresolved from the monthly reports\.', 'Replaces an undated lead from the monthly reports.'),
    (r'Resolves unnamed-legal-services-venture-unresolved in the October file\.', 'Same deal as the unnamed legal services venture in the October research.'),
    # Transactions: currencies the dataset does not store.
    (r'\b([A-Z]{3}) is outside the MCP (?:currency )?enum\.', NO_AMOUNT),
    (r', outside the MCP (?:currency )?enum\.', '. ' + NO_AMOUNT),
    (r'\s*\(([A-Z]{3}) is not a stored currency\)', '. ' + NO_AMOUNT[:-1]),
    (r'\s*\(currency outside the schema, (?:so )?amount left null\)\.?', '. ' + NO_AMOUNT),
    (r'\(the schema has no minority-stake type\)', '(there is no separate minority-stake type)'),
    (r'Explicit scope exception requested for this confirmed acquisition\.',
     'Included as an exception to the usual scope because it is a confirmed acquisition by a legaltech company.'),
    (r'\s*The October ID had an underscore in its suffix\.', ''),
    (r'October-file classification', 'October classification'),
    (r'Confirmed by hand on 2026-12-11 \(source opened and checked\)\.', 'Source opened and checked on 11 Dec 2026.'),
    (r'\s*\(per DeepSeek; not on the opened page\)', ' (not stated on the opened page)'),
    (r'Source (?:page )?blocked automated access', 'Source page could not be loaded for checking'),
    # Events: evidence-level codes.
    (r'Evidence level in (\S+) research: organizer_supported_with_conflicts\.', r'\1 research: checked on the organizer site, with conflicts noted.'),
    (r'Evidence level in (\S+) research: organizer_supported\.', r'\1 research: checked on the organizer site.'),
    (r'Evidence level in (\S+) research: secondary_only\.', r'\1 research: secondary sources only.'),
    (r'Evidence level in (\S+) research: unverified_baseline_claim_not_rechecked\.', r'\1 research: carried over from earlier research, not rechecked.'),
    # Events: which research tool found or reported something.
    (r'New record from Perplexity only\.', 'From a single research source only.'),
    (r'New record, surfaced by (?:Perplexity|DeepSeek) and confirmed', 'Confirmed'),
    (r'New record, surfaced by (?:Perplexity|DeepSeek)\. ?', ''),
    (r'^New record\.\s*', ''),
    (r'\(from Perplexity, verified on ILTA page\)', '(verified on ILTA page)'),
    (r'keep or drop on review', 'borderline for scope'),
    (r'Added from (?:DeepSeek|Perplexity)\.', 'Added from secondary research.'),
    (r'Perplexity reports acc\.com shows', 'Secondary research reports acc.com shows'),
    (r'but still not opened by us', 'but the page was not opened'),
    (r'DeepSeek also reports', 'Other research also reports'),
    (r'The organizer page still returns 403 for us', 'The organizer page could not be opened'),
    (r'so dates stay withheld\. DeepSeek wrongly treated 11 Jun 2027 as outside the coverage window\.', 'so no 2027 date is given.'),
    (r'cited by DeepSeek', 'cited in secondary research'),
    (r'Perplexity, citing', 'Secondary research, citing'),
    (r'DeepSeek listed it as upcoming in error', 'earlier research listed it as upcoming in error'),
    (r' \(via (?:DeepSeek|Perplexity)\)', ''),
    (r'Perplexity research \(supplied\)', 'Supplied secondary research'),
    (r', via Perplexity\)', ')'),
    (r'Cited by (?:DeepSeek|Perplexity); not (?:re)?opened by us\.', 'Cited in secondary research; not opened.'),
    (r'(?:Perplexity|DeepSeek) reported opening (\S+) on (\S+); our own fetch returned HTTP 403, so this is unconfirmed by us\.',
     r'Secondary research reported \1 on \2; the page could not be opened, so this is unconfirmed.'),
    (r'(?:Perplexity|DeepSeek) reports opening this on (\S+); not reopened by us\.', r'Secondary research reports this page on \1; not reopened.'),
    (r'\(not opened by us\)', '(not opened)'),
    (r'Aggregator-only listing typical of low-assurance academic conference networks\. Dates withheld; consider excluding\.',
     'Listed only by academic conference aggregators, with no organizer page found. No dates given.'),
    # Events: "baseline" means the first research pass (10 Oct 2026).
    (r'\bper baseline\b', 'per earlier research'),
    (r'\bfrom baseline\b', 'from earlier research'),
    (r'\bbaseline/secondary\b', 'earlier secondary'),
    (r'\bNot in baseline\b', 'Not in earlier research'),
    (r'\bBaseline\b', 'Earlier research'),
    (r'\bbaseline\b', 'earlier research'),
    # Events: blank fields.
    (r'; venue left null\.', '; venue not recorded.'),
    (r'; left null\.', '; not recorded.'),
    (r'\bleft null\b', 'not recorded'),
    (r'so venue and registration status are null', 'so venue and registration status are not recorded'),
    (r'\bfetched (page|extract)\b', r'checked \1'),
]
RULES = [(re.compile(p), r) for p, r in RULES]

# Event change-log codes and field names, written by merge_events_update.py.
FIELD_WORDS = {'start_date': 'start date', 'end_date': 'end date', 'official_website': 'official website',
               'registration_url': 'registration link', 'attendance_format': 'format'}
CHANGE_CODE = re.compile(r'^(\d{4}-\d{2}-\d{2} research: )([a-z]+(?:_[a-zA-Z]+)+)\b')


def clean(s):
    if not isinstance(s, str):
        return s
    for p, r in RULES:
        s = p.sub(r, s)
    m = CHANGE_CODE.match(s)
    if m:
        code = m[2].replace('_withdrawn_to_null', '_withdrawn').replace('_', ' ')
        s = m[1] + code + s[m.end():]
    s = re.sub(r'\bNone to\b', 'none to', s)
    s = re.sub(r'\bto null\b', 'to none', s)
    for k, v in FIELD_WORDS.items():
        s = re.sub(r'(said|Earlier research \([^)]*\) said) ' + k + ':', r'\1 ' + v + ':', s)
    return re.sub(r'\s{2,}', ' ', s).strip()


def clean_list(notes):
    return list(dict.fromkeys(n for n in (clean(x) for x in notes) if n))


# Wording that must never reach a reader. check() is run by the build scripts.
CHATTER = re.compile(r'\bMCP\b|\benum\b|\bschema\b|underscore|scope exception requested|\bClaude\b|(?-i:\bCodex\b)|DeepSeek|Perplexity|'
                     r'by hand on|automated access|baseline|-unresolved\b|\.json\b|\.rtf\b|consider excluding|\bTODO\b|'
                     r'\bsweep\b|gap-?fill|consolidation|\bfor us\b|\bby us\b|our own fetch|\bnull\b|'
                     r'_[a-z]+_|\bLLMs? (?:agent|sweep)', re.I)


# Extra private names to block (people, suppliers), kept out of the repo: PRIVATE_TERMS="name1,name2".
PRIVATE = re.compile('|'.join(re.escape(x.strip()) for x in os.environ.get('PRIVATE_TERMS', '').split(',') if x.strip()) or r'(?!)', re.I)


def check(where, texts):
    bad = [(w, t) for w, t in zip(where, texts) if isinstance(t, str) and (CHATTER.search(t) or PRIVATE.search(t))]
    if bad:
        raise SystemExit('Internal working notes would be shown to readers:\n' + '\n'.join(f'  {w}: {t[:160]}' for w, t in bad[:20]))
