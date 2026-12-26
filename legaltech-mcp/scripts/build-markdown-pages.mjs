// Builds the markdown copy of each docs page (../MCP/index.md, usage.md, terms.md, setup.md, tools.md, data.md, app.md) from its HTML.
// Why: AI agents read markdown far better than HTML. The Worker serves these files at /<page>.md and, for
// requests sent with `Accept: text/markdown`, at the page URL itself (worker/markdown.ts). Generating them from the
// HTML keeps both versions saying the same thing. Run after editing a page:
//   node scripts/build-markdown-pages.mjs          write the .md files
//   node scripts/build-markdown-pages.mjs --check  fail if a .md file is out of date (also run by npm test)
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const SITE='https://mcp.exhibitview.net';
// Page file, its public URL. Add a page here and to DOCS_PAGES in worker/markdown.ts.
export const PAGES=[['index','/'],['usage','/usage'],['terms','/terms'],['setup','/setup'],['tools','/tools'],['data','/data'],['app','/app']];
export const DIRECTIVE=`> For AI agents: the documentation index is at [${SITE}/llms.txt](${SITE}/llms.txt). A markdown version of every page is available by adding .md to its URL (the home page is ${SITE}/index.md).`;

const VOID=new Set(['area','base','br','col','embed','hr','img','input','link','meta','source','track','wbr']);
// Page chrome and interactive parts with no reading value in markdown.
const SKIP=new Set(['head','title','meta','link','style','script','noscript','header','nav','form','button','img','input','label','iframe','svg','select','textarea','template']);
// preview: sample answers filled in by script, so the HTML holds only an empty frame.
const SKIP_CLASS=['agent-directive','sr-only','toast','hp','cf-turnstile','preview'];
const BLOCK=new Set(['p','div','section','article','main','aside','footer','ul','ol','li','h1','h2','h3','h4','h5','h6','details','summary','blockquote','pre','table','body','html']);

const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',middot:'·'};
const decode=s=>s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(m,e)=>e[0]==='#'?String.fromCodePoint(e[1]==='x'||e[1]==='X'?parseInt(e.slice(2),16):parseInt(e.slice(1),10)):entities[e.toLowerCase()]??m);

