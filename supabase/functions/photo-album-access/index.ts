// Server-only shared-password access. No privileged key is delivered to the browser.
const base = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const origins = new Set(["https://www.eliasmespinosa.com","https://eliasmespinosa.com"]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const tokenPattern = /^[0-9a-f]{64}$/;
const photoPageSize = 50;
const urlLifetime = 600;

async function serverRequest(path: string, opts: RequestInit = {}) {
  const response = await fetch(base+path, {
    ...opts,
    headers: {apikey:serviceKey, Authorization:"Bearer "+serviceKey, "Content-Type":"application/json", ...opts.headers},
  });
  if(!response.ok) throw new Error("Upstream request failed");
  return await response.json();
}
function rpc(name: string, payload: Record<string,unknown>) {
  return serverRequest("/rest/v1/rpc/"+name,{method:"POST",body:JSON.stringify(payload)});
}
function passwordValid(password: unknown): password is string {
  return typeof password==="string" && password.length>=8 && new TextEncoder().encode(password).length<=72;
}
async function authorizedAdmin(req: Request) {
  const auth = req.headers.get("authorization");
  if(!auth?.startsWith("Bearer ")) return false;
  try {
    // Auth verifies the visitor's bearer token; then the existing administrator allow-list is checked.
    const user = await serverRequest("/auth/v1/user",{headers:{Authorization:auth}});
    if(!user?.id || !uuid.test(user.id)) return false;
    const rows = await serverRequest("/rest/v1/photo_admins?select=user_id&user_id=eq."+encodeURIComponent(user.id)+"&limit=1");
    return Array.isArray(rows) && rows.length===1;
  } catch { return false; }
}
async function signPhoto(photo: Record<string,any>, album: string) {
  const path = typeof photo.path==="string" ? photo.path : "";
  // Defensive path scoping in addition to the album-ID database filter.
  if(!path.startsWith(album+"/") || path.split("/").some(part=>part===".."||part===".")) return null;
  try {
    const result=await serverRequest("/storage/v1/object/sign/photography/"+path.split("/").map(encodeURIComponent).join("/"), {
      method:"POST",body:JSON.stringify({expiresIn:urlLifetime}),
    });
    if(typeof result.signedURL!=="string" || !result.signedURL.startsWith("/object/sign/photography/")) return null;
    return {id:photo.id,caption:photo.caption,position:photo.position,src:base+"/storage/v1"+result.signedURL,expiresAt:Date.now()+(urlLifetime-30)*1000};
  }catch { return null; }
}
Deno.serve(async (req: Request) => {
  const origin=req.headers.get("origin");
  const cors: Record<string,string> = {
    "Access-Control-Allow-Origin":origin&&origins.has(origin)?origin:"https://www.eliasmespinosa.com",
    "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info, prefer",
    "Access-Control-Allow-Methods":"POST, OPTIONS",
    "Vary":"Origin",
    "Cache-Control":"no-store",
    "Content-Type":"application/json",
  };
  const reply=(data:Record<string,unknown>,status=200)=>new Response(JSON.stringify(data),{status,headers:cors});
  if(origin&&!origins.has(origin)) return reply({status:"forbidden"},403);
  if(req.method==="OPTIONS") return new Response(null,{status:204,headers:cors});
  if(req.method!=="POST") return reply({status:"bad_request"},405);
  try {
    const raw=await req.text();
    if(raw.length>16000) return reply({status:"bad_request"},413);
    const body=JSON.parse(raw);
    if(!body || typeof body.album!=="string" || !uuid.test(body.album)) return reply({status:"bad_request"},400);
    const album=body.album.toLowerCase();
    if(body.action==="set_password"){
      if(!await authorizedAdmin(req)) return reply({status:"forbidden"},403);
      if(body.password!==null&&!passwordValid(body.password)) return reply({status:"invalid_password"});
      const saved=await rpc("photo_set_album_password",{p_album:album,p_password:body.password});
      return reply({status:saved?"ok":"unavailable"});
    }
    if(body.action==="unlock"){
      if(!passwordValid(body.password)) return reply({status:"invalid"});
      const unlocked=await rpc("photo_unlock_album",{p_album:album,p_password:body.password});
      return reply(unlocked);
    }
    if(body.action==="photos"||body.action==="image"){
      if(typeof body.token!=="string"||!tokenPattern.test(body.token)) return reply({status:"locked"});
      if(!await rpc("photo_validate_album_session",{p_album:album,p_token:body.token})) return reply({status:"locked"});
      const query="/rest/v1/photo_images?select=id,path,caption,position&project_id=eq."+album;
      if(body.action==="image"){
        if(typeof body.photo!=="string"||!uuid.test(body.photo)) return reply({status:"bad_request"},400);
        const rows=await serverRequest(query+"&id=eq."+body.photo+"&limit=1");
        const signed=rows[0]?await signPhoto(rows[0],album):null;
        return reply(signed?{status:"ok",photo:signed}:{status:"unavailable"});
      }
      const offset=Number(body.offset??0);
      if(!Number.isSafeInteger(offset)||offset<0||offset>100000) return reply({status:"bad_request"},400);
      const rows=await serverRequest(query+"&order=position.asc,id.asc&limit="+photoPageSize+"&offset="+offset);
      const photos=[];
      for(let j=0;j<rows.length;j+=8){
        const batch=await Promise.all(rows.slice(j,j+8).map((row:Record<string,any>)=>signPhoto(row,album)));
        photos.push(...batch.filter(Boolean));
      }
      return reply({status:"ok",photos,nextOffset:rows.length===photoPageSize?offset+photoPageSize:null});
    }
    return reply({status:"bad_request"},400);
  }catch { return reply({status:"unavailable"},500); }
});
