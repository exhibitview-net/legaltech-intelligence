// Per-IP request limits shared by the MCP endpoints and the REST API (worker/rest.ts), so one caller has one budget
// across both. Limits are generous on purpose: Claude.ai, ChatGPT and Power Platform users reach us from shared platform
// addresses, and one question can take 10+ calls. The data is static, so the limit only stops runaway loops, not normal use.
export type LimitEnv={PUBLIC_RATE_LIMIT?:string;MCP_LIMITER?:{limit:(o:{key:string})=>Promise<{success:boolean}>}};
const rates=new Map<string,{time:number,count:number}>();

// Returns null when the request may go ahead, or the number of seconds to wait.
export async function retryAfter(request:Request,env:LimitEnv):Promise<number|null>{
  // Per-isolate limit: not global, but stops a single noisy caller.
  const ip=request.headers.get('cf-connecting-ip')||'unknown',now=Date.now();
  for(const [k,v] of rates)if(now-v.time>60000)rates.delete(k);
  const rate=rates.get(ip)||{time:now,count:0};rate.count++;rates.set(ip,rate);
  if(rate.count>Number(env.PUBLIC_RATE_LIMIT||600))return Math.max(1,Math.ceil((rate.time+60000-now)/1000));
  // Rate Limiting binding (free): shared across isolates in a Cloudflare location, so a caller can't dodge it by hitting new isolates.
  if(env.MCP_LIMITER&&!(await env.MCP_LIMITER.limit({key:ip})).success)return 60;
  return null;
}
