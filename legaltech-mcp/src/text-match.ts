// Shared, runtime-neutral query matching for deals and events (Node and Cloudflare Workers).
// Natural questions ("AI contract review startups acquired") are read word by word, so a record
// matches when every meaningful word appears, instead of needing the whole sentence verbatim.
// Accent- and case-insensitive everywhere: "Zurich" finds "Zürich". NFKD also folds full-width and
// half-width forms (Japanese aliases); letters that do not decompose (ß, ø, æ) are spelled out.
const FOLD:Record<string,string>={ß:'ss',ø:'o',ł:'l',æ:'ae',œ:'oe',đ:'d',ð:'d',þ:'th',ı:'i'};
export const norm=(s:string)=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[ßøłæœđðþı]/g,c=>FOLD[c])
  .replace(/\be[\s-]discovery\b/g,'ediscovery').replace(/\bm\s*&\s*a\b/g,'m&a');
// Scripts written without spaces between words (Japanese, Chinese, Korean) match as plain substrings.
const CJK=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const esc=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const B='(?<![\\p{L}\\p{N}&])',E='(?![\\p{L}\\p{N}&])';
export const tokens=(s:string)=>norm(s).split(/[^\p{L}\p{N}&]+/u).filter(Boolean);

// Words that only restate what the dataset already is, or carry no meaning on their own.
const FILLER=new Set(['the','of','and','or','in','at','for','a','an','on','to','by','with','from','about','near','around','into','is','are','was','were','be','been','did','do','does','that','this','which','what','who','whom','where','when','any','all','list','show','find','give','me','my','our','some','there','upcoming','recent','recently','latest','conference','conferences','event','events','startup','startups','company','companies','firm','firms','business','businesses','deal','deals','transaction','transactions','legaltech','lawtech','legaltechs']);
// Country and demonym aliases; the dataset stores full English names.
export const COUNTRY:Record<string,string>={us:'united states',usa:'united states',america:'united states',american:'united states','united states':'united states','united states of america':'united states',uk:'united kingdom','united kingdom':'united kingdom',gb:'united kingdom',britain:'united kingdom','great britain':'united kingdom',british:'united kingdom',england:'united kingdom',english:'united kingdom',scotland:'united kingdom',wales:'united kingdom',swiss:'switzerland',german:'germany',deutschland:'germany',french:'france',dutch:'netherlands',holland:'netherlands',australian:'australia',aus:'australia',canadian:'canada',irish:'ireland',spanish:'spain',swedish:'sweden',danish:'denmark',indian:'india',brazilian:'brazil',singaporean:'singapore',kenyan:'kenya','south african':'south africa',korea:'south korea',korean:'south korea',kiwi:'new zealand',nz:'new zealand','hong kong':'hong kong',hk:'hong kong',uae:'united arab emirates',emirates:'united arab emirates',omani:'oman'};
const CITY:Record<string,string>={'new york':'new york',nyc:'new york',ny:'new york','new york city':'new york',sf:'san francisco',la:'los angeles',dc:'washington','washington dc':'washington'};
// Rewrite dotted abbreviations before tokenising, since "u.s." would otherwise split into "u" and "s".
const preclean=(q:string)=>norm(q).replace(/\bu\.s\.a\b\.?/g,'usa').replace(/\bu\.s\b\.?/g,'us').replace(/\bu\.k\b\.?/g,'uk')
  .replace(/\blegal[\s-]tech(nology)?\b/g,'legaltech').replace(/\blaw[\s-]tech\b/g,'lawtech');
const key=(s:string)=>preclean(s).replace(/[.\s]+/g,' ').trim();
// Alias lookups fall back to the plain input, so unknown places still match as typed.
export const canonicalCountry=(s:string)=>COUNTRY[key(s)]??norm(s).trim();
export const canonicalCity=(s:string)=>CITY[key(s)]??norm(s).trim();

