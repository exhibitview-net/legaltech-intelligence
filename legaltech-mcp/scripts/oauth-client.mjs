// Creates a pre-registered (confidential) OAuth client for /mcp/oauth: a fixed client id and secret for platforms
// that cannot use dynamic client registration, such as a Zapier integration built with OAuth v2.
//
// Why a script and not a Worker endpoint: dynamically registered clients expire after 90 days (the library default),
// which would break a platform that stores one client id for good. An admin endpoint in the Worker would be a new
// thing to attack. This script only prints the record; you write it to KV yourself with wrangler, so nothing
// changes in the deployed Worker.
//
// The record mirrors what @cloudflare/workers-oauth-provider 1.5.0 writes in OAuthHelpers.createClient(): key
// `client:<id>`, the secret stored only as a SHA-256 hex hash, no expiry. test/oauth.test.ts signs in with a record
// built here, so a library upgrade that changes the format fails the tests instead of failing in production.
//
// Usage:
//   node scripts/oauth-client.mjs --name "Zapier" --redirect https://zapier.com/dashboard/auth/oauth/return/App123CLIAPI/
// Then run the wrangler command it prints, and paste the client id and secret into the platform's form.
// The secret is shown once and is not stored anywhere in plain text. To remove the client, run the delete command it prints.
import {pathToFileURL} from 'node:url';

const ALPHABET='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function randomString(length){
  const values=crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values,v=>ALPHABET[v%64]).join('');
}
async function sha256Hex(text){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}

export async function buildClientRecord({name,redirectUris,authMethod='client_secret_post'}){
  if(!Array.isArray(redirectUris)||!redirectUris.length)throw new Error('At least one --redirect URI is needed.');
  for(const uri of redirectUris){
    let u;try{u=new URL(uri);}catch{throw new Error(`Not a URL: ${uri}`);}
    if(u.protocol!=='https:')throw new Error(`Redirect URIs must use https: ${uri}`);
    if(u.hash)throw new Error(`Redirect URIs cannot have a fragment: ${uri}`);
  }
  if(!['client_secret_post','client_secret_basic'].includes(authMethod))throw new Error('authMethod must be client_secret_post or client_secret_basic.');
  const clientId=randomString(16),clientSecret=randomString(32);
  // No authMethodExplicit flag, matching createClient() without an explicit method: the token endpoint then accepts
  // the secret either in the POST body or as HTTP Basic, whichever the platform sends.
  const record={
    clientId,
    redirectUris,
    clientName:name||undefined,
    grantTypes:['authorization_code','refresh_token'],
    responseTypes:['code'],
    registrationDate:Math.floor(Date.now()/1000),
    tokenEndpointAuthMethod:authMethod,
    clientSecret:await sha256Hex(clientSecret)
  };
  return {clientId,clientSecret,key:`client:${clientId}`,value:JSON.stringify(record)};
}

const shellQuote=s=>`'${s.replace(/'/g,`'\\''`)}'`;

async function main(argv){
  const redirectUris=[];let name='';
  for(let i=0;i<argv.length;i++){
    if(argv[i]==='--redirect')redirectUris.push(argv[++i]);
    else if(argv[i]==='--name')name=argv[++i]??'';
    else throw new Error(`Unknown option ${argv[i]}. Use --name "<platform>" and one or more --redirect <https URI>.`);
  }
  const {clientId,clientSecret,key,value}=await buildClientRecord({name,redirectUris});
  console.log('Client ID:     '+clientId);
  console.log('Client secret: '+clientSecret+'   (shown once; paste it into the platform, do not commit it)');
  console.log('\nWrite it to the production KV namespace (run from legaltech-mcp/):');
  console.log(`npx wrangler kv key put --binding OAUTH_KV --remote ${shellQuote(key)} ${shellQuote(value)}`);
  console.log('\nTo remove this client later:');
  console.log(`npx wrangler kv key delete --binding OAUTH_KV --remote ${shellQuote(key)}`);
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
  main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exit(1);});
}
