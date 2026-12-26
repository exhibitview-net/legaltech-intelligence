// The browser extension (browser-extension/) calls /public/mcp from an extension page, so the browser sends a
// chrome-extension:// or moz-extension:// origin. Those origins may use the public tools; websites still may not,
// and token paths keep the plain origin list.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';

register('./worker-hooks.mjs',import.meta.url);
const worker=(await import(new URL('../worker/index.ts',import.meta.url).href)).default as {fetch:(r:Request,env:any,ctx:any)=>Promise<Response>};

const ctx={waitUntil:(_p:Promise<unknown>)=>{}};
const assets={fetch:async(_r:Request)=>new Response('Not found',{status:404})};
const env={ASSETS:assets,MCP_PAUSED:'false'};
const body=JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'search_transactions',arguments:{company:'harvey.ai',limit:1}}});
const post=(path:string,origin:string)=>worker.fetch(new Request('https://mcp.exhibitview.net'+path,{method:'POST',body,headers:{'content-type':'application/json',accept:'application/json, text/event-stream',origin}}),env,ctx);

test('Extension origins can call the public tools and get CORS headers',async()=>{
  for(const origin of ['chrome-extension://abcdefghijklmnopabcdefghijklmnop','moz-extension://0d9f6a3e-2c1b-4f7e-9a8b-1c2d3e4f5a6b']){
    const res=await post('/public/mcp',origin);
    assert.equal(res.status,200,origin);
    assert.equal(res.headers.get('access-control-allow-origin'),origin);
    const json=await res.json() as any;
    assert.ok(Array.isArray(json.result.content));
  }
});

test('Websites and malformed extension origins are still refused',async()=>{
  for(const origin of ['https://evil.example','chrome-extension://not-a-real-id','moz-extension://evil.example','chrome-extension://abcdefghijklmnopabcdefghijklmnop.evil.example']){
    assert.equal((await post('/public/mcp',origin)).status,403,origin);
  }
});
