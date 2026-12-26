// Markdown for AI agents (worker/markdown.ts, scripts/build-markdown-pages.mjs): the committed .md copies match
// the HTML, every page and llms.txt point agents to the index, `Accept: text/markdown` gets markdown on docs pages
// only, and browsers still get the HTML. Runs the real Worker entry in Node with a stub static-assets binding.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {readFileSync} from 'node:fs';

register('./worker-hooks.mjs',import.meta.url);
const worker=(await import(new URL('../worker/index.ts',import.meta.url).href)).default as {fetch:(r:Request,env:any,ctx:any)=>Promise<Response>};
const pages=await import(new URL('../scripts/build-markdown-pages.mjs',import.meta.url).href) as {buildPages:()=>{file:string,markdown:string}[],PAGES:[string,string][]};

const mcp=new URL('../../MCP/',import.meta.url);
const ORIGIN='https://mcp.exhibitview.net';
const ctx={waitUntil:(_p:Promise<unknown>)=>{}};
// Stands in for env.ASSETS: serves files from ../MCP the way the static site does (/usage -> usage.html).
const seen:string[]=[];
const ASSETS={fetch:async(r:Request)=>{
  const path=new URL(r.url).pathname;seen.push(path);
  const file=path==='/'?'index.html':path.endsWith('.md')?path.slice(1):path.slice(1)+'.html';
  try{
    const body=readFileSync(new URL(file,mcp),'utf8');
    return new Response(r.method==='HEAD'?null:body,{headers:{'content-type':file.endsWith('.md')?'text/markdown':'text/html; charset=utf-8',etag:'"x"'}});
  }catch{return new Response('Not found',{status:404});}
}};
const get=(path:string,headers:Record<string,string>={},method='GET')=>worker.fetch(new Request(ORIGIN+path,{method,headers}),{ASSETS},ctx);

test('the committed markdown pages match the HTML (run npm run docs:md after editing a page)',()=>{
  for(const {file,markdown} of pages.buildPages())assert.equal(readFileSync(file,'utf8'),markdown,file);
});

test('every page, in HTML and markdown, points agents to llms.txt near the top',()=>{
  for(const [name] of pages.PAGES){
    const html=readFileSync(new URL(name+'.html',mcp),'utf8'),md=readFileSync(new URL(name+'.md',mcp),'utf8');
    const at=html.indexOf('href="https://mcp.exhibitview.net/llms.txt"');
    assert.ok(at>0&&at<html.indexOf('<main'),name+'.html directive before the main content');
    assert.ok(!/display:\s*none/.test(html.slice(html.lastIndexOf('<div',at),at)),name+'.html directive is not display:none');
    assert.match(md.split('\n')[0],/^> For AI agents: .*\(https:\/\/mcp\.exhibitview\.net\/llms\.txt\)/,name+'.md starts with the directive');
  }
});

test('llms.txt follows the llms.txt format and links every page as absolute .md URLs',()=>{
  const t=readFileSync(new URL('llms.txt',mcp),'utf8');
  assert.match(t,/^# \S/);
  assert.match(t,/^> \S/m);
  assert.match(t,/^## /m);
  const links=[...t.matchAll(/\[[^\]]+\]\((https:\/\/[^)]+)\)/g)].map(m=>m[1]);
  for(const [name] of pages.PAGES)assert.ok(links.includes(`${ORIGIN}/${name}.md`),`llms.txt links ${name}.md`);
  for(const l of links)assert.match(l,/\.md$/,'every llms.txt link is markdown: '+l);
});

test('no em or en dashes in the markdown copies or llms.txt',()=>{
  for(const [name] of pages.PAGES)for(const f of [name+'.md',name+'.html'])assert.doesNotMatch(readFileSync(new URL(f,mcp),'utf8'),/[\u2013\u2014]/,f);
  assert.doesNotMatch(readFileSync(new URL('llms.txt',mcp),'utf8'),/[\u2013\u2014]/,'llms.txt');
});

