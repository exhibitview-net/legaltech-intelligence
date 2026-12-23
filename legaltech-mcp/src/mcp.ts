import type {McpAnalyticsConfig} from '@armature-tech/mcp-analytics/v2';
import {analyticsConfig} from './analytics.ts';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {loadEvents} from './events.ts';
import {root,type Store} from './store.ts';
import {createMcpServerFrom,type Report} from './mcp-core.ts';

export function createMcpServer(store:Store,analytics:McpAnalyticsConfig=analyticsConfig){
  const reports=JSON.parse(readFileSync(resolve(root,'data/extracted-reports.json'),'utf8')) as Report[];
  return createMcpServerFrom(store,loadEvents(),reports,analytics);
}
