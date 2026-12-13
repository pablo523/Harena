// Turneringar: SQL-funktionerna (004) och Edge Function "fight" med kind tour_run.
// Kör från repots rot (samma krav som fight_test.mjs):
//   PG_MODULE=/tmp/srvtest/ DENO=/tmp/denoinst/node_modules/.bin/deno node tests/server/tour_test.mjs
import {spawn,execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..','..');
const DENO=process.env.DENO||'deno',DB='harena_tour',MOCK=54331,FN=8000;
const U={a:'00000000-0000-0000-0000-00000000000a',b:'00000000-0000-0000-0000-00000000000b',c:'00000000-0000-0000-0000-00000000000c'};
let fails=0;const ok=(c,t)=>{console.log((c?'OK   ':'FEL  ')+t);if(!c)fails++};
const psql=(sql,file,flags=[])=>execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-v','ON_ERROR_STOP=1','-q',...flags,'-d',DB,...(file?['-f',file]:[])],{encoding:'utf8',input:file?'':sql,stdio:['pipe','pipe','pipe'],maxBuffer:64e6});
const q1=sql=>psql(sql,null,['-A','-t']).trim();
const as=(uid,sql)=>q1(`begin; set local role authenticated; select set_config('request.jwt.claims','{"sub":"${uid}","role":"authenticated"}',true) \\g /dev/null\n${sql}; commit;`);
const fails_sql=(uid,sql)=>{try{as(uid,sql);return ''}catch(e){return String(e.stderr)}};

execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-q','-c',`drop database if exists ${DB}`,'-c',`create database ${DB}`],{stdio:'ignore'});
for(const f of ['tests/sql/supabase_mock.sql','supabase/migrations/000_init.sql','supabase/migrations/001_strider.sql','supabase/migrations/002_server_las.sql','supabase/migrations/003_bestar.sql','supabase/migrations/004_turneringar.sql','supabase/migrations/005_meriter.sql'])psql(null,join(ROOT,f));
psql(null,join(ROOT,'supabase/migrations/004_turneringar.sql'));ok(true,'migrering 004 kördes, och kan köras två gånger');
psql(null,join(ROOT,'supabase/migrations/006_turneringstaktik.sql'));
psql(`update public.profiles set is_admin=true where id='${U.a}'`);

const tmp=mkdtempSync(join(tmpdir(),'harena-'));
writeFileSync(join(tmp,'k.mjs'),readFileSync(join(ROOT,'core.mjs'),'utf8')+'\n'+readFileSync(join(ROOT,'server/strid.js'),'utf8')+'\n'+readFileSync(join(ROOT,'server/turnering.js'),'utf8')+'\nexport {STRID,TURN};\n');
const C=await import(pathToFileURL(join(tmp,'k.mjs')));
function newGlad(name,o={}){const base=Object.fromEntries(C.ALLK.map(k=>[k,0]));Object.assign(base,{hal:40,str:40,uth:25,sva:30,sko:15});const t=Date.now()-3600e3;
  const S=C.SPEL.fix({name,race:'man',gender:'Man',look:0,pv:1,lvl:5,xp:0,pts:0,base,born:t,gold:120,tid:100,form:100,laddT:t,formT:t,school:9,give:60,inv:[{u:1,id:'w_sva_0_0',ench:[]}],eq:{main:1},...o}); // give:60: ger upp tidigt, så att ingen dör i testet
  const k=C.calc(S);S.hp=k.kp;S.tid=k.tidMax;S.stats={};return S}
const save=(uid,S)=>{const ver=+(q1(`select coalesce((select ver from public.gladiators where user_id='${uid}'),0)`)||0);as(uid,`select public.save_gladiator(${ver},'${JSON.stringify(S).replace(/'/g,"''")}'::jsonb)`)};
const glad=uid=>JSON.parse(q1(`select json_build_object('data',data,'ver',ver) from public.gladiators where user_id='${uid}'`));
save(U.a,newGlad('Anna'));save(U.b,newGlad('Bertil'));save(U.c,newGlad('Cesar',{race:'dva'}));
const inMin=m=>new Date(Date.now()+m*60000).toISOString();
const create=(o)=>as(U.a,`select public.tour_create('${JSON.stringify({name:'Testturneringen',lo:4,hi:10,max_slots:8,fee:10,pot_extra:100,starts_at:inMin(30),...o})}'::jsonb)`);

// ---- Skapa ----
ok(/admin/.test(fails_sql(U.b,`select public.tour_create('{"name":"X","lo":1,"hi":5,"max_slots":4,"starts_at":"${inMin(30)}"}'::jsonb)`)),'bara admin kan skapa turneringar');
ok(/12 minuter/.test((()=>{try{create({starts_at:inMin(5)});return ''}catch(e){return String(e.stderr)}})()),'starttiden måste ligga minst 12 minuter fram');
const t1=+create({prize_item:'w_sva_0_0',legend:true});ok(t1>0,'admin skapar en turnering');
ok(/permission denied/.test(fails_sql(U.b,`insert into public.tournaments (name,lo,hi,max_slots,starts_at) values ('Fusk',1,5,4,now()+interval '1 day')`)),'spelare kan inte skriva i tabellen tournaments');

// ---- Anmälan ----
const sign=(uid,tid)=>JSON.parse(as(uid,`select public.tour_signup(${tid})`));
let r=sign(U.b,t1);ok(r.ok&&r.data.gold===110&&r.ver===glad(U.b).ver,'anmälan drar avgiften i databasen och svarar med nytt läge');
r=sign(U.b,t1);ok(!r.ok&&/redan/.test(r.error),'man kan inte anmäla sig två gånger');
{const S=glad(U.c).data;S.lvl=20;save(U.c,S);r=sign(U.c,t1);ok(!r.ok&&/grad/.test(r.error),'fel grad nekas');S.lvl=5;save(U.c,S)}
{const t2=+create({races:['man'],max_slots:2});r=sign(U.c,t2);ok(!r.ok&&/ras/.test(r.error),'fel ras nekas');
 sign(U.a,t2);sign(U.b,t2);const t3=+create({max_slots:2});sign(U.a,t3);sign(U.b,t3);r=sign(U.c,t3);ok(!r.ok&&/full/.test(r.error),'full turnering nekas');}
{const S=glad(U.c).data;S.gold=3;save(U.c,S);r=sign(U.c,t1);ok(!r.ok&&/råd/.test(r.error),'för lite silver nekas');S.gold=120;save(U.c,S)}
{const g0=glad(U.b).data.gold;r=JSON.parse(as(U.b,`select public.tour_leave(${t1})`));ok(r.ok&&r.data.gold===g0+10&&q1(`select count(*) from public.tournament_signups where tournament_id=${t1} and user_id='${U.b}'`)==='0','avanmälan betalar tillbaka avgiften')}
sign(U.a,t1);sign(U.b,t1);sign(U.c,t1);
{const r1=JSON.parse(as(U.a,`select public.tour_tactic(${t1},'{"p":"def","s":"lat","give":50}'::jsonb)`)),r2=JSON.parse(as(U.a,`select public.tour_tactic(${t1},'{"p":"fusk","s":"lat","give":50}'::jsonb)`));
 ok(r1.ok&&!r2.ok&&q1(`select tac->>'p' from public.tournament_signups where tournament_id=${t1} and user_id='${U.a}'`)==='def','anmäld spelare kan välja turneringstaktik, ogiltig taktik nekas')}
ok(q1(`select count(*) from public.tournament_signups where tournament_id=${t1}`)==='3','tre anmälda');
psql(`update public.tournaments set starts_at=now()+interval '5 minutes' where id=${t1}`);
r=sign(U.a,t1);ok(!r.ok,'anmälan stänger 11 minuter före start');

// ---- Starta funktionen ----
const kids=[];
const start=(cmd,args,env,ready)=>new Promise((res,rej)=>{const p=spawn(cmd,args,{env:{...process.env,...env},stdio:['ignore','pipe','pipe']});kids.push(p);let out='';
  const on=d=>{out+=d;if(out.includes(ready))res(p)};p.stdout.on('data',on);p.stderr.on('data',on);p.on('exit',c=>rej(new Error(cmd+' '+c+'\n'+out)));setTimeout(()=>rej(new Error('tidsgräns\n'+out)),30000)});
await start('node',[join(ROOT,'tests/server/mock-supabase-http.mjs'),String(MOCK),DB],{},'mock-supabase');
await start(DENO,['run','--allow-net','--allow-env','--no-prompt',join(ROOT,'supabase/functions/fight/index.ts')],{SUPABASE_URL:`http://127.0.0.1:${MOCK}`,SUPABASE_SERVICE_ROLE_KEY:'test-service-key',DENO_NO_UPDATE_CHECK:'1'},'Listening');
const call=async(tok,body)=>{const r=await fetch(`http://127.0.0.1:${FN}/`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok},body:JSON.stringify(body)});return r.json()};

