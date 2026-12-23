"""Reproducible normalization, with explicit cross-report reconciliation rules.
Evidence remains report-derived; running this does not perform fresh web verification.
"""
from pathlib import Path
import json, re, hashlib, unicodedata
from public_notes import clean, clean_list
from dead_links import fix_sources, fix_website
ROOT=Path(__file__).resolve().parents[1]
reports=json.loads((ROOT/'data/extracted-reports.json').read_text())
months='January February March April May June July August September October November December'.split()

def slug(s):
    return re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()).strip('-')

def amount(text):
    m=re.search(r'(US\$|A\$|€|£|R\$)([\d,.]+)\s*(million|billion|M\b)?',text)
    if not m:return None
    value=float(m[2].replace(',',''))*(1000000 if m[3] in ['million','M'] else 1000000000 if m[3]=='billion' else 1)
    qualifier='lower_bound' if 'more than' in text[:m.start()+1].lower() else 'approximate' if 'approximately' in text[:m.start()+1].lower() else 'reported'
    return {'value':value,'currency':{'US$':'USD','A$':'AUD','€':'EUR','£':'GBP','R$':'BRL'}[m[1]],'qualifier':qualifier}

def category(product):
    s=product.lower()
    for pattern,name in [('patent|trademark|intellectual property','intellectual_property'),('immigration|visa','immigration'),('contract|clm','contracts'),('litigation|deposition|ediscovery|evidence','litigation_and_discovery'),('court|judg|transcription','courts'),('billing|invoice','billing'),('research|case-law|case law','legal_research'),('intake|matter|law-firm|law firm','legal_operations')]:
        if re.search(pattern,s):return name
    return 'other_legaltech'

special_names={
 'Haveli agrees to make majority investment in Sirion':'Sirion',
 'Haveli majority investment in Sirion completes':'Sirion',
 'SIM IP / Garden Intel merger':'Garden Intel',
 'NetDocuments completes acquisition of eDOCS business':'eDOCS',
 'Tyler Technologies completes For The Record acquisition':'For The Record',
 'RELX / LexisNexis announces proposed Doctrine acquisition':'Doctrine',
 'RELX / LexisNexis completes Doctrine acquisition':'Doctrine',
 'Septeo completes stp.one acquisition':'stp.one',
 'Thomson Reuters acquires Etain HighQ add-on modules':'Etain HighQ modules',
 'BriefCatch acquires WordRake technology assets':'WordRake',
 'Legora announces acquisition of Wexler':'Wexler',
 'Ex Nunc Intelligence / Silex':'Ex Nunc Intelligence',
 'Openlaw / beglaubigt.de':'Openlaw',
 'Intelligent Legal Solutions (ILS)':'Intelligent Legal Solutions',
 'HAQQ Legal AI (cumulative funding disclosure)':'HAQQ Legal AI',
 'Confido Legal (historical two-round disclosure)':'Confido Legal'
}

