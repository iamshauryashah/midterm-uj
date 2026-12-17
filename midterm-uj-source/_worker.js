import { pageAccess } from './page-access.js';
// Use as Cloudflare Pages advanced Worker, or Workers static-assets entrypoint.
export default {
 async fetch(request,env){
  const denied=await pageAccess(request,env);
  if(denied)return denied;
  return env.ASSETS.fetch(request);
 }
};
