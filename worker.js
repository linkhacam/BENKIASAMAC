/**
 * Beyond the Desert — Cloudflare Worker
 * Bindings required:
 *   GITHUB_TOKEN (Secret): fine-grained PAT with Contents: Read and write on BENKIASAMAC
 *   ADMIN_EMAIL (Variable): benkiasamac@gmail.com
 *   ADMIN_PASSWORD_HASH (Secret): PBKDF2 hash in format saltHex:hashHex
 *   SESSION_SECRET (Secret): random long secret
 *   GITHUB_OWNER (Variable): linkhacam
 *   GITHUB_REPO (Variable): BENKIASAMAC
 *   GITHUB_BRANCH (Variable): main
 *   SITE_ORIGIN (Variable): https://linkhacam.github.io
 */
const cors = (origin, env) => ({
  "Access-Control-Allow-Origin": env.SITE_ORIGIN || "https://linkhacam.github.io",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin"
});
const json = (obj,status=200,headers={}) => new Response(JSON.stringify(obj),{status,headers:{"Content-Type":"application/json; charset=utf-8",...headers}});
const enc = new TextEncoder();
function hex(bytes){return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,"0")).join("")}
function unhex(s){return new Uint8Array((s.match(/.{1,2}/g)||[]).map(x=>parseInt(x,16)))}
async function passwordOK(password,stored){try{const [saltHex,hashHex]=stored.split(":");const key=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:unhex(saltHex),iterations:310000,hash:"SHA-256"},key,256);const a=enc.encode(hex(bits)),b=enc.encode(hashHex);if(a.length!==b.length)return false;return crypto.subtle.timingSafeEqual?crypto.subtle.timingSafeEqual(a,b):a.every((v,i)=>v===b[i]);}catch{return false}}
async function sign(payload,secret){const body=btoa(String.fromCharCode(...enc.encode(JSON.stringify(payload)))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const sig=hex(await crypto.subtle.sign("HMAC",key,enc.encode(body)));return body+"."+sig}
async function verify(token,secret){try{const [body,sig]=token.split(".");const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const expected=hex(await crypto.subtle.sign("HMAC",key,enc.encode(body)));if(sig!==expected)return null;const raw=atob(body.replace(/-/g,"+").replace(/_/g,"/"));const p=JSON.parse(decodeURIComponent([...raw].map(c=>"%"+c.charCodeAt(0).toString(16).padStart(2,"0")).join("")));return p.exp>Date.now()?p:null}catch{return null}}
async function gh(env,path,method="GET",body){const url="https://api.github.com/repos/"+env.GITHUB_OWNER+"/"+env.GITHUB_REPO+"/contents/"+path;const r=await fetch(url,{method,headers:{"Authorization":"Bearer "+env.GITHUB_TOKEN,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"BeyondTheDesert-Admin","Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||"GitHub API error "+r.status);return j}
async function getFile(env,path){try{return await gh(env,path)}catch(e){if(String(e.message).includes("Not Found"))return null;throw e}}
async function handle(req,env){const origin=req.headers.get("Origin");if(origin && origin!==(env.SITE_ORIGIN||"https://linkhacam.github.io"))return json({error:"Origin không được phép"},403,cors(origin,env));if(req.method==="OPTIONS")return new Response(null,{headers:cors(origin,env)});if(req.method!=="POST")return json({error:"Method not allowed"},405,cors(origin,env));const headers=cors(origin,env);const url=new URL(req.url);let body={};try{body=await req.json()}catch{return json({error:"JSON không hợp lệ"},400,headers)}
if(url.pathname==="/login"){if(String(body.email||"").toLowerCase()!==String(env.ADMIN_EMAIL||"").toLowerCase()||!await passwordOK(String(body.password||""),env.ADMIN_PASSWORD_HASH||""))return json({error:"Email hoặc mật khẩu không đúng"},401,headers);const token=await sign({sub:env.ADMIN_EMAIL,exp:Date.now()+8*60*60*1000},env.SESSION_SECRET);return json({token,expiresIn:28800},200,headers)}
const auth=(req.headers.get("Authorization")||"").replace(/^Bearer /,"");const session=await verify(auth,env.SESSION_SECRET||"");if(!session||session.sub!==env.ADMIN_EMAIL)return json({error:"Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại."},401,headers);
if(url.pathname==="/me")return json({email:env.ADMIN_EMAIL},200,headers);
if(url.pathname==="/publish"){const data=body.data;if(!data||typeof data!=="object"||!data.hero||!Array.isArray(data.characters)||!Array.isArray(data.creatures)||!Array.isArray(data.history))return json({error:"Cấu trúc dữ liệu không hợp lệ"},400,headers);const path="site-data.json";const old=await getFile(env,path);const content=btoa(unescape(encodeURIComponent(JSON.stringify(data,null,2))));const result=await gh(env,path,"PUT",{message:"Publish Beyond the Desert content",content,branch:env.GITHUB_BRANCH||"main",...(old?.sha?{sha:old.sha}:{})});return json({commit:result.commit?.sha||null},200,headers)}
if(url.pathname==="/versions"){const r=await fetch("https://api.github.com/repos/"+env.GITHUB_OWNER+"/"+env.GITHUB_REPO+"/commits?path=site-data.json&per_page=10",{headers:{"Authorization":"Bearer "+env.GITHUB_TOKEN,"Accept":"application/vnd.github+json","User-Agent":"BeyondTheDesert-Admin"}});const j=await r.json();if(!r.ok)return json({error:j.message||"Không tải được lịch sử"},r.status,headers);return json({versions:j.map(x=>({sha:x.sha,message:x.commit.message,date:x.commit.author?.date}))},200,headers)}
return json({error:"Không tìm thấy endpoint"},404,headers)}
export default {async fetch(req,env){try{return await handle(req,env)}catch(e){return json({error:e.message||"Lỗi máy chủ"},500,{"Access-Control-Allow-Origin":env.SITE_ORIGIN||"https://linkhacam.github.io","Access-Control-Allow-Headers":"Content-Type, Authorization"})}}};