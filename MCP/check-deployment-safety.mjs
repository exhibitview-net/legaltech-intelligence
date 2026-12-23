import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const g=read('deployment-safety.json'),p=read('.vercel/project.json'),r=read('routes.json');
assert.equal(p.projectId,g.projectId);assert.equal(p.orgId,g.teamId);assert.equal(p.projectName,g.projectName);assert.equal(process.cwd(),g.canonicalSource);
assert.equal(g.microfrontends,false);assert.deepEqual(g.customDomains,[]);assert.deepEqual(r.routes,g.protectedRoutes);
for(const [path,hash] of Object.entries(g.protectedAssets))assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),hash,path);
console.log('Verified dedicated connection-page project, source, route inventory and original asset hashes.');
