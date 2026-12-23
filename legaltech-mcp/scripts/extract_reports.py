"""Extract paragraphs and hyperlink fields from our generated RTFs without executing their contents."""
from pathlib import Path
import re, json, hashlib, shutil

ROOT = Path(__file__).resolve().parents[1]
REPORTS = ROOT.parent / 'Acquired and raised'
MONTHS = 'January February March April May June July August September'.split()

def decode(s):
    # Protect escaped literal braces/backslashes before removing formatting groups.
    for a,b in [(r'\\', '\x00'), (r'\{','\x01'), (r'\}','\x02')]: s=s.replace(a,b)
    s=re.sub(r'\\u(-?\d+)\?',lambda m:chr(int(m[1])%65536),s)
    s=re.sub(r"\\'([a-fA-F0-9]{2})",lambda m:bytes.fromhex(m[1]).decode('cp1252'),s)
    s=re.sub(r'\\[a-zA-Z]+-?\d* ?', '', s)
    s=s.replace('{','').replace('}','')
    return s.replace('\x00','\\').replace('\x01','{').replace('\x02','}').strip()

all_reports=[]
for month in MONTHS:
    path=REPORTS/f'{month}.rtf'
    raw=path.read_text('ascii')
    paragraphs=[]
    for fragment in re.findall(r'\\pard.*?\\par\n',raw,re.S):
        link=re.search(r'HYPERLINK "(.*?)".*?\\fldrslt(.*)',fragment,re.S)
        if link:
            paragraphs.append({'text':decode(link[2]),'url':decode(link[1])})
        else:
            paragraphs.append({'text':decode(fragment),'bold':r'\b ' in fragment,'size':int(re.search(r'\\fs(\d+)',fragment)[1])})
    all_reports.append({'file':path.name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'month':MONTHS.index(month)+1,'paragraphs':paragraphs})
    shutil.copyfile(path,ROOT/'data/source-reports'/path.name)
(ROOT/'data/extracted-reports.json').write_text(json.dumps(all_reports,ensure_ascii=False,indent=2)+'\n')
for report in all_reports:
    print('\n'+report['file'])
    for p in report['paragraphs']:
        if p.get('bold') and p.get('size',0)>=24: print(p['text'])
