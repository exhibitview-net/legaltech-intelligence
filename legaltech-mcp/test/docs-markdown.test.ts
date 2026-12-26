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
  for(const f of ['index.md','usage.md','terms.md','llms.txt'])assert.doesNotMatch(readFileSync(new URL(f,mcp),'utf8'),/[\u2013\u2014]/,f);
});

test('Accept: text/markdown on a docs page returns the markdown copy',async()=>{
  for(const [path,file] of [['/','index.md'],['/usage','usage.md'],['/terms','terms.md'],['/usage/','usage.md'],['/terms.html','terms.md']]){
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
