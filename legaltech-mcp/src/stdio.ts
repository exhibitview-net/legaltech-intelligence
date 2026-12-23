import {serveStdio} from '@modelcontextprotocol/server/stdio';
import {openStore} from './store.ts';
import {createMcpServer} from './mcp.ts';
const store=openStore();
serveStdio(()=>createMcpServer(store));
process.on('exit',()=>store.close());