entries=[]
for report in reports:
    ps=report['paragraphs']; section=''
    for i,p in enumerate(ps):
        if re.match(r'^\d+\.',p['text']): section=p['text']
        if not(p.get('bold') and p.get('size')==26 and ' — ' in p['text']):continue
        end=i+1
        while end<len(ps) and not(ps[end].get('bold') and ps[end].get('size',0)>=24):end+=1
        body=ps[i+1:end]; title=p['text']; timing,name=title.split(' — ',1)
        company=special_names.get(name,re.sub(r'\s*\(.*?\)\s*$','',name.split(' acquires ')[-1]))
        fields={}
        for bp in body:
            if not bp.get('url') and ': ' in bp['text']:
                k,v=bp['text'].split(': ',1);fields[k]=v
        notes=fields.get('Verification / classification','')
        product=fields.get('Product','')
        details=fields.get('Funding',fields.get('Buyer',fields.get('Investor / buyer','')))
        kind='funding' if 'Funding' in fields else 'asset_purchase' if 'asset' in section.lower() or 'Product-business' in section else 'majority_investment' if 'majority' in name.lower() else 'merger' if 'merger' in name else 'acquisition'
        dates=re.findall(r'('+ '|'.join(months)+r')\s+(\d{1,2})',timing)
        event_date=f'2026-{months.index(dates[0][0])+1:02}-{int(dates[0][1]):02}'
        date_candidates=[f'2026-{months.index(m)+1:02}-{int(d):02}' for m,d in dates]
        verification='report_primary' if re.search(r'(official|company|buyer|investor).*(checked live|retrieved live|surfaced live|live)|live.*(company|investor|buyer).*confirm',notes,re.I) else 'report_secondary' if 'live' in notes.lower() and 'tracker-level evidence only' not in notes.lower() else 'supplied'
        review='reviewed' if verification!='supplied' else 'pending'
        if company in ['HAQQ Legal AI','FirmPilot','Jusfy']:
            verification='report_primary';review='reviewed'
        if company in ['Lawhive','Jurisphere']:
            verification='report_secondary';review='reviewed'
        if company in ['Grubel','Safahat.ai','Brocardi']:review='pending'
        if company=='Confido Legal' or company=='HAQQ Legal AI':kind='funding_disclosure'
        event_kind='completion' if 'completion' in section.lower() or 'completes' in name or name.endswith('completes') else 'extension' if 'extension' in name.lower() or (kind=='funding' and 'extension' in details.lower().split('.')[0]) else 'announcement'
        a=amount(details) if kind.startswith('funding') else None
        eligible=kind=='funding' and a is not None and a['qualifier']!='lower_bound'
        if company in ['LawX','Rasa Legal','Vikk AI','Newcode'] and (company!='Newcode' or report['month']==8):eligible=False
        if company=='Spellbook':kind='debt_financing'
        if company=='Intelligent Legal Solutions':a=None;eligible=False
        source_links=[{'label':bp['text'],'url':bp['url'],'report':report['file']} for bp in body if bp.get('url') and bp['text']!='Company website']
        website=next((bp['url'] for bp in body if bp.get('url') and bp['text']=='Company website'),None)
        buyer=details.split('. ')[0] if kind in ['acquisition','asset_purchase','majority_investment'] else 'SIM IP' if kind=='merger' else None
        if company=='Sirion':buyer='Haveli Investments'
        mid=slug(company)+'-'+event_date+'-'+slug(kind)
        milestone={'date':event_date,'kind':event_kind,'date_precision':'qualified' if len(date_candidates)>1 or 'reported' in timing or '–' in timing else 'day','date_label':timing,'alternative_dates':date_candidates[1:],'amount':a,'amount_eligible_for_subtotal':eligible,'review_status':review,'evidence_level':verification,'source_report':report['file'],'notes':notes}
        entries.append({'id':mid,'company_id':slug(company),'company_name':company,'company_aliases': ['Silex'] if company=='Ex Nunc Intelligence' else ['beglaubigt.de'] if company=='Openlaw' else ['ILS'] if company=='Intelligent Legal Solutions' else [],'website':website,'product':product,'category':category(product),'type':kind,'announcement_date':event_date,'buyer':buyer,'investors':fields.get('Investors'),'round':'Growth' if re.search(r'\bgrowth round\b',details,re.I) else (re.search(r'\bSeries [A-Z](?:-\d)?\b|(?i:pre-seed|seed|strategic)',details) or [None])[0],'milestones':[milestone],'review_status':review,'scope':'core','sources':source_links,'report_evidence':[{'report':report['file'],'section':section,'paragraph_start':i,'paragraph_end':end,'title':title,'paragraphs':body}],'notes':[]})

# Merge the specific round extensions and closing milestones; never merge by company alone.
merge_specs=[('Legora','funding','2026-03-10',['2026-04-30']),('Wordsmith AI','funding','2026-06-03',['2026-08-05']),('Doctrine','acquisition','2026-04-28',['2026-09-03']),('Sirion','majority_investment','2026-01-08',['2026-02-23']),('Fearn','funding','2026-06-10',['2026-09-23'])]
reconciliations=[]
for company,kind,base_date,additional in merge_specs:
    base=next(x for x in entries if x['company_name']==company and x['type']==kind and x['announcement_date']==base_date)
    for other_date in additional:
        other=next(x for x in entries if x['company_name']==company and x['type']==kind and x['announcement_date']==other_date)
        if company!='Fearn':base['milestones']+=other['milestones']
        else:
            base['milestones'].append({**other['milestones'][0],'kind':'later_coverage','amount':None,'amount_eligible_for_subtotal':False,'review_status':'pending','notes':'September coverage does not establish new financing. The June report contains the substantiated June 10 announcement.'})
        base['sources']+=other['sources'];base['report_evidence']+=other['report_evidence'];entries.remove(other)
        reconciliations.append({'company':company,'retained_date':base_date,'merged_date':other_date,'reason':'later coverage, no separate financing' if company=='Fearn' else 'milestone of same transaction'})

harvey=next(x for x in entries if x['company_name']=='Harvey' and x['announcement_date']=='2026-09-09')
harvey['milestones'][0]['kind']='announcement'
harvey['milestones'].append({**harvey['milestones'][0],'date':'2026-09-24','kind':'extension','date_label':'September 24 extension','alternative_dates':[],'amount':{'value':50000000,'currency':'USD','qualifier':'reported'},'notes':'US$50M extension to the September 9 US$550M round; combined total US$600M.'})

