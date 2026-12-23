import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const base=new URL(process.argv[2]),guard=JSON.parse(readFileSync('deployment-safety.json','utf8'));
assert(base.protocol==='https:'&&(base.hostname===guard.ownedDomain||base.origin===guard.verifiedStagedBuild?.url)&&base.hostname.endsWith('.vercel.app'));
const protectedBuild=process.env.PAGE_VERIFY_VERCEL==='true';
const cliEnv={...process.env};
if(protectedBuild){assert(process.env.PAGE_VERCEL_CONFIG);cliEnv.VERCEL_TOKEN=JSON.parse(readFileSync(resolve(process.env.PAGE_VERCEL_CONFIG,'auth.json'),'utf8')).token;}
const run=promisify(execFile);
async function get(path){
 if(!protectedBuild)return fetch(new URL(path,base));
 const dir=mkdtempSync(resolve(tmpdir(),'exhibitview-page-check-'));
 try{
  const headers=resolve(dir,'headers'),body=resolve(dir,'body'),config=resolve(dir,'config');
  writeFileSync(config,['silent','show-error','max-time = 30','dump-header = '+JSON.stringify(headers),'output = '+JSON.stringify(body)].join('\n'),{mode:0o600});
  await run('vercel',['curl',path,'--deployment',base.origin,'--','--config',config],{env:cliEnv,timeout:60000,maxBuffer:200000});
  const block=readFileSync(headers,'utf8').trim().split(/\r?\n\r?\n/).filter(b=>b.startsWith('HTTP/')).at(-1);assert(block);
  const status=Number(block.split('\n')[0].split(' ')[1]);return new Response(readFileSync(body),{status});
 }finally{rmSync(dir,{recursive:true,force:true});}
}
// Initialize the CLI's protection session before concurrent read-only checks.
if(protectedBuild)assert.equal((await get('/')).status,200);
const checks=await Promise.all(guard.protectedRoutes.map(async path=>{
 const r=await get(path);assert.equal(r.status,200,path);const bytes=Buffer.from(await r.arrayBuffer());const file=path==='/'?'index.html':path==='/usage'?'usage.html':path.slice(1);assert.equal(createHash('sha256').update(bytes).digest('hex'),createHash('sha256').update(readFileSync(file)).digest('hex'),path+' matches release');return path;
}));
for(const path of ['/.env.local','/deployment-safety.json','/check-deployment-safety.mjs','/verify-hosted.mjs']){assert.equal((await get(path)).status,404,path+' remains unpublished');}
const result={verified_at:new Date().toISOString(),url:base.origin,platform_login:protectedBuild,routes:checks,checks:['page and downloads match local release bytes','six original logo/product assets preserved','private files and deployment guards not public']};
writeFileSync(protectedBuild?'staged-verification.json':'production-verification.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
