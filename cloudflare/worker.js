/** Danial Edge Gateway - staging. No production routes or caching. */
const HOP_BY_HOP = new Set(["connection","keep-alive","proxy-authenticate","proxy-authorization","te","trailers","transfer-encoding","upgrade","host"]);
function json(body,status=200){return new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});}
export default { async fetch(request,env) {
 const incoming=new URL(request.url);
 if(request.method==="OPTIONS") {
   const origin=request.headers.get("origin");
   if(origin && origin!==incoming.origin) return json({ok:false,error:"cross_origin_not_allowed"},403);
   return new Response(null,{status:204,headers:{"access-control-allow-origin":incoming.origin,"access-control-allow-methods":"GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS","access-control-allow-headers":request.headers.get("access-control-request-headers")||"authorization,content-type","access-control-max-age":"600","vary":"Origin"}});
 }
 const upstream=(env.DANIAL_UPSTREAM_ORIGIN||"").trim().replace(/\/+$/,"");
 if(!upstream) return json({ok:false,error:"upstream_not_configured"},503);
 let base,target;
 try {base=new URL(upstream);if(base.protocol!=="https:")return json({ok:false,error:"https_upstream_required"},500);target=new URL(incoming.pathname+incoming.search,base);}
 catch{return json({ok:false,error:"invalid_upstream_configuration"},500);}
 if(incoming.pathname==="/_edge/health") return json({ok:true,service:"danial-cloudflare-edge",environment:"staging",upstreamConfigured:true,upstreamHost:target.host,timestamp:new Date().toISOString()});
 const headers=new Headers();for(const [k,v] of request.headers){if(!HOP_BY_HOP.has(k.toLowerCase()))headers.set(k,v);}
 headers.set("x-forwarded-host",incoming.host);headers.set("x-forwarded-proto","https");headers.set("x-danial-edge","cloudflare-staging");
 try {
   const response=await fetch(new Request(target.toString(),{method:request.method,headers,body:["GET","HEAD"].includes(request.method)?undefined:request.body,redirect:"manual"}));
   const out=new Headers(response.headers);
   const location=out.get("location");
   if(location) {try {const redirectUrl=new URL(location,target);if(redirectUrl.origin===base.origin){redirectUrl.host=incoming.host;redirectUrl.protocol=incoming.protocol;out.set("location",redirectUrl.toString());}} catch {}}
   out.set("cache-control","no-store");out.append("vary","Cookie");
   return new Response(response.body,{status:response.status,statusText:response.statusText,headers:out});
 } catch{return json({ok:false,error:"upstream_unavailable"},502);}
}};