test('Accept: text/markdown on a docs page returns the markdown copy',async()=>{
  for(const [path,file] of [['/','index.md'],['/usage','usage.md'],['/terms','terms.md'],['/usage/','usage.md'],['/terms.html','terms.md'],
    ['/setup','setup.md'],['/setup.html','setup.md'],['/tools','tools.md'],['/tools.html','tools.md'],['/data','data.md'],['/data.html','data.md']]){
    const r=await get(path,{accept:'text/markdown'});
    assert.equal(r.status,200,path);
    assert.equal(r.headers.get('content-type'),'text/markdown; charset=utf-8',path);
    assert.match(r.headers.get('vary')||'',/Accept/,path);
    assert.equal(await r.text(),readFileSync(new URL(file,mcp),'utf8'),path);
  }
  // Agents that list markdown first, or rate it above HTML.
  for(const accept of ['text/markdown, text/html;q=0.9, */*;q=0.8','text/html;q=0.5, text/markdown']){
    assert.equal((await get('/usage',{accept})).headers.get('content-type'),'text/markdown; charset=utf-8',accept);
  }
  const head=await get('/usage',{accept:'text/markdown'},'HEAD');
  assert.equal(head.status,200);assert.equal(head.headers.get('content-type'),'text/markdown; charset=utf-8');
});

test('browsers and other clients still get the HTML, with Vary: Accept',async()=>{
  for(const accept of ['text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8','*/*','','text/html, text/markdown;q=0.5']){
    const r=await get('/usage',accept?{accept}:{});
    assert.equal(r.status,200,accept);
    assert.match(r.headers.get('content-type')||'',/text\/html/,accept);
    assert.match(r.headers.get('vary')||'',/Accept/,accept);
    assert.match(await r.text(),/^<!doctype html>/i,accept);
  }
});

test('markdown negotiation is limited to docs pages',async()=>{
  seen.length=0;
  const r=await get('/llms.txt',{accept:'text/markdown'});
  assert.equal(r.headers.get('vary'),null);
  assert.deepEqual(seen,['/llms.txt']);
  const h=await get('/health',{accept:'text/markdown'});
  assert.match(h.headers.get('content-type')||'',/application\/json/);
});

test('every docs page is wired up: Worker map, site build, sitemap, run_worker_first and the shared docs nav',async()=>{
  const {DOCS_PAGES}=await import(new URL('../worker/markdown.ts',import.meta.url).href) as {DOCS_PAGES:Record<string,string>};
  const build=readFileSync(new URL('../scripts/build-worker-site.mjs',import.meta.url),'utf8');
  const sitemap=readFileSync(new URL('sitemap.xml',mcp),'utf8');
  const wrangler=readFileSync(new URL('../wrangler.example.jsonc',import.meta.url),'utf8');
  for(const [name,path] of pages.PAGES){
    for(const p of path==='/'?['/','/index.html']:[path,path+'.html']){
      assert.equal(DOCS_PAGES[p],`/${name}.md`,'DOCS_PAGES '+p);
      assert.ok(wrangler.includes(`"${p}"`),'wrangler.example.jsonc run_worker_first lists '+p);
    }
    for(const f of [name+'.html',name+'.md'])assert.ok(build.includes(`'${f}'`),'build-worker-site.mjs copies '+f);
    assert.ok(sitemap.includes(`<loc>${ORIGIN}${path}</loc>`),'sitemap.xml lists '+path);
    if(name!=='index')assert.match(readFileSync(new URL(name+'.html',mcp),'utf8'),/class="docs-nav"[^>]*>.*href="\/setup".*href="\/tools".*href="\/data"/,name+'.html has the docs nav');
  }
  const home=readFileSync(new URL('index.html',mcp),'utf8');
  for(const p of ['/setup','/tools','/data'])assert.ok(home.includes(`href="${p}"`),'home page links '+p);
});

test('the new docs pages keep their code examples as fenced blocks in markdown',()=>{
  const tools=readFileSync(new URL('tools.md',mcp),'utf8'),setup=readFileSync(new URL('setup.md',mcp),'utf8');
  for(const name of ['search_transactions','resolve_company','get_transaction','get_company_history','summarize_activity','search_events','get_event'])assert.match(tools,new RegExp('^## '+name+'$','m'),'tools.md covers '+name);
  assert.match(tools,/```json\n\{\n  "dataset_version": "2026-12-22\.6",\n/);
  assert.match(setup,/```text\nclaude mcp add --transport http exhibitview https:\/\/mcp\.exhibitview\.net\/public\/mcp\n```/);
  assert.match(setup,/https:\/\/mcp\.exhibitview\.net\/mcp\/oauth/);
});
