/* Edge Function "fight": tar emot anropet, kontrollerar spelaren och kör STRID.run.
   Serverns nyckel (SUPABASE_SERVICE_ROLE_KEY) finns bara här på servern och
   sätts automatiskt av Supabase. Den skickas aldrig till webbläsaren. */
const SB_URL=Deno.env.get('SUPABASE_URL'),SERVICE=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{...CORS,'Content-Type':'application/json'}});
async function rest(path,opt={}){
  const r=await fetch(SB_URL+path,{...opt,headers:{apikey:SERVICE,Authorization:'Bearer '+SERVICE,'Content-Type':'application/json'}});
  const t=await r.text();if(!r.ok)throw new Error(path+' '+r.status+' '+t);return t?JSON.parse(t):null;
}
const DB={
  async context(uid,rid){return rest('/rest/v1/rpc/fight_context',{method:'POST',body:JSON.stringify({p_uid:uid,p_request_id:rid})})},
  async glad(uid){const r=await rest(`/rest/v1/gladiators?user_id=eq.${uid}&select=user_id,name,data`);return r&&r[0]||null},
  // Försvararens notis. Med migrering 019 sparar databasen försvaret i gladiatorn direkt.
  async notice(n){try{return await rest('/rest/v1/rpc/defense_notice',{method:'POST',body:JSON.stringify({p_uid:n.user_id,p_from:n.from_user||null,p_text:String(n.text).slice(0,500),p_report:String(n.report||'').slice(0,200000),p_won:!!n.won})})}
    catch(e){return DB.notice0(n)}},
  async notice0(n){return rest('/rest/v1/notices',{method:'POST',body:JSON.stringify({user_id:n.user_id,from_user:n.from_user||null,kind:'defense',text:String(n.text).slice(0,500),report:String(n.report||'').slice(0,200000),won:!!n.won})})},
  async tgGet(id){const r=await rest(`/rest/v1/team_games?id=eq.${id}&select=id,host,name,settings,slots,status,result,report`);return r&&r[0]||null},
  async applyTeam(id,rep,res){return rest('/rest/v1/rpc/apply_team',{method:'POST',body:JSON.stringify({p_gid:id,p_report:rep,p_result:res})})},
  async clanContext(cid){return rest('/rest/v1/rpc/clan_context',{method:'POST',body:JSON.stringify({p_cid:cid})})},
  async clanApply(cid,uid,ops){return rest('/rest/v1/rpc/clan_apply',{method:'POST',body:JSON.stringify({p_cid:cid,p_uid:uid,p_ops:ops})})},
  async tourContext(id){return rest('/rest/v1/rpc/tour_context',{method:'POST',body:JSON.stringify({p_tid:id})})},
  async applyTour(a){return rest('/rest/v1/rpc/apply_tournament',{method:'POST',body:JSON.stringify({p_tid:a.id,p_status:a.status,p_updates:a.updates,p_result:a.result})})},
  async apply(a){if(!a.fight)return rest('/rest/v1/rpc/apply_action',{method:'POST',body:JSON.stringify({p_uid:a.uid,p_request_id:a.request_id,p_kind:a.kind,p_expected_ver:a.expected_ver,p_data:a.data,p_response:a.response,p_build:a.build?a.build.b:null,p_share:a.build?a.build.share:null})});
    return rest('/rest/v1/rpc/apply_fight',{method:'POST',body:JSON.stringify({p_uid:a.uid,p_request_id:a.request_id,p_kind:a.kind,p_seed:a.seed,p_expected_ver:a.expected_ver,p_data:a.data,p_fight:a.fight,p_response:a.response})})}
};
// Vem är spelaren? Avgörs av Supabase Auth utifrån spelarens token, aldrig av något klienten skriver.
async function userId(req){
  const tok=(req.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');if(!tok)return null;
  const r=await fetch(SB_URL+'/auth/v1/user',{headers:{apikey:SERVICE,Authorization:'Bearer '+tok}});
  if(!r.ok)return null;const u=await r.json();return u&&typeof u.id==='string'&&/^[0-9a-f-]{36}$/i.test(u.id)?u.id:null;
}
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:CORS});
  if(req.method!=='POST')return reply({ok:false,error:'Fel metod.'},405);
  const uid=await userId(req);if(!uid)return reply({ok:false,error:'Inte inloggad.'},401);
  let body;try{body=await req.json()}catch(e){return reply({ok:false,error:'Ogiltig begäran.'},400)}
  const seed=crypto.getRandomValues(new Uint32Array(1))[0];
  try{
    if(body&&body.kind==='act')return reply(await STRID.act({uid,body,db:DB,nowMs:Date.now(),seed}));
    if(body&&body.kind==='cmon_start')return reply(await KLAN.monStart({uid,body,db:DB,nowMs:Date.now(),seed}));
    if(body&&body.kind==='tg_run')return reply(await LAG.run({uid,body,db:DB,nowMs:Date.now(),seed}));
    if(body&&body.kind==='tour_run')return reply(await TURN.run({body,db:DB,nowMs:Date.now(),seed}));
    return reply(await STRID.run({uid,body,db:DB,nowMs:Date.now(),seed}))}
  catch(e){console.error(e);return reply({ok:false,error:'Serverfel. Försök igen.'},500)}
});