// Deal-only vocabulary: these words name a transaction type or category, so they filter that field.
const MNA=['acquisition','merger','asset_purchase'],FUNDING=['funding','funding_disclosure','debt_financing','majority_investment'];
const TYPE_WORDS:Record<string,string[]>={};
for(const w of ['acquired','acquire','acquires','acquiring','acquisition','acquisitions','acquirer','bought','buy','buys','buyout','purchase','purchased','m&a','merger','mergers','merged','merge','takeover','takeovers','exit','exits'])TYPE_WORDS[w]=MNA;
for(const w of ['raised','raise','raises','raising','funding','funded','fundraise','fundraising','round','rounds','investment','investments','invested','financing','financed','backed'])TYPE_WORDS[w]=FUNDING;
TYPE_WORDS.debt=['debt_financing'];
const CATEGORY_WORDS:Record<string,string[]>={contract:['contracts'],contracts:['contracts'],clm:['contracts'],ip:['intellectual_property'],patent:['intellectual_property'],patents:['intellectual_property'],trademark:['intellectual_property'],trademarks:['intellectual_property'],'intellectual property':['intellectual_property'],ediscovery:['litigation_and_discovery','litigation'],discovery:['litigation_and_discovery','litigation'],litigation:['litigation_and_discovery','litigation'],immigration:['immigration'],billing:['billing'],court:['courts'],courts:['courts'],'legal research':['legal_research'],'legal operations':['legal_operations'],'legal ops':['legal_operations'],'practice management':['practice_management']};
// Text synonyms used for events, where topics are free text.
const SYNONYM:Record<string,string[]>={ip:['intellectual property','ip'],ediscovery:['ediscovery','discovery'],'m&a':['m&a','mergers','acquisitions']};

