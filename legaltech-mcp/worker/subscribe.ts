// Email sign-ups from the connection page ("Get the research update", every two weeks).
// Why: every ExhibitView page carries an email opt-in (AGENTS.md). Sign-ups are kept in
// Workers KV (free) so none are lost, and each one is emailed to NOTIFY_TO
// (growth@exhibitview.net) once a sending key is configured:
//   npx wrangler secret put RESEND_API_KEY   and   npx wrangler secret put NOTIFY_FROM
// Without those secrets the form still works and sign-ups wait in KV (`npm run signups`).
// No IP addresses are stored.
type KV={put:(k:string,v:string)=>Promise<void>;get:(k:string)=>Promise<string|null>};
type Limiter={limit:(o:{key:string})=>Promise<{success:boolean}>};
export type SubscribeEnv={SIGNUPS:KV;NOTIFY_TO?:string;NOTIFY_FROM?:string;RESEND_API_KEY?:string;TURNSTILE_SECRET?:string;SIGNUP_LIMITER?:Limiter};

const hits=new Map<string,{time:number,count:number}>();
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
const emailOk=(e:string)=>e.length<=254&&/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i.test(e);

export async function handleSubscribe(request:Request,env:SubscribeEnv,ctx:{waitUntil:(p:Promise<unknown>)=>void}):Promise<Response>{
  if(request.method!=='POST')return reply(405,{error:'Method not allowed'});
  const url=new URL(request.url),origin=request.headers.get('origin');
  // Only the connection page itself may post here.
  if(!origin||![url.origin,'https://mcp.exhibitview.net','https://exhibitview-mcp.calendly-webhook-worker.workers.dev'].includes(origin))return reply(403,{error:'Origin not allowed'});
  const ip=request.headers.get('cf-connecting-ip')||'unknown',now=Date.now();
  for(const [k,v] of hits)if(now-v.time>600000)hits.delete(k);
  const h=hits.get(ip)||{time:now,count:0};h.count++;hits.set(ip,h);
  if(h.count>5)return reply(429,{error:'Too many attempts. Try again in a few minutes.'});
  // Rate Limiting binding: shared across isolates in a location, unlike the map above.
  if(env.SIGNUP_LIMITER&&!(await env.SIGNUP_LIMITER.limit({key:ip})).success)return reply(429,{error:'Too many attempts. Try again in a few minutes.'});
  const text=await request.text();
  if(text.length>2048)return reply(413,{error:'Request too large'});
  let body:{email?:unknown,company?:unknown,page?:unknown,token?:unknown};
  try{body=JSON.parse(text);}catch{return reply(400,{error:'Invalid request'});}
  if(typeof body.company==='string'&&body.company)return reply(200,{ok:true}); // honeypot: bots fill it, people never see it
  // Turnstile bot check (free). Why: spam sign-ups would fill the list and use up the account's free KV writes.
  if(env.TURNSTILE_SECRET){
    const form=new FormData();form.append('secret',env.TURNSTILE_SECRET);form.append('response',typeof body.token==='string'?body.token.slice(0,2048):'');form.append('remoteip',ip);
    const check=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:form}).then(r=>r.json() as Promise<{success?:boolean}>).catch(()=>({success:false}));
    if(!check.success)return reply(403,{error:'Please wait for the security check, then try again.'});
  }
  const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
  if(!emailOk(email))return reply(400,{error:'Please enter a valid email address.'});
  const key='signup:'+email;
  if(await env.SIGNUPS.get(key))return reply(200,{ok:true,already:true});
  const record={email,signed_up_at:new Date().toISOString(),page:typeof body.page==='string'?body.page.slice(0,200):url.origin,country:(request as Request&{cf?:{country?:string}}).cf?.country||null};
  await env.SIGNUPS.put(key,JSON.stringify(record));
  if(env.RESEND_API_KEY&&env.NOTIFY_FROM){
    ctx.waitUntil(fetch('https://api.resend.com/emails',{method:'POST',headers:{authorization:'Bearer '+env.RESEND_API_KEY,'content-type':'application/json'},
      body:JSON.stringify({from:env.NOTIFY_FROM,to:[env.NOTIFY_TO||'growth@exhibitview.net'],subject:'New MCP page sign-up: '+email,
        text:'New sign-up for the legaltech research update (every two weeks).\n\nEmail: '+email+'\nTime: '+record.signed_up_at+'\nCountry: '+(record.country||'unknown')+'\nPage: '+record.page+'\n\nAll sign-ups: run `npm run signups` in legaltech-mcp.'})})
      .then(r=>{if(!r.ok)console.error('Sign-up notification failed',r.status);}).catch(()=>console.error('Sign-up notification failed')));
  }
  return reply(200,{ok:true});
}
