// The Legaltech deals app (MCP/app.html, installable as a PWA) calls /public/mcp from https://mcp.exhibitview.net.
// That origin may call the public tools, also when the Worker is reached on another host name, and the app's
// manifest, service worker and offline page stay wired into the site build.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {readFileSync} from 'node:fs';

register('./worker-hooks.mjs',import.meta.url);
const worker=(await import(new URL('../worker/index.ts',import.meta.url).href)).default as {fetch:(r:Request,env:any,ctx:any)=>Promise<Response>};

const ctx={waitUntil:(_p:Promise<unknown>)=>{}};
const env={ASSETS:{fetch:async(_r:Request)=>new Response('Not found',{status:404})},MCP_PAUSED:'false'};
const body=JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'search_transactions',arguments:{query:'contract review',limit:1}}});
const post=(host:string,origin:string)=>worker.fetch(new Request(host+'/public/mcp',{method:'POST',body,headers:{'content-type':'application/json',accept:'application/json, text/event-stream',origin}}),env,ctx);
const mcp=new URL('../../MCP/',import.meta.url);

test('the app origin can call the public tools on the custom host and on workers.dev',async()=>{
  for(const host of ['https://mcp.exhibitview.net','https://exhibitview-mcp.example.workers.dev']){
    const res=await post(host,'https://mcp.exhibitview.net');
    assert.equal(res.status,200,host);
    assert.equal(res.headers.get('access-control-allow-origin'),'https://mcp.exhibitview.net',host);
    const json=await res.json() as any;
    assert.ok(Array.isArray(json.result.structuredContent.transactions),host);
  }
});

test('preflight from the app origin is answered',async()=>{
  const res=await worker.fetch(new Request('https://mcp.exhibitview.net/public/mcp',{method:'OPTIONS',headers:{origin:'https://mcp.exhibitview.net','access-control-request-method':'POST','access-control-request-headers':'content-type'}}),env,ctx);
  assert.equal(res.status,204);
  assert.equal(res.headers.get('access-control-allow-origin'),'https://mcp.exhibitview.net');
});

test('lookalike origins are still refused',async()=>{
  for(const origin of ['http://mcp.exhibitview.net','https://mcp.exhibitview.net.evil.example','https://evil-mcp.exhibitview.net'])assert.equal((await post('https://mcp.exhibitview.net',origin)).status,403,origin);
});

test('the PWA files are valid and wired into the site build',()=>{
  const manifest=JSON.parse(readFileSync(new URL('manifest.webmanifest',mcp),'utf8'));
  assert.equal(manifest.name,'ExhibitView Legaltech Intelligence');
  assert.equal(manifest.short_name,'Legaltech deals');
  assert.equal(manifest.start_url,'/app');assert.equal(manifest.scope,'/');assert.equal(manifest.display,'standalone');
  const icons=manifest.icons as {src:string,sizes:string,purpose:string}[];
  for(const [size,purpose] of [['192x192','any'],['512x512','any'],['512x512','maskable']])assert.ok(icons.some(i=>i.sizes===size&&i.purpose===purpose),size+' '+purpose);
  // PWABuilder: maskable icons must be separate entries, never "any maskable".
  assert.ok(icons.every(i=>i.purpose==='any'||i.purpose==='maskable'));
  for(const i of [...icons,...(manifest.screenshots||[])])readFileSync(new URL(i.src.slice(1),mcp));
  const build=readFileSync(new URL('../scripts/build-worker-site.mjs',import.meta.url),'utf8');
  for(const f of ['app.html','manifest.webmanifest','sw.js','offline.html'])assert.ok(build.includes(`'${f}'`),'build-worker-site.mjs copies '+f);
  const sw=readFileSync(new URL('sw.js',mcp),'utf8');
  assert.match(sw,/public\\\/mcp\|mcp\|/,'the service worker skips MCP paths');
  const app=readFileSync(new URL('app.html',mcp),'utf8'),home=readFileSync(new URL('index.html',mcp),'utf8');
  for(const page of [app,home])assert.ok(page.includes('<link rel="manifest" href="/manifest.webmanifest">'));
});
