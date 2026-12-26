// Markdown for AI agents on the docs pages. Agents such as Claude Code and Cursor ask for a page with
// `Accept: text/markdown`; for those requests the Worker returns the page's markdown copy (index.md, usage.md,
// terms.md, setup.md, tools.md, data.md, app.md, built from the HTML by scripts/build-markdown-pages.mjs) instead of the HTML. Browsers never ask for
// markdown, so they get the HTML exactly as before. The .md files are also served directly as static assets.
// These page paths must be listed in run_worker_first, or the static HTML is served without reaching this code.

type Assets={fetch:(r:Request)=>Promise<Response>};

// Page path (as the Worker sees it, trailing slash removed) to its markdown file.
export const DOCS_PAGES:Record<string,string>={
  '/':'/index.md','/index.html':'/index.md',
  '/usage':'/usage.md','/usage.html':'/usage.md',
  '/terms':'/terms.md','/terms.html':'/terms.md',
  '/setup':'/setup.md','/setup.html':'/setup.md',
  '/tools':'/tools.md','/tools.html':'/tools.md',
  '/data':'/data.md','/data.html':'/data.md',
  '/app':'/app.md','/app.html':'/app.md'
};

export const isDocsPage=(path:string)=>Object.hasOwn(DOCS_PAGES,path);

// Quality value of a media type in an Accept header (0 when absent). Wildcards do not count for markdown,
// so `*/*` keeps getting HTML.
function quality(accept:string,type:string):number{
  let best=0;
  for(const part of accept.split(',')){
    const [media,...params]=part.trim().toLowerCase().split(';');
    if(media.trim()!==type)continue;
    const q=params.map(p=>p.trim()).find(p=>p.startsWith('q='));
    const value=q?Number(q.slice(2)):1;
    if(Number.isFinite(value))best=Math.max(best,value);
  }
  return best;
}

// Markdown wins when the client lists text/markdown and rates it at least as high as text/html.
export function wantsMarkdown(accept:string|null):boolean{
  if(!accept)return false;
  const md=quality(accept,'text/markdown');
  return md>0&&md>=quality(accept,'text/html');
}

function withVary(res:Response,headers:Record<string,string>={}):Response{
  const out=new Response(res.body,res);
  const vary=out.headers.get('vary');
  if(!vary||!/(^|,)\s*accept\s*(,|$)/i.test(vary))out.headers.set('vary',vary?vary+', Accept':'Accept');
  for(const [k,v] of Object.entries(headers))out.headers.set(k,v);
  return out;
}

export async function serveDocsPage(request:Request,path:string,assets:Assets):Promise<Response>{
  if((request.method==='GET'||request.method==='HEAD')&&wantsMarkdown(request.headers.get('accept'))){
    const res=await assets.fetch(new Request(new URL(DOCS_PAGES[path],request.url),{method:request.method,headers:request.headers}));
    if(res.ok)return withVary(res,{'content-type':'text/markdown; charset=utf-8'});
    if(res.status===304)return withVary(res);
  }
  // HTML as usual; Vary tells caches the answer depends on Accept.
  return withVary(await assets.fetch(request));
}
