// Fas 4: klanstrider, vidunder, klanträning och verkstaden på servern (migrering 013).
// Kör från repots rot:
//   PG_MODULE=/tmp/srvtest/node_modules/ DENO=/tmp/denoinst/node_modules/.bin/deno node tests/server/klanstrid_test.mjs
import {spawn,execFileSync} from 'node:child_process';
import {readdirSync,readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..','..');
const DENO=process.env.DENO||'deno',DB='harena_kstr',MOCK=54332,FN=8000;
const A='00000000-0000-0000-0000-00000000000a',B='00000000-0000-0000-0000-00000000000b',C='00000000-0000-0000-0000-00000000000c';
let fails=0;const ok=(c,t)=>{console.log((c?'OK   ':'FEL  ')+t);if(!c)fails++};
const psql=(sql,file,flags=[])=>execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-v','ON_ERROR_STOP=1','-q',...flags,'-d',DB,...(file?['-f',file]:[])],{encoding:'utf8',input:file?'':sql,stdio:['pipe','pipe','pipe'],maxBuffer:64e6});
const q1=sql=>psql(sql,null,['-A','-t']).trim();
const as=(uid,sql)=>q1(`begin; set local role authenticated; select set_config('request.jwt.claims','{"sub":"${uid}","role":"authenticated"}',true) \\g /dev/null\n${sql}; commit;`);

execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-q','-c',`drop database if exists ${DB}`,'-c',`create database ${DB}`],{stdio:'ignore'});
psql(null,join(ROOT,'tests/sql/supabase_mock.sql'));
psql(null,join(ROOT,'supabase/migrations/000_init.sql'));
psql('revoke all on all tables in schema public from service_role');
const migs=readdirSync(join(ROOT,'supabase/migrations')).filter(f=>/^\d{3}_.*\.sql$/.test(f)&&!/_down/.test(f)&&f>'000').sort();
for(const f of migs)psql(null,join(ROOT,'supabase/migrations',f));
psql(null,join(ROOT,'supabase/migrations/013_klanstrid.sql'));
ok(true,'alla migreringar kördes, och 013 kan köras två gånger');

const tmp=mkdtempSync(join(tmpdir(),'harena-'));
writeFileSync(join(tmp,'k.mjs'),readFileSync(join(ROOT,'core.mjs'),'utf8')+'\nexport {};\n');const K=await import(pathToFileURL(join(tmp,'k.mjs')));
function newGlad(name,o={}){
  const base=Object.fromEntries(K.ALLK.map(k=>[k,0]));Object.assign(base,{hal:60,str:60,uth:40,sva:50,sko:20});
  const t=Date.now()-3*86400e3;
  const S=K.SPEL.fix({name,race:'man',gender:'Man',look:0,pv:1,lvl:10,xp:0,pts:0,base,born:t,gold:500,tid:100,form:100,laddT:t,formT:t,school:9,exam:true,
    inv:[{u:1,id:'w_sva_0_0',ench:[]}],eq:{main:1},nu:2,...o});
  const k=K.calc(S);S.hp=k.kp;S.tid=k.tidMax;S.stats={};return S;
}
// Testerna sätter upp gladiatorer direkt i databasen (skyddade fält, migrering 014, går inte att spara från klienten).
const put=(uid,S)=>psql(`update public.gladiators set data='${JSON.stringify(S).replace(/'/g,"''")}'::jsonb, lvl=${S.lvl||1}, ver=ver+1 where user_id='${uid}'`);
const save0=(uid,S)=>psql(`insert into public.gladiators(user_id,name,race,lvl,data,ver) values ('${uid}','${S.name}','${S.race}',${S.lvl||1},'${JSON.stringify(S).replace(/'/g,"''")}'::jsonb,1)`);
const g=uid=>JSON.parse(q1(`select data from public.gladiators where user_id='${uid}'`));
const refill=uid=>{const S=g(uid);S.sick=0;delete S.dead;psql(`update public.gladiators set dead=false where user_id='${uid}'`);const k=K.calc(S);S.hp=k.kp;S.tid=k.tidMax;save(uid,S)};
save0(A,newGlad('Anna'));save0(B,newGlad('Bertil'));save0(C,newGlad('Cesar',{lvl:3}));
const save=(uid,S)=>{if(+q1(`select count(*) from public.gladiators where user_id='${uid}'`))put(uid,S);else save0(uid,S)};
put(A,newGlad('Anna'));put(B,newGlad('Bertil'));put(C,newGlad('Cesar',{lvl:3}));

const kids=[];
const start=(cmd,args,env,ready)=>new Promise((res,rej)=>{const p=spawn(cmd,args,{env:{...process.env,...env},stdio:['ignore','pipe','pipe']});kids.push(p);let out='';
  const on=d=>{out+=d;if(out.includes(ready))res(p)};p.stdout.on('data',on);p.stderr.on('data',on);p.on('exit',c=>rej(new Error(cmd+' avslutades '+c+'\n'+out)));setTimeout(()=>rej(new Error('tidsgräns '+cmd+'\n'+out)),30000)});
await start('node',[join(ROOT,'tests/server/mock-supabase-http.mjs'),String(MOCK),DB],{},'mock-supabase');
await start(DENO,['run','--allow-net','--allow-env','--no-prompt',join(ROOT,'supabase/functions/fight/index.ts')],
  {SUPABASE_URL:`http://127.0.0.1:${MOCK}`,SUPABASE_SERVICE_ROLE_KEY:'test-service-key',DENO_NO_UPDATE_CHECK:'1'},'Listening');
const call=async(tok,body)=>{const r=await fetch(`http://127.0.0.1:${FN}/`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok},body:JSON.stringify({request_id:randomUUID(),...body})});let j=null;try{j=await r.json()}catch(e){}return j||{}};