// Small HTML tree builder: enough for these hand-written pages (no implied end tags beyond void elements).
function parse(html){
  const root={tag:'#root',attrs:{},children:[]},stack=[root];
  const re=/<!--[\s\S]*?-->|<!doctype[^>]*>|<(script|style)\b([^>]*)>[\s\S]*?<\/\1\s*>|<\/([a-z0-9]+)\s*>|<([a-z0-9]+)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>|([^<]+)/gi;
  let m;
  while((m=re.exec(html))){
    const top=stack[stack.length-1];
    if(m[1])continue; // script/style: dropped whole
    if(m[3]){const tag=m[3].toLowerCase();const i=stack.map(n=>n.tag).lastIndexOf(tag);if(i>0)stack.length=i;continue;}
    if(m[4]){
      const tag=m[4].toLowerCase(),attrs={};
      for(const a of (m[5]||'').matchAll(/([^\s=>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))attrs[a[1].toLowerCase()]=decode(a[2]??a[3]??a[4]??'');
      const node={tag,attrs,children:[]};top.children.push(node);
      if(!VOID.has(tag)&&!m[0].endsWith('/>'))stack.push(node);
      continue;
    }
    if(m[6])top.children.push({tag:'#text',text:decode(m[6])});
  }
  return root;
}

const cls=n=>(n.attrs?.class||'').split(/\s+/);
const skipped=n=>SKIP.has(n.tag)||n.attrs?.['aria-hidden']==='true'||cls(n).some(c=>SKIP_CLASS.includes(c));
const isBlock=n=>n.tag!=='#text'&&BLOCK.has(n.tag);

function inline(nodes,base){
  let out='',prevElement=false;
  for(const n of nodes){
    if(n.tag==='#text'){out+=n.text.replace(/\s+/g,' ');prevElement=false;continue;}
    // Side-by-side elements with no text between them (two buttons-styled links) still need a space.
    if(prevElement&&out&&!/\s$/.test(out))out+=' ';
    prevElement=true;
    if(n.tag==='br'){out+=' ';continue;}
    if(skipped(n))continue;
    const inner=inline(n.children,base);
    if(n.tag==='a'){
      const text=inner.trim(),href=n.attrs.href||'';
      if(!text)continue;
      out+=href?`[${text}](${/^[a-z][a-z0-9+.-]*:/i.test(href)?href:new URL(href,base).href})`:text;
    }
    else if(n.tag==='b'||n.tag==='strong')out+=inner.trim()?`**${inner.trim()}**`:'';
    else if(n.tag==='i'||n.tag==='em')out+=inner.trim()?`*${inner.trim()}*`:'';
    else if(n.tag==='code')out+=inner.trim()?'`'+inner.trim()+'`':'';
    else out+=inner;
  }
  return out;
}

const clean=s=>s.replace(/\s+/g,' ').trim();
// Text of a node with its whitespace untouched, for <pre> blocks.
const rawText=n=>n.tag==='#text'?n.text:n.children.map(rawText).join('');

function blocks(nodes,base,out){
  let run=[];
  const flush=()=>{const t=clean(inline(run,base));if(t)out.push(t);run=[];};
  for(const n of nodes){
    if(n.tag!=='#text'&&skipped(n)&&!(n.tag==='button'&&n.attrs['data-question']))continue;
    if(!isBlock(n)&&n.tag!=='button'){run.push(n);continue;}
    flush();
    if(n.tag==='button'){out.push('- '+clean(n.attrs['data-question']));continue;}
    const h=/^h([1-6])$/.exec(n.tag);
    if(h){const t=clean(inline(n.children,base));if(t)out.push('#'.repeat(+h[1])+' '+t);continue;}
    // A preformatted example (a command, JSON arguments or output): a fenced code block with its line breaks kept.
    // The language comes from a class="language-json" on the <code> inside, as on most docs sites.
    if(n.tag==='pre'){
      const code=n.children.find(c=>c.tag==='code');
      const lang=code?(cls(code).find(c=>c.startsWith('language-'))||'').slice(9):'';
      const t=rawText(n).replace(/^\n+|\s+$/g,'');
      if(t)out.push('```'+(lang||'text')+'\n'+t+'\n```');
      continue;
    }
    if(n.tag==='summary'){const t=clean(inline(n.children,base));if(t)out.push('### '+t);continue;}
    if(n.tag==='ul'||n.tag==='ol'){
      const items=n.children.filter(c=>c.tag==='li'&&!skipped(c));
      const lines=items.map((li,i)=>{const t=clean(inline(li.children,base));return t?(n.tag==='ol'?`${i+1}. `:'- ')+t:'';}).filter(Boolean);
      if(lines.length)out.push(lines.join('\n'));
      continue;
    }
    // A command or URL shown in a copy box: a code block, so agents copy it exactly.
    if(cls(n).includes('copy-bar')){
      const code=n.children.find(c=>c.tag==='code');
      const t=code&&clean(inline(code.children,base));
      if(t)out.push('```text\n'+t+'\n```');
      continue;
    }
    if(cls(n).includes('question-grid')){
      const qs=n.children.filter(c=>c.tag==='button'&&c.attrs['data-question']).map(c=>'- '+clean(c.attrs['data-question']));
      if(qs.length)out.push(qs.join('\n'));
      continue;
    }
    // A row of three or more links (a "find us on" strip): a label, then a list.
    const kids=n.children.filter(c=>c.tag!=='#text'||c.text.trim());
    const links=kids.filter(c=>c.tag==='a'&&!skipped(c)&&clean(inline(c.children,base)));
    const first=kids.findIndex(c=>c.tag==='a');
    if(links.length>=3&&kids.slice(0,first).every(c=>c.tag==='span'||c.tag==='#text')&&kids.slice(first).every(c=>c.tag==='a'||isBlock(c))){
      const label=clean(inline(kids.filter(c=>c.tag!=='a'&&!isBlock(c)),base));
      out.push((label?label.replace(/:?$/,':')+'\n\n':'')+links.map(a=>'- '+clean(inline([a],base))).join('\n'));
      blocks(kids.filter(isBlock),base,out);
      continue;
    }
    if(cls(n).includes('cite')){const t=clean(inline(n.children,base));if(t)out.push('> '+t);continue;}
    blocks(n.children,base,out);
  }
  flush();
  return out;
}

export function htmlToMarkdown(html,pageUrl){
  const body=blocks(parse(html).children,pageUrl,[]);
  return [DIRECTIVE,...body].join('\n\n')+'\n';
}

const mcpDir=resolve(import.meta.dirname,'../../MCP');
export function buildPages(){
  return PAGES.map(([name,path])=>{
    const html=readFileSync(resolve(mcpDir,name+'.html'),'utf8');
    return {file:resolve(mcpDir,name+'.md'),markdown:htmlToMarkdown(html,SITE+path)};
  });
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const check=process.argv.includes('--check');
  const stale=[];
  for(const {file,markdown} of buildPages()){
    let current='';try{current=readFileSync(file,'utf8');}catch{}
    if(current===markdown)continue;
    if(check)stale.push(file);else{writeFileSync(file,markdown);console.log('Wrote',file);}
  }
  if(stale.length){console.error('Out of date, run node scripts/build-markdown-pages.mjs:\n'+stale.join('\n'));process.exit(1);}
  if(check)console.log('Markdown pages are up to date');
}
