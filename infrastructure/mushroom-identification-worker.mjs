/**
 * VeraSetas mushroom recognition proxy for Cloudflare Workers.
 *
 * Required secrets: MUSHROOM_API_KEY
 * Required vars: MUSHROOM_API_URL (endpoint taken from your Kindwise admin account)
 * Required KV binding: QUOTA (used to prevent unbounded billable usage)
 *
 * Client sends { images: [base64 JPEG], latitude, longitude, language }.
 * Returns { suggestions: [{ name, probability }] }.
 * DO NOT deploy without a working quota namespace and API key.
 */
const MAX_BODY=6_000_000;
const MAX_DAILY_TOTAL=30;
const ORIGIN='https://txutix-hash.github.io';
function reply(data,status=200,origin=ORIGIN){
 return new Response(JSON.stringify(data),{status,headers:{
  'Content-Type':'application/json;charset=utf-8','Cache-Control':'no-store',
  'Access-Control-Allow-Origin':origin,'Vary':'Origin'
 }});
}
async function request(req,env){
 const origin=req.headers.get('Origin');
 if(origin!==ORIGIN)return reply({error:'Origen no autorizado'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{
  'Access-Control-Allow-Origin':ORIGIN,
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Access-Control-Allow-Headers':'Content-Type',
  'Access-Control-Max-Age':'3600'
 }});
 if(req.method!=='POST')return reply({error:'Método no permitido'},405);
 if(!env.MUSHROOM_API_KEY||!env.MUSHROOM_API_URL||!env.QUOTA)return reply({error:'Servidor de identificación sin configurar'},503);
 const url=new URL(env.MUSHROOM_API_URL);
 if(url.protocol!=='https:'||!/(^|\.)kindwise\.com$|(^|\.)mushroom\.id$/.test(url.hostname))return reply({error:'Proveedor no autorizado'},503);
 const length=Number(req.headers.get('Content-Length')||0);
 if(length>MAX_BODY)return reply({error:'Demasiadas imágenes'},413);
 let payload;try{
  const input=await req.text();
  if(input.length>MAX_BODY)return reply({error:'Solicitud demasiado grande'},413);
  payload=JSON.parse(input);
 }catch{return reply({error:'Solicitud inválida'},400)}
 if(!Array.isArray(payload.images)||payload.images.length<1||payload.images.length>5||
    payload.images.some(x=>typeof x!=='string'||x.length>1_800_000||!/^[A-Za-z0-9+/=]+$/.test(x)))
   return reply({error:'Se requieren entre 1 y 5 imágenes JPEG'},400);
 const lat=Number(payload.latitude),lon=Number(payload.longitude);
 if((payload.latitude!==null&&(!Number.isFinite(lat)||Math.abs(lat)>90))||
    (payload.longitude!==null&&(!Number.isFinite(lon)||Math.abs(lon)>180)))
   return reply({error:'Coordenadas inválidas'},400);
 // Quota is required; fail closed if KV is unavailable. KV isn't transactional:
 // for a production deployment use Durable Objects or a dedicated API gateway.
 const ip=req.headers.get('CF-Connecting-IP')||'unknown';
 const encoder=new TextEncoder();
 const hash=await crypto.subtle.digest('SHA-256',encoder.encode(ip));
 const token=[...new Uint8Array(hash)].slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('');
 const day=new Date().toISOString().slice(0,10),key='id:'+day+':'+token,globalKey='all:'+day;
 try{
  const used=Number(await env.QUOTA.get(key)||0);
  const globalUsed=Number(await env.QUOTA.get(globalKey)||0);
  if(used>=5||globalUsed>=MAX_DAILY_TOTAL)return reply({error:'Se alcanzó el límite diario de identificaciones'},429);
  await env.QUOTA.put(key,String(used+1),{expirationTtl:172800});
  await env.QUOTA.put(globalKey,String(globalUsed+1),{expirationTtl:172800});
 }catch{return reply({error:'Limitador no disponible'},503)}
 const body={
  images:payload.images,
  latitude:payload.latitude,
  longitude:payload.longitude,
  similar_images:false
 };
 try{
  const res=await fetch(url.toString(),{
   method:'POST',headers:{'Content-Type':'application/json','Api-Key':env.MUSHROOM_API_KEY},
   body:JSON.stringify(body),signal:AbortSignal.timeout(18000)
  });
  if(!res.ok)return reply({error:'Proveedor de identificación no disponible'},502);
  const remote=await res.json();
  const candidates=remote?.result?.classification?.suggestions;
  if(!Array.isArray(candidates))return reply({error:'Respuesta no reconocida del proveedor'},502);
  const suggestions=candidates.slice(0,5).map(x=>({
   name:String(x.name||'').slice(0,120),probability:Number(x.probability)
  })).filter(x=>x.name&&Number.isFinite(x.probability)&&x.probability>=0&&x.probability<=1);
  return reply({suggestions});
 }catch{return reply({error:'No se pudo completar la identificación'},502)}
}
export default {fetch:request};
