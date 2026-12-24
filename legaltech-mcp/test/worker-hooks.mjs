// Node loader hooks so tests can import the Cloudflare Worker entry (worker/index.ts) directly:
// `cloudflare:workers` becomes a tiny stub, and plain JSON imports (bundled by wrangler) load as modules.
export async function resolve(specifier,context,next){
  if(specifier==='cloudflare:workers')return {url:'data:text/javascript,export class WorkerEntrypoint{constructor(ctx,env){this.ctx=ctx;this.env=env;}}',shortCircuit:true};
  return next(specifier,context);
}
export async function load(url,context,next){
  if(url.startsWith('file:')&&url.endsWith('.json')&&!context.importAttributes?.type){
    const {readFile}=await import('node:fs/promises');
    return {format:'module',source:'export default '+await readFile(new URL(url),'utf8')+';',shortCircuit:true};
  }
  return next(url,context);
}
