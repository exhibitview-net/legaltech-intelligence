// Optional OAuth sign-in (worker/oauth.ts): discovery metadata, dynamic client registration, the one-click consent
// page, authorization code with PKCE, token use on /mcp/oauth, refresh, revocation, 401 challenges, and proof that
// /public/mcp and /mcp behave exactly as before. Runs the real Worker entry in Node with an in-memory KV.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {createHash,randomBytes} from 'node:crypto';

register('./worker-hooks.mjs',import.meta.url);
const workerPath=new URL('../worker/index.ts',import.meta.url).href;
const worker=(await import(workerPath)).default as {fetch:(r:Request,env:any,ctx:any)=>Promise<Response>};
const {MUSE_CALLBACKS,PERPLEXITY_CALLBACKS}=await import(new URL('../worker/oauth.ts',import.meta.url).href) as {MUSE_CALLBACKS:string[],PERPLEXITY_CALLBACKS:string[]};
const {buildClientRecord}=await import(new URL('../scripts/oauth-client.mjs',import.meta.url).href) as {buildClientRecord:(o:{name:string,redirectUris:string[]})=>Promise<{clientId:string,clientSecret:string,key:string,value:string}>};

const ORIGIN='https://mcp.exhibitview.net';
const CALLBACK='https://www.perplexity.ai/rest/connections/oauth_callback';
const ctx={waitUntil:(_p:Promise<unknown>)=>{}};

class MemoryKV{
  data=new Map<string,{value:string,metadata?:unknown,expires?:number}>();
  async get(key:string,opts?:any){
    const e=this.data.get(key);if(!e)return null;
    if(e.expires&&e.expires<Date.now()){this.data.delete(key);return null;}
    const type=typeof opts==='string'?opts:opts?.type;
    return type==='json'?JSON.parse(e.value):e.value;
  }
  async put(key:string,value:string,opts?:{expirationTtl?:number,expiration?:number,metadata?:unknown}){
    const expires=opts?.expirationTtl?Date.now()+opts.expirationTtl*1000:opts?.expiration?opts.expiration*1000:undefined;
    this.data.set(key,{value:String(value),metadata:opts?.metadata,expires});
  }
  async delete(key:string){this.data.delete(key);}
  async list(opts:{prefix?:string,limit?:number,cursor?:string}={}){
    const keys=[...this.data.entries()].filter(([k])=>k.startsWith(opts.prefix??'')).sort(([a],[b])=>a<b?-1:1).map(([name,e])=>({name,metadata:e.metadata}));
    return {keys,list_complete:true,cacheStatus:null};
  }
}
const assets={fetch:async(_r:Request)=>new Response('Not found',{status:404,headers:{'content-type':'text/plain'}})};
const makeEnv=(extra:Record<string,unknown>={})=>({ASSETS:assets,SIGNUPS:new MemoryKV(),OAUTH_KV:new MemoryKV(),MCP_PAUSED:'false',...extra});
const call=(env:any,path:string,init:RequestInit={})=>worker.fetch(new Request(ORIGIN+path,init),env,ctx);
const rpc=(method:string,id=1,params:Record<string,unknown>={})=>JSON.stringify({jsonrpc:'2.0',id,method,params});
const mcpHeaders=(token?:string)=>({'content-type':'application/json',accept:'application/json, text/event-stream',...(token?{authorization:`Bearer ${token}`}:{})});
const initParams={protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'oauth-test',version:'1'}};
const form=(o:Record<string,string>)=>({method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(o).toString()});
const b64url=(b:Buffer)=>b.toString('base64url');