const clan=()=>JSON.parse(q1(`select data from public.clans where id='lejon'`));
const err=(uid,sql)=>{try{as(uid,sql);return ''}catch(e){return String(e.stderr)}};
try{
  // Klan: Anna leder, Bertil är medlem
  as(A,`select public.clan_create('lejon','Lejonen','')`);psql(`update public.gladiators set clan='lejon' where user_id='${B}'`);
  refill(A);refill(B);
  // ---- Klanstrid ----
  let r=await call('tok-bertil',{kind:'cfight',cid:'lejon',n:2});ok(!r.ok&&/ledaren/.test(r.error),'bara ledaren kan starta en klanstrid');
  r=await call('tok-anna',{kind:'cfight',cid:'lejon',n:9});ok(!r.ok&&/lagstorlek/.test(r.error),'för stor lagstorlek nekas');
  for(const u of [A,B]){const S=g(u);S.base.hal+=400;S.base.str+=400;S.base.sva+=300;S.give=60;put(u,S);refill(u)} // starka nog att vinna
  const bank0=clan().bank||0;r=await call('tok-anna',{kind:'cfight',cid:'lejon',n:2});const c1=clan();
  ok(r.ok&&/Lejonen mot/.test(r.rep)&&c1.battles.length===1&&/Bertil/.test(c1.battles[0].team),'klanstriden körs på servern med klanens medlemmar');
  ok((c1.bank||0)-bank0===(r.won?300:0),`kassan får silver bara vid vinst (${r.won?'vinst':'förlust'}, +${(c1.bank||0)-bank0})`);
  {const pm=u=>JSON.parse(q1(`select merits from public.profiles where id='${u}'`));const ok2=r.won?pm(A).cwin===1&&pm(B).cwin===1:!pm(A).cwin&&!pm(B).cwin;
   ok(ok2,`klanmeriten räknar vunna klanstrider för alla i laget (${r.won?'vinst':'förlust'})`)}
  if(!r.won){psql(`update public.profiles set merits=merits||'{"cwin":9}' where id='${A}'`);}
  refill(A);r=await call('tok-anna',{kind:'cfight',cid:'lejon',n:1});ok(!r.ok&&/än/.test(r.error),'nästa klanstrid tidigast om sex timmar');
  // ---- Vidunder ----
  r=await call('tok-bertil',{kind:'cmon_start',cid:'lejon',m:0});ok(!r.ok&&/ledaren/.test(r.error),'bara ledaren påbörjar en strid mot ett vidunder');
  r=await call('tok-anna',{kind:'cmon_start',cid:'lejon',m:0});const mon=(clan().mon||[])[0];
  ok(r.ok&&mon&&mon.n==='Skogstroll'&&mon.hp===mon.max&&mon.max>0,'ledaren påbörjar en strid mot ett vidunder (servern räknar hälsan)');
  await call('tok-anna',{kind:'cmon_start',cid:'lejon',m:1});r=await call('tok-anna',{kind:'cmon_start',cid:'lejon',m:2});ok(!r.ok&&/två/.test(r.error),'högst två aktiva vidunder');
  refill(B);r=await call('tok-bertil',{kind:'cmon',cid:'lejon',mid:mon.id});const m1=clan().mon.find(x=>x.id===mon.id);
  ok(r.ok&&/Du gjorde \d+ i skada/.test(r.rep)&&m1.used===1&&m1.hp<=mon.hp&&m1.by[B]>0,'attacken räknas på servern och skadan dras från vidundret');
  refill(B);r=await call('tok-bertil',{kind:'cmon',cid:'lejon',mid:mon.id});ok(!r.ok&&/redan/.test(r.error),'en medlem kan bara attackera en gång per dygn');
  r=await call('tok-cesar',{kind:'cmon',cid:'lejon',mid:mon.id});ok(!r.ok&&/medlem/.test(r.error),'den som inte är med i klanen kan inte attackera');
  // Ett nästan dött vidunder: kassan får belöningen
  psql(`update public.clans set data=jsonb_set(data,'{mon,0,hp}','1') where id='lejon'`);
  const first=clan().mon[0],bank1=clan().bank||0,xp0=g(A).xp,lv0=g(A).lvl;refill(A);
  {const S=g(A);S.base.hal+=300;S.base.str+=300;S.base.sva+=200;put(A,S)} // stark nog att inte dö mot vidundret
  let after=null;for(let t=0;t<8;t++){ // skadan kan bli 0 (t.ex. om Anna ger upp direkt); försök igen
    psql(`update public.clans set data=jsonb_set(jsonb_set(data,'{mon,0,by}','{}'),'{mon,0,used}','0') where id='lejon'`);refill(A);
    r=await call('tok-anna',{kind:'cmon',cid:'lejon',mid:first.id});after=clan().mon.find(x=>x.id===first.id);if(after.hp===0)break}
  ok(r.ok&&after.hp===0&&(clan().bank||0)-bank1===first.rw,`vidundret dör och kassan får ${first.rw} sm`);
  ok(g(A).xp>xp0||g(A).lvl>lv0,'den som dödar vidundret får erfarenhet');
  // ---- Klientens klan_update kan inte ändra kassan, vidunder eller klanstrider ----
  {const c=JSON.parse(q1(`select json_build_object('ver',ver,'data',data) from public.clans where id='lejon'`));const d=c.data;d.bank=999999;d.mon=[];d.battles=[];d.contrib={};d.motto='x';
   as(A,`select public.clan_update('lejon',${c.ver},'${JSON.stringify(d).replace(/'/g,"''")}'::jsonb)`);const c2=clan();
   ok(c2.bank!==999999&&c2.mon.length>0&&c2.battles.length===1,'webbläsaren kan inte ändra kassan, vidunder eller klanstrider')}
  ok(/permission denied|servern/.test(err(A,`select public.clan_apply('lejon','${A}','{"battle":{"gain":100000}}'::jsonb)`)),'spelare kan inte anropa clan_apply');
  // ---- Lärosalen: servern räknar klanens erfarenhetsbonus själv ----
  {const S=g(A);S.clanLar=99;save(A,S)}refill(A);r=await call('tok-anna',{kind:'slump',max:11});ok(r.ok&&g(A).clanLar===1,'lärosalens grad kommer från databasen, inte från webbläsaren');
  // ---- Klanens träningslokal ----
  const xp1=g(A).xp,l1=g(A).lvl;r=await call('tok-anna',{kind:'act',act:'ctrain'});
  ok(r.ok&&(g(A).xp===xp1+60||g(A).lvl>l1)&&g(A).ctrainT>0,'träning i klanen ger erfarenhet efter träningslokalens grad');
  r=await call('tok-anna',{kind:'act',act:'ctrain'});ok(!r.ok&&/redan tränat/.test(r.error),'man kan bara träna var 12:e timme');
  r=await call('tok-cesar',{kind:'act',act:'ctrain'});ok(!r.ok&&/klan/.test(r.error),'utan klan kan man inte träna i klanen');
  // ---- Verkstaden ----
  r=await call('tok-anna',{kind:'act',act:'job',args:{id:'vap'}});ok(r.ok&&g(A).job.id==='vap','välja yrke sker på servern');
  const ri=K.RECIPES.findIndex(x=>x.job==='vap'&&x.lv===1);const rc=K.RECIPES[ri];
  r=await call('tok-anna',{kind:'act',act:'craft',args:{r:ri}});ok(!r.ok&&/material/.test(r.error),'utan material kan man inte påbörja');
  {const S=g(A);for(const [k,n] of Object.entries(rc.mats))S.mats[k]=n;S.tid=999;save(A,S)}
  r=await call('tok-anna',{kind:'act',act:'craft',args:{r:ri}});ok(r.ok&&g(A).proj&&g(A).proj.r===ri&&Object.keys(rc.mats).every(k=>g(A).mats[k]===0),'projektet påbörjas och materialen dras');
  const inv0=g(A).inv.length,mats0=JSON.stringify(g(A).mats);r=await call('tok-anna',{kind:'act',act:'work'});
  const done=rc.out.startsWith('mat:')?JSON.stringify(g(A).mats)!==mats0:g(A).inv.length===inv0+1;
  ok(r.ok&&g(A).proj===null&&done&&g(A).job.xp>=rc.rounds,'arbetet görs på servern och det färdiga föremålet hamnar i arsenalen');
  const ri2=K.RECIPES.findIndex(x=>x.job==='alk');r=await call('tok-anna',{kind:'act',act:'craft',args:{r:ri2}});ok(!r.ok,'en ritning från ett annat yrke nekas');
  // ---- Kejsarens förråd (migrering 016) ----
  {const S=g(A);S.legTok={a:6,x:1,w:2};S.lvl=Math.max(S.lvl,20);put(A,S)}
  r=await call('tok-anna',{kind:'act',act:'kejsar',args:{id:'L_w_sva_1'}});let L=g(A);
  ok(r.ok&&L.legTok.w===0&&L.inv.some(i=>i.id==='L_w_sva_1'),'ett tvåhandsvapen tas ut för två vapenpoletter');
  r=await call('tok-anna',{kind:'act',act:'kejsar',args:{id:'L_w_sva_0'}});ok(!r.ok&&/poletter/.test(r.error),'utan poletter kan man inte ta ut mer');
  r=await call('tok-anna',{kind:'act',act:'kejsar',args:{id:'w_sva_0_0'}});ok(!r.ok,'vanliga föremål finns inte i förrådet');
  r=await call('tok-anna',{kind:'act',act:'kejsar',args:{id:'L_a_huv'}});ok(r.ok&&g(A).legTok.a===5,'en rustningsdel kostar en rustningspolett');
  const lu=g(A).inv.find(i=>i.id==='L_w_sva_1').u;
  r=await call('tok-anna',{kind:'act',act:'sell',args:{u:lu}});ok(!r.ok&&/bundna/.test(r.error),'legendföremål kan inte säljas');
  ok(/bundna/.test(as(A,`select public.auction_create(${lu},null,1,10,null,24,null)::text`)),'legendföremål kan inte auktioneras');
  ok(/bundna/.test(as(A,`select public.clan_store_put('lejon',${lu})::text`)),'legendföremål kan inte lämnas i klanens förråd');
  {let any=false;for(let i=0;i<300;i++){const o=K.genGlad(25+i%30);if(Object.values(o.eq).some(e=>e&&/^L_/.test(e.id)))any=true}ok(!any,'datorstyrda gladiatorer får aldrig legendföremål')}
  ok(+q1(`select coalesce(sum(delta),0) from public.ledger where user_id='${A}'`)===g(A).gold,'kassaboken stämmer med silvret');
}finally{kids.forEach(k=>k.kill())}
console.log(fails?`\n${fails} TEST MISSLYCKADES`:'\nALLA SERVERTESTER KLARA');
process.exit(fails?1:0);
