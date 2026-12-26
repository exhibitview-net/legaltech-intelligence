// Copies only the public connection-page files into worker/public and points
// every old Vercel URL at the Cloudflare host. Usage: SITE_URL=https://... node scripts/build-worker-site.mjs
import {cpSync,mkdirSync,readFileSync,rmSync,writeFileSync,readdirSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
const site=(process.env.SITE_URL||'').replace(/\/$/,'');
if(!/^https:\/\//.test(site))throw new Error('Set SITE_URL to the public https origin');
const src=resolve(import.meta.dirname,'../../MCP'),out=resolve(import.meta.dirname,'../worker/public');
rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true});
// index.md, usage.md, terms.md, setup.md, tools.md, data.md and app.md: markdown copies of the pages for AI agents (scripts/build-markdown-pages.mjs).
// app.html, manifest.webmanifest, sw.js and offline.html: the installable Legaltech deals app (a PWA, also packaged for the Microsoft Store).
for(const f of ['index.html','usage.html','terms.html','setup.html','tools.html','data.html','app.html','offline.html','manifest.webmanifest','sw.js','index.md','usage.md','terms.md','setup.md','tools.md','data.md','app.md','llms.txt','robots.txt','sitemap.xml','assets','setup'])cpSync(join(src,f),join(out,f),{recursive:true});
// Agent discovery files (AI catalog, agent card, agent skills) and their response headers live in this repo.
cpSync(resolve(import.meta.dirname,'../site-extra'),out,{recursive:true});
const walk=d=>readdirSync(d).flatMap(f=>{const p=join(d,f);return statSync(p).isDirectory()?walk(p):[p];});
for(const p of walk(out).filter(p=>/\.(html|md|txt|xml|json|toml)$/.test(p))){
  const s=readFileSync(p,'utf8'),t=s.replaceAll('https://exhibitview-intelligence.vercel.app',site).replaceAll('https://exhibitview-mcp.vercel.app',site);
  if(t!==s)writeFileSync(p,t);
}
const left=walk(out).filter(p=>/\.(html|md|txt|xml|json|toml)$/.test(p)&&readFileSync(p,'utf8').includes('vercel.app'));
if(left.length)throw new Error('Vercel URLs left in: '+left.join(', '));
console.log('Built',out,'for',site);