async function registerClient(env:any,redirect=CALLBACK){
  const res=await call(env,'/oauth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({client_name:'Perplexity',redirect_uris:[redirect],token_endpoint_auth_method:'none',grant_types:['authorization_code','refresh_token'],response_types:['code']})});
  return {res,body:await res.json() as any};
}
function authorizeUrl(clientId:string,challenge:string|undefined,extra:Record<string,string>={}){
  const q=new URLSearchParams({response_type:'code',client_id:clientId,redirect_uri:CALLBACK,scope:'read',state:'xyz',resource:ORIGIN+'/mcp/oauth',...(challenge?{code_challenge:challenge,code_challenge_method:'S256'}:{}),...extra});
  return '/oauth/authorize?'+q.toString();
}
async function openConsent(env:any,clientId:string,challenge:string){
  const res=await call(env,authorizeUrl(clientId,challenge));
  const html=await res.text();
  const handle=/name="handle" value="([^"]+)"/.exec(html)?.[1]??'';
  const cookie=(res.headers.getSetCookie?.()??[]).map(c=>c.split(';')[0]).join('; ');
  return {res,html,handle,cookie};
}
async function getCode(env:any,clientId:string,verifier:string){
  const challenge=b64url(createHash('sha256').update(verifier).digest());
  const {handle,cookie}=await openConsent(env,clientId,challenge);
  const res=await call(env,'/oauth/authorize',{...form({handle,decision:'approve'}),headers:{'content-type':'application/x-www-form-urlencoded',cookie,origin:ORIGIN}});
  assert.equal(res.status,302);
  const loc=new URL(res.headers.get('location')!);
  return {loc,code:loc.searchParams.get('code')!};
}
async function signIn(env:any){
  const {body:client}=await registerClient(env);
  const verifier=b64url(randomBytes(32));
  const {code}=await getCode(env,client.client_id,verifier);
  const res=await call(env,'/oauth/token',form({grant_type:'authorization_code',code,redirect_uri:CALLBACK,client_id:client.client_id,code_verifier:verifier,resource:ORIGIN+'/mcp/oauth'}));
  assert.equal(res.status,200,await res.clone().text());
  return {client,tokens:await res.json() as any};
}
const toolCount=async(env:any,path:string,token?:string)=>{
  const res=await call(env,path,{method:'POST',headers:mcpHeaders(token),body:rpc('tools/list')});
  return {res,body:res.status===200?await res.json() as any:null};
};

