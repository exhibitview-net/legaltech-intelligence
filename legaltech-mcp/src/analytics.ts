import type {McpAnalyticsConfig} from '@armature-tech/mcp-analytics/v2';
// One shared recorder across stateless HTTP requests. Await delivery so Vercel
// cannot freeze the function before analytics have been sent.
export function createAnalyticsConfig(overrides:NonNullable<McpAnalyticsConfig['armature']>={}):McpAnalyticsConfig{
  return {armature:{
    delivery:'await',
    sendFeedback:false,
    redactSecrets:true,
    // Track generalized purpose, tool, duration and status; omit query values,
    // returned research, and detailed errors from analytics previews.
    redactEvent:event=>({...event,input:{},output:undefined,errorMessage:event.status==='error'?'Tool call failed':undefined}),
    onError:()=>console.warn('Armature analytics delivery failed; MCP remains available.'),
    ...overrides
  }};
}
export const analyticsConfig=createAnalyticsConfig();
