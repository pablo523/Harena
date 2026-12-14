// Fas 3: testar Edge Function "fight" från början till slut.
// Den genererade filen supabase/functions/fight/index.ts körs i Deno, mot en
// attrapp av Supabase (tests/server/mock-supabase-http.mjs) och en riktig
// PostgreSQL med migrering 000 och 001.
// Kör från repots rot: node tests/server/fight_test.mjs
// Kräver: PostgreSQL på port 5433 (som SQL-testerna), deno, och npm-paketet pg
// (sökväg i PG_MODULE om det inte ligger i repot), t.ex.
//   PG_MODULE=/tmp/srvtest/node_modules/ DENO=/tmp/denoinst/node_modules/.bin/deno node tests/server/fight_test.mjs
import {spawn,execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..','..');
const DENO=process.env.DENO||'deno',DB='harena_srv',MOCK=54329,FN=8000;
const A='00000000-0000-0000-0000-00000000000a',B='00000000-0000-0000-0000-00000000000b';
let fails=0;
// jsonb sorterar nycklarna, så jämför med sorterade nycklar
const canon=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(n=>[n,x[n]])):x);const ok=(c,t)=>{console.log((c?'OK   ':'FEL  ')+t);if(!c)fails++};
const psql=(sql,file,flags=[])=>execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-v','ON_ERROR_STOP=1','-q',...flags,'-d',DB,...(file?['-f',file]:[])],{encoding:'utf8',input:file?'':sql,stdio:['pipe','pipe','pipe'],maxBuffer:64e6});
const q1=sql=>psql(sql,null,['-A','-t']).trim();

// ---- databasen ----
execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-q','-c',`drop database if exists ${DB}`,'-c',`create database ${DB}`],{stdio:'ignore'});
psql(null,join(ROOT,'tests/sql/supabase_mock.sql'));
psql(null,join(ROOT,'supabase/migrations/000_init.sql'));
psql(null,join(ROOT,'supabase/migrations/001_strider.sql'));
ok(true,'migrering 001 kördes utan fel');
psql(null,join(ROOT,'supabase/migrations/001_strider.sql'));
ok(true,'migrering 001 kan köras två gånger');
// service_role får inga rättigheter automatiskt (så är det i det riktiga projektet)
psql('revoke all on all tables in schema public from service_role');
psql(null,join(ROOT,'supabase/migrations/002_server_las.sql'));
psql(null,join(ROOT,'supabase/migrations/003_bestar.sql'));

// ---- kärnan (samma kod som servern) för att räkna lokalt ----
const tmp=mkdtempSync(join(tmpdir(),'harena-'));
const core=readFileSync(join(ROOT,'core.mjs'),'utf8')+'\n'+readFileSync(join(ROOT,'server/strid.js'),'utf8')+'\nexport {STRID};\n';
writeFileSync(join(tmp,'k.mjs'),core);const C=await import(pathToFileURL(join(tmp,'k.mjs')));