test('Protected resource metadata names /mcp/oauth, its authorization server and the read scope',async()=>{
  const env=makeEnv();
  for(const path of ['/.well-known/oauth-protected-resource/mcp/oauth','/.well-known/oauth-protected-resource']){
    const res=await call(env,path);assert.equal(res.status,200);
    const m=await res.json() as any;
    assert.equal(m.resource,ORIGIN+'/mcp/oauth');assert.deepEqual(m.authorization_servers,[ORIGIN]);
    assert.deepEqual(m.scopes_supported,['read']);assert.deepEqual(m.bearer_methods_supported,['header']);
  }
});
test('Authorization server metadata advertises DCR, PKCE S256, refresh and revocation',async()=>{
  const res=await call(makeEnv(),'/.well-known/oauth-authorization-server');assert.equal(res.status,200);
  const m=await res.json() as any;
  assert.equal(m.issuer,ORIGIN);
  assert.equal(m.authorization_endpoint,ORIGIN+'/oauth/authorize');assert.equal(m.token_endpoint,ORIGIN+'/oauth/token');
  assert.equal(m.registration_endpoint,ORIGIN+'/oauth/register');assert.equal(m.revocation_endpoint,ORIGIN+'/oauth/token');
  assert.deepEqual(m.code_challenge_methods_supported,['S256']);
  assert(m.grant_types_supported.includes('authorization_code')&&m.grant_types_supported.includes('refresh_token'));
  assert.deepEqual(m.response_types_supported,['code']);assert(m.token_endpoint_auth_methods_supported.includes('none'));
  assert.deepEqual(m.scopes_supported,['read']);
});
test('Dynamic client registration returns a public client with the registered redirect URI',async()=>{
  const {res,body}=await registerClient(makeEnv());
  assert.equal(res.status,201);assert(body.client_id);assert.deepEqual(body.redirect_uris,[CALLBACK]);
  assert.equal(body.token_endpoint_auth_method,'none');assert.equal(body.client_secret,undefined);
});
test('Registration rejects non-https redirect URIs',async()=>{
  const {res}=await registerClient(makeEnv(),'http://evil.example/cb');assert.equal(res.status,400);
});
test('Optional redirect allowlist: only listed callbacks can register',async()=>{
  const env=makeEnv({OAUTH_REDIRECT_ALLOWLIST:'https://www.perplexity.ai/rest/connections/oauth_callback, https://enterprise.perplexity.ai/*'});
  assert.equal((await registerClient(env)).res.status,201);
  assert.equal((await registerClient(env,'https://enterprise.perplexity.ai/rest/connections/oauth_callback')).res.status,201);
  const bad=await registerClient(env,'https://other.example/callback');assert.equal(bad.res.status,400);assert.equal(bad.body.error,'invalid_redirect_uri');
});
test('Consent page: one click, read-only, no personal data asked for, not frameable',async()=>{
  const env=makeEnv();const {body:client}=await registerClient(env);
  const {res,html,handle,cookie}=await openConsent(env,client.client_id,b64url(createHash('sha256').update('v'.repeat(43)).digest()));
  assert.equal(res.status,200);
  assert.match(html,/ExhibitView Legaltech Intelligence wants to connect\./);assert.match(html,/Free and read-only, no account needed\./);
  assert.match(html,/www\.perplexity\.ai/);assert.match(html,/>Connect</);
  assert.doesNotMatch(html,/type="(email|password)"|name="email"/);assert.doesNotMatch(html,/\u2014|\u2013/);
  assert(handle&&cookie.includes('__Host-'));
  assert.equal(res.headers.get('x-frame-options'),'DENY');assert.match(res.headers.get('content-security-policy')??'',/frame-ancestors 'none'/);
});
test('Consent page escapes the client name a registration chose',async()=>{
  const env=makeEnv();
  const reg=await call(env,'/oauth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({client_name:'<script>alert(1)</script>',redirect_uris:[CALLBACK],token_endpoint_auth_method:'none'})});
  const client=await reg.json() as any;
  const {html}=await openConsent(env,client.client_id,b64url(createHash('sha256').update('v'.repeat(43)).digest()));
  assert.doesNotMatch(html,/<script>alert/);assert.match(html,/&#60;script&#62;/);
});
test('Authorization requires PKCE S256 and the exact registered redirect URI',async()=>{
  const env=makeEnv();const {body:client}=await registerClient(env);
  const noPkce=await call(env,authorizeUrl(client.client_id,undefined));
  assert.notEqual(noPkce.status,200);
  if(noPkce.status===302)assert.equal(new URL(noPkce.headers.get('location')!).searchParams.get('error'),'invalid_request');
  const plain=await call(env,authorizeUrl(client.client_id,'x'.repeat(43),{code_challenge_method:'plain'}));
  assert.notEqual(plain.status,200);
  // A redirect URI that was not registered is never redirected to.
  const wrong=await call(env,authorizeUrl(client.client_id,'x'.repeat(43),{redirect_uri:'https://attacker.example/cb'}));
  assert.equal(wrong.status,400);assert.equal(wrong.headers.get('location'),null);
  const unknown=await call(env,authorizeUrl('no-such-client','x'.repeat(43)));
  assert.equal(unknown.status,400);assert.equal(unknown.headers.get('location'),null);
});
test('Consent form cannot be replayed or posted without the browser cookie',async()=>{
  const env=makeEnv();const {body:client}=await registerClient(env);
  const {handle}=await openConsent(env,client.client_id,b64url(createHash('sha256').update('v'.repeat(43)).digest()));
  const res=await call(env,'/oauth/authorize',form({handle,decision:'approve'}));
  assert.equal(res.status,400);assert.equal(res.headers.get('location'),null);
});
test('Cancel returns access_denied to the client',async()=>{
  const env=makeEnv();const {body:client}=await registerClient(env);
  const {handle,cookie}=await openConsent(env,client.client_id,b64url(createHash('sha256').update('v'.repeat(43)).digest()));
  const res=await call(env,'/oauth/authorize',{...form({handle,decision:'deny'}),headers:{'content-type':'application/x-www-form-urlencoded',cookie}});
  assert.equal(res.status,302);const loc=new URL(res.headers.get('location')!);
  assert.equal(loc.origin+loc.pathname,CALLBACK);assert.equal(loc.searchParams.get('error'),'access_denied');assert.equal(loc.searchParams.get('state'),'xyz');
});
test('PKCE flow end to end: code, tokens, tools on /mcp/oauth; wrong verifier fails',async()=>{
  const env=makeEnv();
  const {body:client}=await registerClient(env);
  const verifier=b64url(randomBytes(32));
  const {loc,code}=await getCode(env,client.client_id,verifier);
  assert.equal(loc.origin+loc.pathname,CALLBACK);assert.equal(loc.searchParams.get('state'),'xyz');assert.equal(loc.searchParams.get('iss'),ORIGIN);assert(code);
  const bad=await call(env,'/oauth/token',form({grant_type:'authorization_code',code,redirect_uri:CALLBACK,client_id:client.client_id,code_verifier:b64url(randomBytes(32))}));
  assert.equal(bad.status,400);assert.equal((await bad.json() as any).error,'invalid_grant');

  const {tokens}=await signIn(env);
  assert.equal(tokens.token_type.toLowerCase(),'bearer');assert.equal(tokens.expires_in,3600);assert.equal(tokens.scope,'read');
  assert(tokens.access_token&&tokens.refresh_token);
  const init=await call(env,'/mcp/oauth',{method:'POST',headers:mcpHeaders(tokens.access_token),body:rpc('initialize',1,initParams)});
  assert.equal(init.status,200);assert.equal((await init.json() as any).result.serverInfo.name.length>0,true);
  const {res,body}=await toolCount(env,'/mcp/oauth',tokens.access_token);
  assert.equal(res.status,200);assert.equal(body.result.tools.length,7);
  const result=await call(env,'/mcp/oauth',{method:'POST',headers:mcpHeaders(tokens.access_token),body:rpc('tools/call',2,{name:'resolve_company',arguments:{name:'Harvey'}})});
  assert.equal(result.status,200);assert.match(JSON.stringify(await result.json()),/Harvey/);
  // KV holds no plaintext tokens and no personal data.
  const kv=(env.OAUTH_KV as MemoryKV);const dump=JSON.stringify([...kv.data.entries()]);
  assert(!dump.includes(tokens.access_token)&&!dump.includes(tokens.refresh_token));
  assert.doesNotMatch(dump,/@|email/i);
});
test('401 with a WWW-Authenticate challenge pointing at the resource metadata',async()=>{
  const env=makeEnv();
  const missing=await call(env,'/mcp/oauth',{method:'POST',headers:mcpHeaders(),body:rpc('tools/list')});
  assert.equal(missing.status,401);
  const challenge=missing.headers.get('www-authenticate')??'';
  assert.match(challenge,/^Bearer /);assert.match(challenge,new RegExp(`resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource/mcp/oauth"`));
  assert.match(challenge,/scope="read"/);
  for(const token of ['nope','a:b:c','Basic abc']){
    const res=await call(env,'/mcp/oauth',{method:'POST',headers:{...mcpHeaders(),authorization:token.startsWith('Basic')?token:`Bearer ${token}`},body:rpc('tools/list')});
    assert.equal(res.status,401);assert.match(res.headers.get('www-authenticate')??'',/resource_metadata=/);
  }
});
test('Expired access tokens get 401 invalid_token',async()=>{
  const env=makeEnv();const {tokens}=await signIn(env);
  const kv=env.OAUTH_KV as MemoryKV;
  for(const [k,e] of kv.data)if(k.startsWith('token:')){const v=JSON.parse(e.value);v.expiresAt=Math.floor(Date.now()/1000)-10;e.value=JSON.stringify(v);}
  const res=await call(env,'/mcp/oauth',{method:'POST',headers:mcpHeaders(tokens.access_token),body:rpc('tools/list')});
  assert.equal(res.status,401);assert.match(res.headers.get('www-authenticate')??'',/invalid_token/);
});
test('Refresh rotates tokens; revocation ends access and refresh',async()=>{
  const env=makeEnv();const {client,tokens}=await signIn(env);
  const refreshed=await call(env,'/oauth/token',form({grant_type:'refresh_token',refresh_token:tokens.refresh_token,client_id:client.client_id}));
  assert.equal(refreshed.status,200);const next=await refreshed.json() as any;
  assert(next.access_token&&next.access_token!==tokens.access_token);assert(next.refresh_token&&next.refresh_token!==tokens.refresh_token);
  assert.equal((await toolCount(env,'/mcp/oauth',next.access_token)).res.status,200);
  // RFC 7009 revocation at the advertised endpoint.
  const revoke=await call(env,'/oauth/token',form({token:next.access_token,token_type_hint:'access_token',client_id:client.client_id}));
  assert.equal(revoke.status,200);
  assert.equal((await toolCount(env,'/mcp/oauth',next.access_token)).res.status,401);
  const revokeRefresh=await call(env,'/oauth/token',form({token:next.refresh_token,token_type_hint:'refresh_token',client_id:client.client_id}));
  assert.equal(revokeRefresh.status,200);
  const again=await call(env,'/oauth/token',form({grant_type:'refresh_token',refresh_token:next.refresh_token,client_id:client.client_id}));
  assert.equal(again.status,400);assert.equal((await again.json() as any).error,'invalid_grant');
});
test('The pause switch also covers /mcp/oauth',async()=>{
  const env=makeEnv();const {tokens}=await signIn(env);env.MCP_PAUSED='true';
  const res=await call(env,'/mcp/oauth',{method:'POST',headers:mcpHeaders(tokens.access_token),body:rpc('tools/list')});
  assert.equal(res.status,503);
});
test('/public/mcp and /mcp are unchanged: no auth, same answer with or without the OAuth binding',async()=>{
  const withOAuth=makeEnv(),without=makeEnv({OAUTH_KV:undefined});
  for(const path of ['/public/mcp','/mcp']){
    const answers=[];
    for(const env of [withOAuth,without]){
      const res=await call(env,path,{method:'POST',headers:mcpHeaders(),body:rpc('tools/list')});
      assert.equal(res.status,200);assert.equal(res.headers.get('www-authenticate'),null);
      answers.push({status:res.status,ct:res.headers.get('content-type'),cache:res.headers.get('cache-control'),body:await res.text()});
    }
    assert.deepEqual(answers[0],answers[1]);assert.equal(JSON.parse(answers[0].body).result.tools.length,7);
    // A bearer token is simply ignored on the public paths, as before.
    const res=await call(withOAuth,path,{method:'POST',headers:mcpHeaders('anything'),body:rpc('tools/list')});
    assert.equal(res.status,200);
  }
  const health=await call(withOAuth,'/health');assert.equal((await health.json() as any).status,'ok');
});
test('Muse can register its callbacks; with an allowlist they must be listed',async()=>{
  // Muse registers https://agent.meta.ai/api/hatch/oauth/callback through DCR; its portal sign-in test uses
  // https://platform.muse.ai/oauth/credential-test/callback. Both pass with no allowlist set.
  for(const cb of MUSE_CALLBACKS)assert.equal((await registerClient(makeEnv(),cb)).res.status,201,cb);
  const env=makeEnv({OAUTH_REDIRECT_ALLOWLIST:[...PERPLEXITY_CALLBACKS,...MUSE_CALLBACKS].join(',')});
  for(const cb of MUSE_CALLBACKS)assert.equal((await registerClient(env,cb)).res.status,201,cb);
  // A browser call from Muse's web origins is accepted on /mcp/oauth; other origins still get 403.
  const signed=makeEnv();const s=await signIn(signed);
  for(const origin of ['https://muse.ai','https://agent.meta.ai']){
    const res=await call(signed,'/mcp/oauth',{method:'POST',headers:{...mcpHeaders(s.tokens.access_token),origin},body:rpc('tools/list')});
    assert.equal(res.status,200,origin);assert.equal(res.headers.get('access-control-allow-origin'),origin);
  }
  const other=await call(signed,'/mcp/oauth',{method:'POST',headers:{...mcpHeaders(s.tokens.access_token),origin:'https://evil.example'},body:rpc('tools/list')});
  assert.equal(other.status,403);
});
test('Pre-registered confidential client (scripts/oauth-client.mjs): secret in the POST body or as Basic, wrong secret fails',async()=>{
  const ZAPIER_CB='https://zapier.com/dashboard/auth/oauth/return/App123456CLIAPI/';
  const env=makeEnv();
  const {clientId,clientSecret,key,value}=await buildClientRecord({name:'Zapier',redirectUris:[ZAPIER_CB]});
  await (env.OAUTH_KV as MemoryKV).put(key,value);
  assert(!value.includes(clientSecret));
  const consent=async()=>{
    const q=new URLSearchParams({response_type:'code',client_id:clientId,redirect_uri:ZAPIER_CB,scope:'read',state:'zap'});
    const res=await call(env,'/oauth/authorize?'+q);assert.equal(res.status,200,await res.clone().text());
    const html=await res.text();assert.match(html,/Zapier/);
    const handle=/name="handle" value="([^"]+)"/.exec(html)?.[1]??'';
    const cookie=(res.headers.getSetCookie?.()??[]).map(c=>c.split(';')[0]).join('; ');
    const ok=await call(env,'/oauth/authorize',{...form({handle,decision:'approve'}),headers:{'content-type':'application/x-www-form-urlencoded',cookie,origin:ORIGIN}});
    const loc=new URL(ok.headers.get('location')!);assert.equal(loc.origin+loc.pathname,ZAPIER_CB);assert.equal(loc.searchParams.get('state'),'zap');
    return loc.searchParams.get('code')!;
  };
  // Zapier's default: client_id and client_secret in the form body, no PKCE.
  const wrong=await call(env,'/oauth/token',form({grant_type:'authorization_code',code:await consent(),redirect_uri:ZAPIER_CB,client_id:clientId,client_secret:'wrong'}));
  assert.equal(wrong.status,401);
  const post=await call(env,'/oauth/token',form({grant_type:'authorization_code',code:await consent(),redirect_uri:ZAPIER_CB,client_id:clientId,client_secret:clientSecret}));
  assert.equal(post.status,200,await post.clone().text());
  const tokens=await post.json() as any;assert.equal(tokens.expires_in,3600);assert(tokens.refresh_token);
  assert.equal((await toolCount(env,'/mcp/oauth',tokens.access_token)).res.status,200);
  const refreshed=await call(env,'/oauth/token',form({grant_type:'refresh_token',refresh_token:tokens.refresh_token,client_id:clientId,client_secret:clientSecret}));
  assert.equal(refreshed.status,200);
  const basic=await call(env,'/oauth/token',{...form({grant_type:'authorization_code',code:await consent(),redirect_uri:ZAPIER_CB}),headers:{'content-type':'application/x-www-form-urlencoded',authorization:'Basic '+Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}});
  assert.equal(basic.status,200,await basic.clone().text());
  // Unlike dynamic registrations, the record has no expiry.
  assert.equal((env.OAUTH_KV as MemoryKV).data.get(key)?.expires,undefined);
  await assert.rejects(buildClientRecord({name:'x',redirectUris:['http://zapier.com/cb']}));
});
test('Without the OAUTH_KV binding the OAuth paths are off (404 from the static site)',async()=>{
  const env=makeEnv({OAUTH_KV:undefined});
  for(const path of ['/mcp/oauth','/oauth/register','/oauth/token','/oauth/authorize','/.well-known/oauth-authorization-server','/.well-known/oauth-protected-resource/mcp/oauth'])
    assert.equal((await call(env,path)).status,404,path);
});
