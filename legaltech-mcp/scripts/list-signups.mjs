// Prints every sign-up from the connection page as CSV (email, date, country, page).
// Why: sign-ups live in Cloudflare KV, not in git (personal data stays out of the repo).
// Usage: npm run signups > ~/Desktop/exhibitview-mcp-signups.csv  (needs `npx wrangler login`)
import {execFileSync} from 'node:child_process';
const run=args=>execFileSync('npx',['wrangler',...args,'--binding','SIGNUPS','--remote'],{encoding:'utf8',stdio:['ignore','pipe','ignore']});
const keys=JSON.parse(run(['kv','key','list','--prefix','signup:']));
console.log('email,signed_up_at,country,page');
for(const {name} of keys){
  const r=JSON.parse(run(['kv','key','get',name]));
  console.log([r.email,r.signed_up_at,r.country||'',r.page].map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(','));
}