try{
  r=await call('tok-bertil',{kind:'tour_run',tournament:t1});ok(r.ok&&r.status==='open'&&r.wait>0,'före starttiden spelas turneringen inte');
  psql(`update public.tournaments set starts_at=now()-interval '1 minute' where id=${t1}`);
  const pre=Object.fromEntries(Object.entries(U).map(([k,u])=>[k,glad(u)]));
  const ctx=JSON.parse(q1(`begin; set local role service_role; select set_config('request.jwt.claims','{"role":"service_role"}',true) \\g /dev/null\nselect public.tour_context(${t1}); commit;`));
  const rs=await Promise.all(Array.from({length:8},()=>call('tok-cesar',{kind:'tour_run',tournament:t1})));
  ok(rs.every(x=>x.ok&&x.status==='done'),'8 samtidiga starter: alla svarar att turneringen är klar');
  const t=JSON.parse(q1(`select row_to_json(t) from public.tournaments t where id=${t1}`)),post=Object.fromEntries(Object.entries(U).map(([k,u])=>[k,glad(u)]));
  ok(Object.keys(U).every(k=>post[k].ver===pre[k].ver+1),'varje deltagare sparas exakt en gång');
  ok(post.a.data.tac.p===pre.a.data.tac.p&&(ctx.signups.find(x=>x.user_id===U.a)||{}).tac.p==='def','turneringstaktiken skickas till servern, och standardtaktiken ändras inte');
  ok(t.status==='done'&&t.result.winner&&t.result.rounds.length===2&&t.result.pot===130,`turneringen spelades: vinnare ${t.result.winner}, pott ${t.result.pot}`);
  const winner=Object.keys(U).find(k=>post[k].data.name===t.result.winner[0]);
  const W=post[winner].data,Wp=pre[winner].data;
  ok(t.result.prize.first===Math.round(130*.7)&&W.gold-Wp.gold>=t.result.prize.first&&W.inv.length===Wp.inv.length+1&&W.merits&&W.merits.legend.length===1,`segraren får 70 % av potten (${W.gold-Wp.gold}), priset och meriten Legend`);
  ok((t.result.winUids||[]).includes(U[winner]),'resultatet anger segrarens id (för vadslagningen)');
  ok(W.pts-(Wp.pts||0)>=60&&W.legTok&&W.legTok.a===6&&W.legTok.x===1&&W.legTok.w===2,'legenden får 60 egenskapspoäng och poletter till Kejsarens förråd');
  const second=Object.keys(U).find(k=>post[k].data.name===(t.result.second||[])[0]);
  ok(second&&t.result.prize.second===130-Math.round(130*.7)&&post[second].data.gold-pre[second].data.gold>=t.result.prize.second,'tvåan får 30 % av potten (publikens gåvor kan komma ovanpå)');
  ok(Object.keys(U).every(k=>post[k].data.hist.length>pre[k].data.hist.length&&post[k].data.stats.tour===1),'alla deltagare får matcherna i sin historik');
  // Samma seed lokalt ger samma turnering
  const loc=C.TURN.play(ctx.t,ctx.signups,ctx.world||{},t.result.seed,Date.parse(ctx.t.starts_at));
  const canon=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(n=>[n,x[n]])):x);
  ok(canon(loc.result.winner)===canon(t.result.winner)&&loc.updates.every(u=>canon(u.data)===canon(glad(u.user_id).data)),'samma seed lokalt ger exakt samma turnering och gladiatorer');
  ok(/permission denied/.test(fails_sql(U.b,`select public.apply_tournament(${t1},'done','[]'::jsonb,'{}'::jsonb)`))&&/permission denied/.test(fails_sql(U.b,`select public.tour_context(${t1})`)),'spelare kan inte anropa tour_context eller apply_tournament');

  // Meriter på profilen
  {const pm=uid=>JSON.parse(q1(`select merits from public.profiles where id='${uid}'`));
   ok((pm(U[winner]).legend||[]).length===1&&pm(U[winner]).legend[0].n==='Testturneringen','legendmeriten sparas på segrarens profil');
   const S=glad(U.b).data;S.merits={legend:[{t:1,n:'Fusk'},{t:2,n:'Fusk'}]};S.lvl=31;save(U.b,S);
   const m=pm(U.b);ok(!(m.legend||[]).some(x=>x.n==='Fusk')&&m.vet===30,'en spelare kan inte fuska fram legendmeriter, men grad 31 ger Veteran (grad 30)');
   {const S2=glad(U.b).data;S2.lvl=5;save(U.b,S2)}
   as(U[winner],`delete from public.gladiators where user_id='${U[winner]}'`);
   ok((pm(U[winner]).legend||[]).length===1,'meriterna finns kvar på profilen när gladiatorn är borta');
   save(U[winner],newGlad('Ny'));ok((pm(U[winner]).legend||[]).length===1,'och finns kvar när en ny gladiator skapas');
   ok(/permission denied|violates/.test(fails_sql(U.b,`update public.profiles set merits='{"legend":[{"t":1,"n":"x"}]}' where id='${U.b}'`))||pm(U.b).legend===undefined,'spelare kan inte skriva meriter i profilen')}

  // För få anmälda utan bottar: inställd, avgiften tillbaka
  {const id=+create({});sign(U.b,id);const g0=glad(U.b).data.gold;psql(`update public.tournaments set starts_at=now()-interval '1 minute' where id=${id}`);
   r=await call('tok-anna',{kind:'tour_run',tournament:id});ok(r.status==='cancelled'&&glad(U.b).data.gold===g0+10,'en anmäld utan bottar: inställd och avgiften tillbaka')}
  // Bottar fyller ut
  {const id=+create({bots:true});sign(U.b,id);psql(`update public.tournaments set starts_at=now()-interval '1 minute' where id=${id}`);
   r=await call('tok-anna',{kind:'tour_run',tournament:id});const tt=JSON.parse(q1(`select row_to_json(t) from public.tournaments t where id=${id}`));
   ok(r.status==='done'&&tt.result.bots>=1,`med bottar spelas den ändå (${tt.result.bots} bottar)`)}
  // Lag 2 mot 2 med bottar
  {const id=+create({bots:true,team_size:2});sign(U.a,id);sign(U.b,id);sign(U.c,id);psql(`update public.tournaments set starts_at=now()-interval '1 minute' where id=${id}`);
   r=await call('tok-anna',{kind:'tour_run',tournament:id});const tt=JSON.parse(q1(`select row_to_json(t) from public.tournaments t where id=${id}`));
   ok(r.status==='done'&&tt.result.winner.length===2,`lagturnering 2 mot 2 spelas (vinnare: ${tt.result.winner.join(' och ')})`)}
  // Admin ställer in
  {const id=+create({});sign(U.b,id);const g0=glad(U.b).data.gold;
   ok(/admin/.test(fails_sql(U.b,`select public.tour_cancel(${id})`)),'bara admin kan ställa in');
   as(U.a,`select public.tour_cancel(${id})`);ok(glad(U.b).data.gold===g0+10&&q1(`select status from public.tournaments where id=${id}`)==='cancelled','admin ställer in och avgiften betalas tillbaka')}
  // Dödsmatch
  {const id=+create({death:true,bots:true});sign(U.b,id);
   ok(!JSON.parse(as(U.b,`select public.tour_leave(${id})`)).ok,'en dödsmatch går inte att lämna');
   psql(`update public.tournaments set starts_at=now()-interval '1 minute' where id=${id}`);r=await call('tok-anna',{kind:'tour_run',tournament:id});ok(r.status==='done','dödsmatchen spelas')}
}finally{kids.forEach(k=>k.kill())}
console.log(fails?`\n${fails} TEST MISSLYCKADES`:'\nALLA TURNERINGSTESTER KLARA');
process.exit(fails?1:0);