function newGlad(name,o={}){
  const base=Object.fromEntries(C.ALLK.map(k=>[k,0]));Object.assign(base,{hal:40,str:40,uth:25,sva:30,sko:15});
  const t=Date.now()-3600e3;
  const S=C.SPEL.fix({name,race:'man',gender:'Man',look:0,pv:1,lvl:1,xp:0,pts:0,base,born:t,gold:120,tid:100,form:100,laddT:t,formT:t,school:1,
    inv:[{u:1,id:'w_sva_0_0',ench:[]}],eq:{main:1},...o});
  const k=C.calc(S);S.hp=k.kp;S.tid=k.tidMax;S.stats={};return S;
}
function clientSave(uid,S){ // som klientens save_gladiator
  const ver=+(q1(`select coalesce((select ver from public.gladiators where user_id='${uid}'),0)`)||0);
  const js=JSON.stringify(S).replace(/'/g,"''");
  return psql(`begin; set local role authenticated; select set_config('request.jwt.claims','{"sub":"${uid}","role":"authenticated"}',true); select public.save_gladiator(${ver},'${js}'::jsonb); commit;`);
}
const glad=uid=>JSON.parse(q1(`select json_build_object('data',data,'ver',ver) from public.gladiators where user_id='${uid}'`));
clientSave(A,newGlad('Anna'));clientSave(B,newGlad('Bertil'));

// ---- starta attrappen och funktionen ----
const kids=[];
const start=(cmd,args,env,ready)=>new Promise((res,rej)=>{const p=spawn(cmd,args,{env:{...process.env,...env},stdio:['ignore','pipe','pipe']});kids.push(p);let out='';
  const on=d=>{out+=d;if(out.includes(ready))res(p)};p.stdout.on('data',on);p.stderr.on('data',on);p.on('exit',c=>rej(new Error(cmd+' avslutades '+c+'\n'+out)));setTimeout(()=>rej(new Error('tidsgräns '+cmd+'\n'+out)),30000)});
await start('node',[join(ROOT,'tests/server/mock-supabase-http.mjs'),String(MOCK),DB],{},'mock-supabase');
await start(DENO,['run','--allow-net','--allow-env','--no-prompt',join(ROOT,'supabase/functions/fight/index.ts')],
  {SUPABASE_URL:`http://127.0.0.1:${MOCK}`,SUPABASE_SERVICE_ROLE_KEY:'test-service-key',DENO_NO_UPDATE_CHECK:'1'},'Listening');
const call=async(tok,body)=>{const r=await fetch(`http://127.0.0.1:${FN}/`,{method:'POST',headers:{'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok}:{})},body:JSON.stringify(body)});let j=null;try{j=await r.json()}catch(e){}return {status:r.status,j}};

try{
  // Behörighet
  let r=await call(null,{kind:'school',request_id:randomUUID()});ok(r.status===401,'anrop utan token nekas (401)');
  r=await call('tok-falsk',{kind:'school',request_id:randomUUID()});ok(r.status===401,'anrop med ogiltig token nekas (401)');
  r=await call('tok-anna',{kind:'fusk',request_id:randomUUID()});ok(r.j&&!r.j.ok&&/Okänd/.test(r.j.error),'okänd strid nekas');
  r=await call('tok-anna',{kind:'school',request_id:'1'});ok(r.j&&!r.j.ok&&/request_id/.test(r.j.error),'ogiltigt request_id nekas');
  let denied=false;try{psql(`begin; set local role authenticated; select set_config('request.jwt.claims','{"sub":"${A}","role":"authenticated"}',true); select public.apply_fight('${A}','${randomUUID()}','school',1,1,'{}'::jsonb,'{}'::jsonb,'{}'::jsonb); commit;`)}catch(e){denied=/permission denied/.test(String(e.stderr))}
  ok(denied,'spelare kan inte anropa apply_fight själva');
  denied=false;try{psql(`begin; set local role authenticated; select set_config('request.jwt.claims','{"sub":"${A}","role":"authenticated"}',true); select count(*) from public.actions; commit;`)}catch(e){denied=/permission denied/.test(String(e.stderr))}
  ok(denied,'spelare kan inte läsa tabellen actions');

  // En strid i gladiatorskolan
  const before=glad(A),rid=randomUUID();
  r=await call('tok-anna',{kind:'school',request_id:rid,tac:{p:'off',s:'nor'},give:40});
  const after=glad(A);
  ok(r.status===200&&r.j.ok&&/Gladiatorskolan/.test(r.j.rep),'strid i gladiatorskolan körs på servern och rapporten kommer tillbaka');
  ok(after.ver===before.ver+1&&r.j.ver===after.ver,`versionen höjs en gång (${before.ver} → ${after.ver})`);
  ok(canon(after.data)===canon(r.j.data),'svaret innehåller exakt det som sparades');
  ok(after.data.stats.fights===1&&after.data.tid<before.data.tid&&after.data.hist.length===1,'striden räknas, tid dras och historiken skrivs');
  ok(/taktik i striden: Offensiv/.test(r.j.rep)&&/gav upp vid 40%/.test(r.j.rep)&&after.data.tac.p===before.data.tac.p&&after.data.give===before.data.give,'vald taktik gäller striden, och standardtaktiken ändras inte');
  const fr=JSON.parse(q1(`select row_to_json(f) from public.fights f where request_id='${rid}'`));
  ok(fr&&fr.seed>=0&&fr.server_ms>0&&Array.isArray(fr.events)&&fr.events[0].t==='start','striden sparas med seed, serverns klocka och händelser');

  // Samma strid räknad lokalt med samma seed och klocka
  let applied=null;
  const loc=await C.STRID.run({uid:A,body:{kind:'school',request_id:rid,tac:{p:'off',s:'nor'},give:40},nowMs:+fr.server_ms,seed:+fr.seed,
    db:{context:async()=>({glad:before,action:null,world:{}}),apply:async a=>{applied=a;return {ok:true,ver:before.ver+1}}}});
  ok(loc.ok&&loc.rep===r.j.rep&&canon(applied.data)===canon(after.data),'samma seed lokalt ger exakt samma strid, rapport och gladiator');

  // Upprepning med samma request_id
  r=await call('tok-anna',{kind:'school',request_id:rid});const again=glad(A);
  ok(r.j.ok&&r.j.replay&&r.j.rep===loc.rep&&again.ver===after.ver,'samma request_id igen: samma svar, ingen ny strid');
  ok(q1(`select count(*) from public.fights where user_id='${A}'`)==='1','fortfarande en strid i databasen');

  // 20 samtidiga anrop med samma nya request_id
  {const S0=glad(A).data;S0.hp=9999;S0.tid=999;clientSave(A,S0)}
  const rid2=randomUUID(),v0=glad(A).ver;
  const rs=await Promise.all(Array.from({length:20},()=>call('tok-anna',{kind:'school',request_id:rid2})));
  const reps=new Set(rs.map(x=>x.j&&x.j.rep));
  if(!rs.every(x=>x.j&&x.j.ok))console.log('   ',rs.map(x=>x.status+':'+(x.j&&(x.j.error||'ok'))).join(' '));
  ok(rs.every(x=>x.j&&x.j.ok)&&reps.size===1,'20 samtidiga anrop med samma request_id ger alla samma svar');
  ok(glad(A).ver===v0+1&&q1(`select count(*) from public.fights where request_id='${rid2}'`)==='1','och exakt en strid och en versionshöjning');

  // Annan spelare med Annas request_id
  r=await call('tok-bertil',{kind:'school',request_id:rid});
  ok(!(r.j&&r.j.ok)&&!(r.j&&r.j.rep),'en annan spelare kan inte återanvända Annas request_id eller se hennes rapport');

  // Klientens sparning samtidigt som servern räknar: servern räknar om och skriver inte över
  {const g0=glad(A);g0.data.hp=9999;g0.data.tid=999;g0.data.sick=0;let first=true;
   const res=await C.STRID.run({uid:A,body:{kind:'school',request_id:randomUUID()},nowMs:Date.now(),seed:7,
     db:{context:async()=>({glad:first?g0:{...g0,ver:g0.ver+1,data:{...g0.data,bio:'ändrad'}},action:null,world:{}}),
         apply:async a=>{if(first){first=false;return {ok:false,conflict:true,ver:g0.ver+1}}return {ok:true,ver:a.expected_ver+1,_bio:a.data.bio}}}});
   if(!res.ok)console.log('   ',res.error);
   ok(res.ok&&res.data.bio==='ändrad','vid versionskonflikt läser servern om gladiatorn och räknar på nytt')}

  // Spärrar
  {const S=glad(A).data;S.hp=1;clientSave(A,S);r=await call('tok-anna',{kind:'school',request_id:randomUUID()});
   ok(!r.j.ok&&/lite KP/.test(r.j.error),'för lite KP nekas av servern');
   S.hp=999;S.sick=Date.now()+600000;clientSave(A,S);r=await call('tok-anna',{kind:'school',request_id:randomUUID()});
   ok(!r.j.ok&&/sjukstugan/.test(r.j.error),'sjukstugan nekas av servern');
   S.sick=0;S.dead=Date.now();clientSave(A,S);r=await call('tok-anna',{kind:'school',request_id:randomUUID()});
   ok(!r.j.ok&&/död/.test(r.j.error),'död gladiator nekas av servern');
   ok(q1(`select dead from public.gladiators where user_id='${A}'`)==='t','en död gladiator kan sparas (rättat fel från fas 1) och kolumnen dead blir sann');
   S.dead=0;S.lvl=4;clientSave(A,S);r=await call('tok-anna',{kind:'school',request_id:randomUUID()});
   ok(!r.j.ok&&/examen/.test(r.j.error),'gladiator med examen nekas i skolan');
   S.lvl=1;S.tid=0;S.laddT=Date.now();clientSave(A,S);r=await call('tok-anna',{kind:'school',request_id:randomUUID()});
   ok(!r.j.ok&&/lite tid/.test(r.j.error),'för lite tid nekas av servern');
   S.tid=0;S.laddT=Date.now()-6*60000;S.hp=999;clientSave(A,S);r=await call('tok-anna',{kind:'school',request_id:randomUUID()});
   ok(r.j.ok,'tiden laddas med serverns klocka (två laddningar räcker för en strid)')}

  // Taktik med ogiltiga värden
  {const S0=glad(A).data;S0.hp=9999;S0.tid=999;clientSave(A,S0);
   r=await call('tok-anna',{kind:'school',request_id:randomUUID(),tac:{p:'ber',s:'fusk'},give:250});const d=glad(A).data;
   ok(r.j.ok&&/taktik i striden: Bärsärk/.test(r.j.rep)&&/gav upp vid 100%/.test(r.j.rep)&&d.tac.s!=='fusk','ogiltig taktik ignoreras och uppgivandet begränsas till 0–100')}

  // 30 strider i följd, varje kontrollerad mot lokal uträkning
  {let same=0;const S=glad(A).data;S.hp=999;S.tid=999;S.lvl=1;S.school=1;clientSave(A,S);
   for(let i=0;i<30;i++){const g=glad(A);g.data.tid=999;g.data.hp=9999;g.data.lvl=1;g.data.xp=0;clientSave(A,g.data); /* examen efter 12 vinster: börja om på grad 1 */const pre=glad(A),id=randomUUID();
     const rr=await call('tok-anna',{kind:'school',request_id:id});if(!rr.j.ok){console.log('   ',rr.j.error);continue}
     const f=JSON.parse(q1(`select row_to_json(f) from public.fights f where request_id='${id}'`));let ap;
     const l=await C.STRID.run({uid:A,body:{kind:'school',request_id:id},nowMs:+f.server_ms,seed:+f.seed,db:{context:async()=>({glad:pre,action:null,world:{}}),apply:async a=>{ap=a;return {ok:true,ver:pre.ver+1}}}});
     if(l.rep===rr.j.rep&&canon(ap.data)===canon(glad(A).data))same++;
     else{const x=canon(ap.data),y=canon(glad(A).data);let k=0;while(x[k]===y[k])k++;console.log('    skillnad strid',i,'rapport lika:',l.rep===rr.j.rep,'| lokalt:',x.slice(k-60,k+80),'| server:',y.slice(k-60,k+80))}}
   ok(same===30,`30 strider i följd: servern och lokal uträkning ger samma resultat i ${same} av 30 (skolnivå nu ${glad(A).data.school})`)}

  // ---- Bestar ----
  {const S=glad(A).data;S.lvl=1;S.hp=999;S.tid=999;clientSave(A,S);
   r=await call('tok-anna',{kind:'beast',request_id:randomUUID(),beast:0});
   ok(!r.j.ok&&/examen/.test(r.j.error),'bestar kräver gladiatorexamen');
   S.lvl=6;clientSave(A,S);
   for(const bad of [-1,45,1.5,'3',null]){r=await call('tok-anna',{kind:'beast',request_id:randomUUID(),beast:bad});if(r.j.ok||!/Okänd best/.test(r.j.error)){ok(false,'ogiltig best '+bad);break}}
   ok(true,'ogiltigt bestnummer nekas (-1, 45, 1.5, "3", null)');
   // Köpmännen på nivå 2: den som dör blir odöd. Kontrollera att servern läser staden.
   psql(`update public.world set data='{"build":{"kop":{"lv":2}}}' where id=1`);
   const world=JSON.parse(q1(`select data from public.world where id=1`));
   let same=0,wins=0,deaths=0,undead=0,n=60;
   for(let i=0;i<n;i++){const g=glad(A);Object.assign(g.data,{hp:9999,tid:999,sick:0,dead:0,race:'man',give:0});g.data.base.str=i%2?160:40;clientSave(A,g.data);
     if(i===n/2)psql(`update public.world set data='{}' where id=1`);const w=i<n/2?world:{};
     const pre=glad(A),id=randomUUID(),bi=i%2?3:6;
     const rr=await call('tok-anna',{kind:'beast',request_id:id,beast:bi});if(!rr.j.ok){console.log('   ',rr.j.error);continue}
     const f=JSON.parse(q1(`select row_to_json(f) from public.fights f where request_id='${id}'`));let ap;
     const l=await C.STRID.run({uid:A,body:{kind:'beast',request_id:id,beast:bi},nowMs:+f.server_ms,seed:+f.seed,db:{context:async()=>({glad:pre,action:null,world:w}),apply:async a=>{ap=a;return {ok:true,ver:pre.ver+1}}}});
     const post=glad(A).data;if(rr.j.won)wins++;if(post.dead)deaths++;if(post.race==='odo'&&pre.data.race!=='odo')undead++;
     if(l.rep===rr.j.rep&&canon(ap.data)===canon(post))same++}
   ok(same===n,`${n} bestar (lätt och svår): servern och lokal uträkning samma i ${same} av ${n} (vinster ${wins}, döda ${deaths}, odöda ${undead})`);
   ok(+q1(`select count(*) from public.fights where kind='beast'`)>=n,'bestestriderna sparas med typen beast');
   psql(`update public.world set data='{}' where id=1`)}

  // Skrivloggen märker serverns ändringar som server
  ok(q1(`select count(*) from public.write_log where user_id='${A}' and source='server' and actor='apply_fight'`)>'0','skrivloggen visar serverns ändringar med källan server');
}finally{kids.forEach(k=>k.kill())}
console.log(fails?`\n${fails} TEST MISSLYCKADES`:'\nALLA SERVERTESTER KLARA');
process.exit(fails?1:0);
