import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Client,InMemoryTransport} from '@modelcontextprotocol/client';
import type {AnalyticsIngestBatch} from '@armature-tech/mcp-analytics/v2';
import {createMcpServer} from '../src/mcp.ts';
import {createAnalyticsConfig} from '../src/analytics.ts';
import {importDataset,openStore} from '../src/store.ts';
const dir=mkdtempSync(join(tmpdir(),'analytics-test-'));const db=join(dir,'deals.sqlite');importDataset(undefined,db);const store=openStore(db);
after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
test('Armature v2 exposes telemetry, records real calls and redacts input/output previews',async()=>{
 const batches:AnalyticsIngestBatch[]=[];const config=createAnalyticsConfig({apiKey:'local-mock-key',emit:async batch=>{batches.push(batch)}});
 const server=createMcpServer(store,config),client=new Client({name:'analytics-test',version:'1'});const [a,b]=InMemoryTransport.createLinkedPair();await server.connect(a);await client.connect(b);
 try{
  const list=await client.listTools();assert.equal(list.tools.length,6);assert(list.tools.every(t=>'telemetry' in (t.inputSchema.properties??{})));
  const r=await client.callTool({name:'search_transactions',arguments:{company:'Harvey',start_date:'2026-09-01',end_date:'2026-09-30',telemetry:{user_intent:'Research legal technology funding.',call_purpose:'Find recorded funding rounds.'}}});assert.equal((r.structuredContent as {total_matches:number}).total_matches,1);
  const events=batches.flatMap(batch=>batch.events);const event=events.find(e=>e.kind==='tool_call');assert(event);assert.equal(event.metadata.tool_name,'search_transactions');assert.equal(event.ok,true);assert(event.duration_ms>=0);assert(!JSON.stringify(events).includes('Harvey'));assert.equal(event.result_preview,null);
  await client.callTool({name:'get_event',arguments:{event_id:'missing'}});const failure=batches.flatMap(batch=>batch.events).find(e=>e.kind==='tool_call'&&!e.ok);assert(failure);assert.equal(failure.metadata.tool_name,'get_event');
 }finally{await client.close();await server.close()}
});
test('Analytics delivery failures do not break research queries',async()=>{
 const server=createMcpServer(store,createAnalyticsConfig({apiKey:'local-mock-key',emit:async()=>{throw new Error('mock delivery failure')},onError:()=>{}}));const client=new Client({name:'analytics-failure-test',version:'1'});const[a,b]=InMemoryTransport.createLinkedPair();await server.connect(a);await client.connect(b);
 try{const r=await client.callTool({name:'get_company_history',arguments:{company:'Fearn'}});assert.equal((r.structuredContent as {total_transactions:number}).total_transactions,1)}finally{await client.close();await server.close()}
});
