import {createServer,type IncomingMessage,type ServerResponse} from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {NodeStreamableHTTPServerTransport,hostHeaderValidation} from '@modelcontextprotocol/node';
import {createMcpServer} from './mcp.ts';
import {openStore,type Store} from './store.ts';

export type HttpOptions={store:Store;host?:string;port?:number;tokenHashes?:string[];publicReadOnly?:boolean;publicRateLimit?:number;trustedProxy?:boolean;allowedHosts?:string[];allowedOrigins?:string[]};
export function createHttpHandler(options:HttpOptions){
  const host=options.host??'127.0.0.1',port=options.port??3333;
  const hashes=options.tokenHashes??[];
  if(hashes.some(h=>!/^[a-f0-9]{64}$/.test(h)))throw new Error('MCP_TOKEN_SHA256 must contain SHA-256 hex hashes');
  const local=['127.0.0.1','localhost','::1'].includes(host);
  if(!local&&!hashes.length&&!options.publicReadOnly)throw new Error('Remote binding requires access tokens or explicit public read-only mode.');
  if(!local&&!options.allowedHosts?.length)throw new Error('Remote binding requires MCP_ALLOWED_HOSTS.');
  const guard=hostHeaderValidation(options.allowedHosts??['localhost','127.0.0.1','[::1]']);
  const allowedOrigins=options.allowedOrigins??['http://localhost:'+port,'http://127.0.0.1:'+port];
  const rates=new Map<string,{time:number,count:number}>();
  const send=(res:ServerResponse,status:number,data:unknown)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));};
  return async(req:IncomingMessage & {body?:unknown},res:ServerResponse)=>{
    if(!guard(req,res))return;
    const path=new URL(req.url||'/', 'http://localhost').pathname;
    const isPublic=options.publicReadOnly===true&&path==='/public/mcp';
    if(req.headers.origin&&!allowedOrigins.includes(req.headers.origin)){send(res,403,{error:'Origin not allowed'});return;}
    if(isPublic&&req.headers.origin){
      res.setHeader('access-control-allow-origin',req.headers.origin);
      res.setHeader('vary','Origin');
      res.setHeader('access-control-expose-headers','Mcp-Session-Id, Retry-After');
    }
    if(isPublic&&req.method==='OPTIONS'){
      res.writeHead(204,{'access-control-allow-methods':'POST, GET, DELETE, OPTIONS','access-control-allow-headers':'Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id, Last-Event-ID','access-control-max-age':'600'});res.end();return;
    }
    if(path==='/'&&req.method==='GET'){send(res,200,{service:'ExhibitView Legaltech Deals MCP',endpoint:options.publicReadOnly?'/public/mcp':'/mcp',access:options.publicReadOnly?'public-read-only':hashes.length?'access-token-required':'read-only',coverage:options.store.metadata.coverage});return;}
    if(path==='/health'&&req.method==='GET'){send(res,200,{status:'ok',dataset_version:options.store.metadata.dataset_version});return;}
    if(path!=='/mcp'&&!isPublic){send(res,404,{error:'Not found'});return;}
    if(!['POST','GET','DELETE'].includes(req.method||'')){res.setHeader('allow','POST, GET, DELETE');send(res,405,{error:'Method not allowed'});return;}
    if(!isPublic&&!local&&!hashes.length){send(res,503,{error:'Private endpoint not configured'});return;}
    if(!isPublic&&hashes.length){
      const token=(req.headers.authorization||'').match(/^Bearer (.{1,4096})$/)?.[1];
      const actual=createHash('sha256').update(token||'').digest();
      if(!token||!hashes.some(h=>timingSafeEqual(actual,Buffer.from(h,'hex')))){
        res.setHeader('www-authenticate','Bearer realm="legaltech-deals"');send(res,401,{error:'Access token required'});return;
      }
    }
    // Public callers cannot evade this warm-instance limit by changing headers.
    // Vercel overwrites x-forwarded-for at the trusted edge; local servers ignore it.
    const address=options.trustedProxy?String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'unknown').split(',')[0].trim():req.socket.remoteAddress||'unknown';
    const key=createHash('sha256').update(isPublic?'public:'+address:req.headers.authorization||address).digest('hex');
    const now=Date.now();for(const [k,v] of rates)if(now-v.time>60000)rates.delete(k);
    const rate=rates.get(key)||{time:now,count:0};rate.count++;rates.set(key,rate);
    if(rate.count>(isPublic?(options.publicRateLimit??120):120)){res.setHeader('retry-after','60');send(res,429,{error:'Rate limit exceeded. Retry in 60 seconds.',reason:'rate_limited',retry_after:60});return;}
    if(Number(req.headers['content-length']||0)>65536){send(res,413,{error:'Request too large. The limit is 64 KB per request.',reason:'too_large'});return;}
    const server=createMcpServer(options.store);
    const transport=new NodeStreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
    res.on('close',()=>{void server.close();});
    try{
      let body:unknown;
      if(req.method==='POST'){
        if(req.body!==undefined){
          try{body=typeof req.body==='string'||Buffer.isBuffer(req.body)?JSON.parse(String(req.body)):req.body;}catch{send(res,400,{error:'Invalid JSON'});return;}
          if(Buffer.byteLength(JSON.stringify(body))>65536){send(res,413,{error:'Request too large. The limit is 64 KB per request.',reason:'too_large'});return;}
        }else{
          const chunks:Buffer[]=[];let bytes=0;
          for await(const chunk of req){bytes+=chunk.length;if(bytes>65536){send(res,413,{error:'Request too large. The limit is 64 KB per request.',reason:'too_large'});return;}chunks.push(chunk);}
          try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{send(res,400,{error:'Invalid JSON'});return;}
        }
        if(Array.isArray(body)){send(res,400,{error:'JSON-RPC batches are not supported'});return;}
      }
      await server.connect(transport);await transport.handleRequest(req,res,body);
    }catch{
      console.error('MCP request failed');if(!res.headersSent)send(res,500,{error:'MCP request failed'});else res.end();
    }
  };
}
export function startHttp(options:HttpOptions){
  const http=createServer(createHttpHandler(options));
  http.requestTimeout=15000;http.headersTimeout=10000;
  http.listen(options.port??3333,options.host??'127.0.0.1');
  return http;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const store=openStore();
  const server=startHttp({store,host:process.env.HOST||'127.0.0.1',port:Number(process.env.PORT||3333),tokenHashes:(process.env.MCP_TOKEN_SHA256||'').split(',').filter(Boolean),publicReadOnly:process.env.MCP_PUBLIC_READ_ONLY==='true',allowedHosts:process.env.MCP_ALLOWED_HOSTS?.split(','),allowedOrigins:process.env.MCP_ALLOWED_ORIGINS?.split(',')});
  server.on('listening',()=>console.error('Legaltech MCP listening on '+(process.env.HOST||'127.0.0.1')+':'+(process.env.PORT||3333)));
  const close=()=>server.close(()=>{store.close();process.exit(0);});process.on('SIGINT',close);process.on('SIGTERM',close);
}