for x in entries:
    if x['company_name']=='For The Record':
        x['announcement_date']='2026-02-02'
        x['milestones'].insert(0,{**x['milestones'][0],'date':'2026-02-02','kind':'announcement','date_label':'February 2 original agreement','amount':{'value':212500000,'currency':'USD','qualifier':'approximate'},'notes':'Original February 2 announcement and April 14 completion are explicitly documented in April report.'})
        x['id']='for-the-record-2026-02-02-acquisition'
    if x['company_name']=='stp.one':
        x['announcement_date']='2025-11-03';x['id']='stp-one-2025-11-03-acquisition'
        x['notes'].append('Original agreement was announced November 3, 2025; only the completion falls within the reporting period.')
    if x['company_name']=='eDOCS':
        x['announcement_date']=None;x['notes'].append('January 12 completion is established; original agreement date is unknown.')
    if x['company_name']=='Orbital':x['milestones'][0]['notes']+=' January 23 earliest post is supplied/unverified; January 26 formal investor release checked in report.'
    if x['company_name']=='Rasa Legal':
        # The release dateline is May 18; the web page is dated May 19. Keep the ID in step with the date.
        x['milestones'][0].update(date='2026-05-18',alternative_dates=['2026-05-19']);x['announcement_date']='2026-05-18';x['id']='rasa-legal-2026-05-18-funding'
    # Primary sources found on 22 Dec 2026 for records whose only link was a running funding timeline,
    # and for the Etain modules record, which had no link at all.
    extra={'Concorda':[('Concorda - Litigation tech startup Concorda announces $3.8M seed round','https://www.concordahq.com/blog/concorda-seed-round'),
                       ('Legaltech News - Litigation tech startup Concorda announces $3.8M seed round','https://www.law.com/legaltechnews/2026/09/08/litigation-tech-startup-concorda-announces-38m-seed-round-/')],
           'Magnar':[('Gunderson Dettmer - Chile-based Magnar announces $8 million Series A','https://catalyze.gunder.com/en/news-insights/client-news/chile-based-magnar-announces-dollar8-million-series-a'),
                     ('LatamList - Magnar raises $8M Series A','https://latamlist.com/magnar-raises-8m-series-a/'),
                     ('Legaltech News - Latin American legal AI startup Magnar announces $8M Series A','https://www.law.com/legaltechnews/2026/09/08/latin-american-legal-ai-startup-magnar-announces-8m-seed-round-with-law-firm-backing-/')],
           'Etain HighQ modules':[('LegalTechTalk - Thomson Reuters buys Etain\'s HighQ add-on modules','https://www.legaltech-talk.com/thomson-reuters-buys-etains-highq-add-on-modules/')]}
    extra_note={'Concorda':'Company announcement (8 Sep 2026) and Legaltech News coverage added on 22 Dec 2026.',
                'Magnar':'Adviser announcement, Legaltech News and LatamList coverage added on 22 Dec 2026. Gunderson and Legaltech News both date the announcement 8 Sep 2026, so that date is used; the funding timeline gave 9 Sep.',
                'Etain HighQ modules':'LegalTechTalk coverage dated 1 Apr 2026 added on 22 Dec 2026; it confirms Thomson Reuters bought the modules.'}
    if x['company_name'] in extra:
        x['sources']+=[{'label':l,'url':u,'report':report_file} for l,u in extra[x['company_name']] for report_file in [x['report_evidence'][0]['report']]]
        x['notes'].append(extra_note[x['company_name']])
    if x['company_name']=='Magnar':
        # Gunderson Dettmer and Legaltech News both date the announcement 8 Sep 2026 (checked 22 Dec 2026).
        x['milestones'][0].update(date='2026-09-08',date_label='September 8',alternative_dates=['2026-09-09','2026-09-24'],notes='Gunderson Dettmer and Legaltech News date the announcement 8 Sep 2026. A live funding timeline used 9 Sep and an ISVWorld/LAVCA summary used 24 Sep.');x['announcement_date']='2026-09-08';x['id']='magnar-2026-09-08-funding'
    if x['company_name']=='Query Juriste':
        # Lexroom's own announcement is live again at a new address (opened 22 Dec 2026), so the record is reviewed.
        x['review_status']='reviewed'
        for m in x['milestones']:m.update(review_status='reviewed',evidence_level='report_primary')
        x['notes'].append("Lexroom's official announcement, dated 8 Sep 2026, was opened at its new address on 22 Dec 2026, with Tech.eu coverage the same day.")
    if x['company_name']=='Walter AI':
        x['notes'].append("Walter's own site is no longer online; BetaKit carries Walter's CEO confirming the deal.")
    if x['company_name']=='Lexbase':
        # Septeo's 3 Sep release describes the acquisition as finalized, so it closed by that date.
        x['milestones'].append({**x['milestones'][0],'kind':'completion','date_precision':'qualified','date_label':'Completed by September 3 (release describes the acquisition as finalized)','alternative_dates':[],'amount':None,'amount_eligible_for_subtotal':False,'notes':'Septeo\'s September 3 release describes the acquisition as finalized; the exact closing day is not stated.'})
    if x['company_name']=='WordRake':
        x['milestones'].append({**x['milestones'][0],'date':'2026-02-12','kind':'completion','date_label':'February 12 reported asset-purchase completion','amount':None,'amount_eligible_for_subtotal':False,'notes':'Report distinguishes February 11 announcement coverage from February 12 completed asset purchase.'})
    x['sources']=list({(s['url'],s['report']):s for s in x['sources']}.values())
    x['milestones'].sort(key=lambda m:m['date'])

