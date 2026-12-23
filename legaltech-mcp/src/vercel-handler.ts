import type {IncomingMessage,ServerResponse} from 'node:http';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {importDataset,openStore} from './store.ts';
import {createHttpHandler} from './http.ts';
// Durable bundled JSON -> per-instance, read-only SQLite query cache.
const db=join(tmpdir(),'exhibitview-legaltech-deals.sqlite');
importDataset(undefined,db);
const store=openStore(db);
const allowedHosts=[process.env.VERCEL_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL,...(process.env.MCP_ALLOWED_HOSTS||'').split(',')].filter(Boolean) as string[];
const handler=createHttpHandler({store,host:'0.0.0.0',tokenHashes:(process.env.MCP_TOKEN_SHA256||'').split(',').filter(Boolean),publicReadOnly:process.env.MCP_PUBLIC_READ_ONLY==='true',trustedProxy:process.env.VERCEL==='1',allowedHosts,allowedOrigins:(process.env.MCP_ALLOWED_ORIGINS||'https://chatgpt.com,https://claude.ai,https://vscode.dev,https://github.dev,https://exhibitview-mcp.vercel.app').split(',').filter(Boolean)});
export default async function(req:IncomingMessage & {body?:unknown;query?:Record<string,string|string[]>},res:ServerResponse){
  const route=req.query?.route||new URL(req.url||'/', 'http://localhost').searchParams.get('route');
  if(route==='home')req.url='/';else if(route==='health')req.url='/health';else if(route==='mcp')req.url='/mcp';else if(route==='public-mcp')req.url='/public/mcp';
  await handler(req,res);
}
