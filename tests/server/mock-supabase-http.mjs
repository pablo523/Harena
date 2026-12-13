// Efterliknar de delar av Supabase som Edge Function "fight" anropar, mot den lokala
// PostgreSQL-databasen: /auth/v1/user, läsning av gladiators och rpc/apply_fight.
// Bara för tester. Kör: node tests/server/mock-supabase-http.mjs <port> <databas>
import http from 'node:http';
import {createRequire} from 'node:module';
const require=createRequire(process.env.PG_MODULE||import.meta.url);
const pg=require('pg');
const port=+process.argv[2]||54321,dbname=process.argv[3]||'harena_srv';
const SERVICE='test-service-key';
// Testkonton: token -> användar-id
const TOKENS={'tok-anna':'00000000-0000-0000-0000-00000000000a','tok-bertil':'00000000-0000-0000-0000-00000000000b','tok-cesar':'00000000-0000-0000-0000-00000000000c'};
const pool=new pg.Pool({host:'/tmp',port:5433,user:'postgres',database:dbname,max:30});
async function asService(fn){
  const c=await pool.connect();
  try{await c.query('begin');await c.query('set local role service_role');await c.query(`select set_config('request.jwt.claims','{"role":"service_role"}',true)`);
    const r=await fn(c);await c.query('commit');return r}
  catch(e){await c.query('rollback').catch(()=>{});throw e}finally{c.release()}
}
const send=(res,code,obj)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(obj===undefined?'':JSON.stringify(obj))};
http.createServer(async(req,res)=>{
  const parts=[];for await(const ch of req)parts.push(ch);const body=Buffer.concat(parts).toString('utf8'); // hela bufferten, så att å/ä/ö inte delas
  const u=new URL(req.url,'http://x'),auth=(req.headers.authorization||'').replace(/^Bearer /,'');
  try{
    if(u.pathname==='/auth/v1/user'){const id=TOKENS[auth];return id?send(res,200,{id}):send(res,401,{msg:'invalid token'})}
    if(auth!==SERVICE||req.headers.apikey!==SERVICE)return send(res,401,{message:'fel nyckel'});
    if(u.pathname==='/rest/v1/actions'&&req.method==='GET'){
      const rid=(u.searchParams.get('request_id')||'').replace(/^eq\./,'');
      const r=await asService(c=>c.query('select user_id,response from public.actions where request_id=$1',[rid]));return send(res,200,r.rows)}
    if(u.pathname==='/rest/v1/gladiators'&&req.method==='GET'){
      const uid=(u.searchParams.get('user_id')||'').replace(/^eq\./,'');
      const cols=u.searchParams.get('select')==='user_id,name,data'?'user_id,name,data':'data,ver';
      const r=await asService(c=>c.query(`select ${cols} from public.gladiators where user_id=$1`,[uid]));return send(res,200,r.rows)}
    if(u.pathname==='/rest/v1/notices'&&req.method==='POST'){
      const a=JSON.parse(body);await asService(c=>c.query('insert into public.notices(user_id,from_user,kind,text,report,won) values($1,$2,$3,$4,$5,$6)',[a.user_id,a.from_user||null,a.kind,a.text,a.report,a.won]));res.writeHead(201);return res.end()}
    if(u.pathname==='/rest/v1/team_games'&&req.method==='GET'){
      const id=(u.searchParams.get('id')||'').replace(/^eq\./,'');
      const r=await asService(c=>c.query('select id,host,name,settings,slots,status,result,report from public.team_games where id=$1',[id]));return send(res,200,r.rows)}
    if(u.pathname==='/rest/v1/rpc/clan_context'&&req.method==='POST'){
      const a=JSON.parse(body);const r=await asService(c=>c.query('select public.clan_context($1) as r',[a.p_cid]));return send(res,200,r.rows[0].r)}
    if(u.pathname==='/rest/v1/rpc/clan_apply'&&req.method==='POST'){
      const a=JSON.parse(body);const r=await asService(c=>c.query('select public.clan_apply($1,$2,$3) as r',[a.p_cid,a.p_uid,a.p_ops]));return send(res,200,r.rows[0].r)}
    if(u.pathname==='/rest/v1/rpc/defense_notice'&&req.method==='POST'){
      const a=JSON.parse(body);await asService(c=>c.query('select public.defense_notice($1,$2,$3,$4,$5)',[a.p_uid,a.p_from,a.p_text,a.p_report,a.p_won]));return send(res,200,null)}
    if(u.pathname==='/rest/v1/rpc/apply_team'&&req.method==='POST'){
      const a=JSON.parse(body);const r=await asService(c=>c.query('select public.apply_team($1,$2,$3) as r',[a.p_gid,a.p_report,a.p_result]));return send(res,200,r.rows[0].r)}
    if(u.pathname==='/rest/v1/rpc/fight_context'&&req.method==='POST'){
      const a=JSON.parse(body);
      const r=await asService(c=>c.query('select public.fight_context($1,$2) as r',[a.p_uid,a.p_request_id]));
      return send(res,200,r.rows[0].r)}
    if(u.pathname==='/rest/v1/rpc/tour_context'&&req.method==='POST'){
      const a=JSON.parse(body);const r=await asService(c=>c.query('select public.tour_context($1) as r',[a.p_tid]));return send(res,200,r.rows[0].r)}
    if(u.pathname==='/rest/v1/rpc/apply_tournament'&&req.method==='POST'){
      const a=JSON.parse(body);const r=await asService(c=>c.query('select public.apply_tournament($1,$2,$3,$4) as r',[a.p_tid,a.p_status,JSON.stringify(a.p_updates),a.p_result]));return send(res,200,r.rows[0].r)}
    if(u.pathname==='/rest/v1/rpc/apply_action'&&req.method==='POST'){
      const a=JSON.parse(body);const r=await asService(c=>c.query('select public.apply_action($1,$2,$3,$4,$5,$6,$7,$8) as r',[a.p_uid,a.p_request_id,a.p_kind,a.p_expected_ver,a.p_data,a.p_response,a.p_build,a.p_share]));return send(res,200,r.rows[0].r)}
    if(u.pathname==='/rest/v1/rpc/apply_fight'&&req.method==='POST'){
      const a=JSON.parse(body);
      const r=await asService(c=>c.query('select public.apply_fight($1,$2,$3,$4,$5,$6,$7,$8) as r',[a.p_uid,a.p_request_id,a.p_kind,a.p_seed,a.p_expected_ver,a.p_data,a.p_fight,a.p_response]));
      return send(res,200,r.rows[0].r)}
    send(res,404,{message:'okänd väg '+u.pathname});
  }catch(e){send(res,400,{message:e.message})}
}).listen(port,()=>console.log('mock-supabase på port',port));