# Retain individually identifiable unresolved/borderline leads. Composite lists and exclusions
# remain available as whole-report resources, rather than invented transaction records.
candidate_names=['BriefCatch','Navys','Alt Legal','AttiFin AI','Avvoka','LawConnect / Finchly','Rel Labs / Patlytics investment','PointOne','Epiq / LitLingo','Soxton AI / Cipher','ClearDraft','HelloCounsel','Bayshore','Kalipso','Midnight Labs','Inspira','Thinkstruct','Intelligent Legal Solutions','Resolutiion','Legora acquires Cadastral','Harbor acquires CE Global Partners','Summize / InnoLaw Group','CopySight','QuickLegal','Harbor acquires iTrain','Epiq acquires Tenor Legal','Vals AI','Visalaw.Ai','Litem','Chariot Claims','Ascentium / Clara','Elevate / Mestel & Co.','RWS acquires Obviously Group']
candidates={}
for report in reports:
    ps=report['paragraphs'];section=''
    for i,p in enumerate(ps):
        if re.match(r'^\d+\.',p['text']):section=p['text']
        if not(p.get('bold') and p.get('size')==24 and any(p['text'].startswith(n+' —') or p['text'].startswith(n+';') or p['text']==n for n in candidate_names)):continue
        name=next(n for n in sorted(candidate_names,key=len,reverse=True) if p['text'].startswith(n))
        end=i+1
        while end<len(ps) and not(ps[end].get('bold') and ps[end].get('size',0)>=24):end+=1
        body=ps[i+1:end];key=slug(name)
        evidence={'report':report['file'],'section':section,'paragraph_start':i,'paragraph_end':end,'title':p['text'],'paragraphs':body}
        links=[{'label':bp['text'],'url':bp['url'],'report':report['file']} for bp in body if bp.get('url')]
        if key in candidates:candidates[key]['report_evidence'].append(evidence);candidates[key]['sources']+=links;continue
        candidates[key]={'id':key+'-unresolved','company_id':key,'company_name':name,'company_aliases':[],'website':None,'product':' '.join(bp['text'] for bp in body if not bp.get('url')),'category':'unclassified','type':'unresolved','announcement_date':None,'buyer':None,'investors':None,'round':None,'milestones':[],'review_status':'pending','scope':'borderline' if 'borderline' in section.lower() else 'unresolved','sources':links,'report_evidence':[evidence],'notes':['Candidate only. No qualifying original announcement date is established. Consult report text for scope exclusions and conflicting claims.']}

# A candidate mention of ILS is evidence attached to the established March round, not a new company/deal.
if 'intelligent-legal-solutions' in candidates:
    c=candidates.pop('intelligent-legal-solutions');base=next(x for x in entries if x['company_name']=='Intelligent Legal Solutions');base['report_evidence']+=c['report_evidence'];base['sources']+=c['sources'];base['notes'].append('Supplied June US$1M reference does not establish separate financing; retained as evidence for review.')

transactions=sorted(entries+list(candidates.values()),key=lambda x:(x['announcement_date'] or '9999',x['id']))
# Reader-facing notes: rewrite working chatter from the monthly reports (report_evidence keeps the original text).
for x in transactions:
    x['sources']=fix_sources(x['sources']);x['website']=fix_website(x['website'])
    x['notes']=clean_list(x['notes']);x['product']=clean(x['product'])
    for m in x['milestones']:m['notes']=clean(m['notes'])
assert len({x['id'] for x in transactions})==len(transactions)
dataset={'schema_version':1,'dataset_version':'2026-10-10.2','coverage':{'start':'2026-01-01','end':'2026-09-30','exhaustive':False,'verification_basis':'Selected web checks described in monthly reports; no new source-page verification during import.'},'reports':[{'file':r['file'],'sha256':r['sha256']} for r in reports],'reconciliations':reconciliations,'transactions':transactions}
(ROOT/'data/transactions.json').write_text(json.dumps(dataset,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'transactions':len(transactions),'reviewed':sum(x['review_status']=='reviewed' for x in transactions),'pending':sum(x['review_status']=='pending' for x in transactions),'milestones':sum(len(x['milestones']) for x in transactions),'reconciliations':reconciliations},indent=2))