export type Terms={words:{alts:string[],plain:boolean}[],types:string[],categories:string[]};
export function parseQuery(query:string,deals=false):Terms{
  const t=tokens(preclean(query)),out:Terms={words:[],types:[],categories:[]};
  for(let i=0;i<t.length;i++){
    // Two-word phrases first ("new york", "legal research", "south africa").
    const pair=i+1<t.length?t[i]+' '+t[i+1]:'';
    if(deals&&pair&&CATEGORY_WORDS[pair]){out.categories.push(...CATEGORY_WORDS[pair]);i++;continue;}
    if(pair&&(COUNTRY[pair]||CITY[pair])){out.words.push({alts:[COUNTRY[pair]??CITY[pair],pair],plain:false});i++;continue;}
    // "Series B" stays one term, since a lone "b" would be dropped as noise.
    if(t[i]==='series'&&i+1<t.length&&/^[a-z]\d*$/.test(t[i+1])){out.words.push({alts:[pair],plain:false});i++;continue;}
    const w=t[i];
    if(FILLER.has(w)||w.length<2&&!/\d/.test(w))continue;
    if(deals&&TYPE_WORDS[w]){out.types.push(...TYPE_WORDS[w]);continue;}
    if(deals&&CATEGORY_WORDS[w]){out.categories.push(...CATEGORY_WORDS[w]);continue;}
    if(COUNTRY[w]||CITY[w])out.words.push({alts:[COUNTRY[w]??CITY[w],w],plain:false});
    else if(SYNONYM[w])out.words.push({alts:SYNONYM[w],plain:false});
    else out.words.push({alts:[w],plain:true});
  }
  out.types=[...new Set(out.types)];out.categories=[...new Set(out.categories)];
  return out;
}
// Short words must match whole ("ai" never matches "Aida"); longer ones may carry a suffix ("lawyer" finds "lawyers").
export function hasWord(hay:string,w:string){
  if(CJK.test(w))return hay.includes(w);
  if(w.includes(' '))return new RegExp(B+esc(w)+E,'u').test(hay);
  const stem=w.length>4&&w.endsWith('s')&&!w.endsWith('ss')?w.slice(0,-1):w;
  return new RegExp(w.length<4?B+esc(w)+'s?'+E:B+esc(stem),'u').test(hay);
}
// Whole-query pass: the phrase must start at a word, so "ai" no longer matches inside "Aida" or "paid".
export function hasPhrase(hay:string,query:string){
  const q=norm(query).trim();
  if(CJK.test(q))return hay.includes(q);
  return !!q&&new RegExp(B+esc(q)+(q.length<4?E:''),'u').test(hay);
}
function lev(a:string,b:string){
  let prev=Array.from({length:b.length+1},(_,j)=>j);
  for(let i=1;i<=a.length;i++){const cur=[i];for(let j=1;j<=b.length;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=cur;}
  return prev[b.length];
}
// Typo tolerance: one edit for words of 5+ letters, two for 9+. Shorter words stay exact.
export function closeWord(hayTokens:string[],w:string){
  if(w.length<5)return false;const k=w.length>=9?2:1;
  return hayTokens.some(t=>Math.abs(t.length-w.length)<=k&&lev(t,w)<=k);
}
export function matchWords(hay:string,terms:Terms,fuzzy=false){
  const toks=fuzzy?tokens(hay):[];
  return terms.words.every(g=>g.alts.some(a=>hasWord(hay,a))||fuzzy&&g.plain&&closeWord(toks,g.alts[0]));
}
// "harvey.ai" or "https://www.legora.com/" -> host "legora.com" and name "legora". Null when not a domain.
// Legal-form endings ("Legly AB", "Harvey Inc.", "Zeno B.V.") don't name a different company.
const LEGAL=new Set(['ab','inc','incorporated','ltd','limited','llc','llp','plc','gmbh','ag','sa','sas','sarl','srl','spa','bv','nv','oy','as','asa','aps','pty','corp','corporation','co','kk','sl','kft','sp','zoo','pte']);
export function stripLegal(n:string){
  const toks=n.replace(/[.,]/g,' ').split(/\s+/).filter(Boolean);
  while(toks.length>1&&LEGAL.has(toks[toks.length-1]))toks.pop();
  return toks.join(' ');
}
export function domainParts(input:string){
  const m=input.trim().toLowerCase().match(/^(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:[/?#].*)?$/);
  if(!m)return null;
  const host=m[1],labels=host.split('.');
  // Drop the TLD and a second-level suffix such as .co.uk or .com.au.
  let n=labels.length-1;if(n>1&&['co','com','org','net','ac','gov'].includes(labels[n-1]))n--;
  return {host,name:labels.slice(0,n).join(' ')};
}
export const hostOf=(url:string|null|undefined)=>url?domainParts(url)?.host??null:null;

// Category filters: case-insensitive, with friendly aliases. Null means the input names no known category.
const CATEGORY_FILTER:Record<string,string[]>={...CATEGORY_WORDS,research:['legal_research'],ops:['legal_operations'],operations:['legal_operations'],'legal operation':['legal_operations'],practice:['practice_management'],other:['other_legaltech'],'litigation and discovery':['litigation_and_discovery','litigation']};
export function dealCategories(input:string,known:string[]){
  const k=norm(input).trim().replace(/[\s/-]+/g,' '),snake=k.replace(/ /g,'_');
  if(known.includes(snake))return snake==='litigation_and_discovery'?[snake,'litigation']:[snake];
  return CATEGORY_FILTER[k]??null;
}
// Event categories are free text ("Dedicated Legaltech / Legal AI", "litigation_ediscovery"), so match words.
const EVENT_CATEGORY:Record<string,string[]>={ediscovery:['ediscovery'],discovery:['ediscovery'],litigation:['litigation','ediscovery'],'legal ops':['legal operations'],ops:['legal operations'],ip:['ip','intellectual property'],'in house':['in house'],ai:['legal ai','ai']};
const catText=(s:string)=>norm(s).replace(/[_/-]+/g,' ').replace(/\s+/g,' ').trim();
export function eventCategoryMatcher(input:string){
  const k=catText(input),alts=EVENT_CATEGORY[k]??[k];
  return (category:string)=>{const c=catText(category);return alts.some(a=>hasWord(c,a));};
}
// Rounds: case-insensitive and spelling-tolerant of hyphens ("series b" = "Series B", "pre seed" = "Pre-seed").
// "seed" does not match "Pre-seed", but "Series A" includes "Series A-1".
const roundText=(s:string)=>norm(s).replace(/[_-]+/g,' ').replace(/\s+/g,' ').trim();
export const roundMatches=(round:string|null,input:string)=>!!round&&new RegExp('^'+esc(roundText(input))+E,'u').test(roundText(round));
