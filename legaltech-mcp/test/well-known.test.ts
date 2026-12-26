// Ownership checks served by the Worker: OpenAI's /.well-known/openai-apps-challenge, Muse's
// /.well-known/muse-challenge/<token> and Bluesky's /.well-known/atproto-did (domain handle).
// Each answers only with the configured secret and is a 404 otherwise.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';

register('./worker-hooks.mjs',import.meta.url);
const worker=(await import(new URL('../worker/index.ts',import.meta.url).href)).default as {fetch:(r:Request,env:any,ctx:any)=>Promise<Response>};

const ORIGIN='https://mcp.exhibitview.net';
const TOKEN='20ba9ff978f128aafaf42f89e80dea7443a4fdab46ee01e1b9e03b1bbaf3251c';
const assets={fetch:async(_r:Request)=>new Response('Not found',{status:404,headers:{'content-type':'text/plain'}})};
const call=(env:Record<string,unknown>,path:string,method='GET')=>worker.fetch(new Request(ORIGIN+path,{method}),{ASSETS:assets,MCP_PAUSED:'false',...env},{waitUntil:()=>{}});

test('Muse challenge: the listed token returns exactly muse-challenge=<token> as plain text',async()=>{
  for(const secret of [TOKEN,`muse-challenge=${TOKEN}`,` ${TOKEN}\n`]){
    const res=await call({MUSE_CHALLENGE:secret},`/.well-known/muse-challenge/${TOKEN}`);
    assert.equal(res.status,200);
    assert.equal(await res.text(),`muse-challenge=${TOKEN}`);
    assert.match(res.headers.get('content-type')??'',/^text\/plain/);
    assert.equal(res.headers.get('cache-control'),'no-store');
    assert.equal(res.headers.get('location'),null);
  }
});
test('Muse challenge: several tokens can be listed for a renewal overlap',async()=>{
  const env={MUSE_CHALLENGE:`oldtoken12345, muse-challenge=${TOKEN}`};
  assert.equal(await (await call(env,'/.well-known/muse-challenge/oldtoken12345')).text(),'muse-challenge=oldtoken12345');
  assert.equal(await (await call(env,`/.well-known/muse-challenge/${TOKEN}`)).text(),`muse-challenge=${TOKEN}`);
});
test('Muse challenge: HEAD answers 200 with no body',async()=>{
  const res=await call({MUSE_CHALLENGE:TOKEN},`/.well-known/muse-challenge/${TOKEN}`,'HEAD');
  assert.equal(res.status,200);assert.equal(await res.text(),'');
});
test('Muse challenge: unset secret, other tokens, other methods and the bare prefix are 404',async()=>{
  assert.equal((await call({},`/.well-known/muse-challenge/${TOKEN}`)).status,404);
  const env={MUSE_CHALLENGE:TOKEN};
  for(const path of ['/.well-known/muse-challenge/someoneelsestoken','/.well-known/muse-challenge/','/.well-known/muse-challenge',`/.well-known/muse-challenge/${TOKEN}x`,`/.well-known/muse-challenge/${TOKEN}/extra`])
    assert.equal((await call(env,path)).status,404,path);
  assert.equal((await call(env,`/.well-known/muse-challenge/${TOKEN}`,'POST')).status,404);
  // The response never echoes a token that is not configured.
  const other=await call(env,'/.well-known/muse-challenge/someoneelsestoken');
  assert.doesNotMatch(await other.text(),/someoneelsestoken/);
});
test('OpenAI challenge is unchanged: the secret as plain text, 404 when unset',async()=>{
  const res=await call({OPENAI_APPS_CHALLENGE:' abc123 \n'},'/.well-known/openai-apps-challenge');
  assert.equal(res.status,200);assert.equal(await res.text(),'abc123');
  assert.equal((await call({},'/.well-known/openai-apps-challenge')).status,404);
});
test('Bluesky handle: /.well-known/atproto-did returns the DID from BLUESKY_DID as plain text',async()=>{
  const did='did:plc:z72i7hdynmk6r22z27h6tvur';
  for(const secret of [did,` ${did}\n`]){
    const res=await call({BLUESKY_DID:secret},'/.well-known/atproto-did');
    assert.equal(res.status,200);
    assert.equal(await res.text(),did);
    assert.match(res.headers.get('content-type')??'',/^text\/plain/);
    assert.equal(res.headers.get('location'),null);
  }
  assert.equal(await (await call({BLUESKY_DID:'did:web:mcp.exhibitview.net'},'/.well-known/atproto-did')).text(),'did:web:mcp.exhibitview.net');
  const head=await call({BLUESKY_DID:did},'/.well-known/atproto-did','HEAD');
  assert.equal(head.status,200);assert.equal(await head.text(),'');
});
test('Bluesky handle: unset, not a DID, or another method is a 404',async()=>{
  assert.equal((await call({},'/.well-known/atproto-did')).status,404);
  for(const secret of ['','   ','not-a-did','did:plc:has space','<script>'])
    assert.equal((await call({BLUESKY_DID:secret},'/.well-known/atproto-did')).status,404,secret);
  assert.equal((await call({BLUESKY_DID:'did:plc:z72i7hdynmk6r22z27h6tvur'},'/.well-known/atproto-did','POST')).status,404);
});
