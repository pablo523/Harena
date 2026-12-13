// Fas 3, del 2: slumpduell, utmaningar, äventyr, dagliga bataljer och lagspel på servern.
// Kör från repots rot:
//   PG_MODULE=/tmp/srvtest/node_modules/ DENO=/tmp/denoinst/node_modules/.bin/deno node tests/server/strider2_test.mjs
import {spawn,execFileSync} from 'node:child_process';
import {readdirSync,readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..','..');
const DENO=process.env.DENO||'deno',DB='harena_str2',MOCK=54331,FN=8000;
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
psql(null,join(ROOT,'supabase/migrations/012_strider2.sql'));
ok(true,'alla migreringar kördes, och 012 kan köras två gånger');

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
const refill=uid=>{const S=g(uid);S.sick=0;const k=K.calc(S);S.hp=k.kp;S.tid=k.tidMax;save(uid,S)};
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

try{
  // ---- Slumpduell ----
  let S0=g(A),r=await call('tok-anna',{kind:'slump',max:11});let S1=g(A);
  ok(r.ok&&/Slumpduell mot/.test(r.rep)&&S1.stats.fights===1&&S1.tid<S0.tid,'slumpduell körs på servern');
  ok(r.ok&&r.data&&r.data.hist[0].c==='slump','slumpduellen hamnar i historiken som slumpduell');
  const opLv=+q1(`select opponent->>'lvl' from public.fights where user_id='${A}' order by id desc limit 1`);
  ok(opLv>=9&&opLv<=11,`motståndarens grad ligger mellan grad−1 och vald maxgrad (${opLv})`);
  refill(A);r=await call('tok-anna',{kind:'slump',max:60});
  const opLv2=+q1(`select opponent->>'lvl' from public.fights where user_id='${A}' order by id desc limit 1`);
  ok(r.ok&&opLv2<=15,'en för hög maxgrad begränsas av servern');
  r=await call('tok-cesar',{kind:'slump'});ok(!r.ok&&/examen/.test(r.error),'utan examen nekas slumpduell');

  // ---- Utmaningar mot datorstyrda ----
  refill(A);r=await call('tok-anna',{kind:'gen',lvl:11,race:'orch',name:'Grom'});
  ok(r.ok&&/Utmaning mot Grom/.test(r.rep),'utmaning mot datorstyrd gladiator körs på servern');
  r=await call('tok-anna',{kind:'gen',lvl:40});ok(!r.ok&&/Ogiltig/.test(r.error),'en motståndare med för hög grad nekas');
  refill(A);{const S=g(A);S.inc=[{at:Date.now(),f:{name:'Utmanaren',race:'man',lvl:10}}];save(A,S)}
  r=await call('tok-anna',{kind:'gen',src:'inc',i:0});
  ok(r.ok&&/Utmaning från Utmanaren/.test(r.rep)&&g(A).inc.length===0,'en mottagen utmaning antas och tas bort');
  r=await call('tok-anna',{kind:'gen',src:'inc',i:0});ok(!r.ok,'samma utmaning kan inte antas två gånger');

  // ---- Utmaning mot riktig spelare ----
  refill(A);r=await call('tok-anna',{kind:'real',defender:B});
  ok(r.ok&&/Utmaning mot Bertil/.test(r.rep),'utmaning mot en riktig spelare körs på servern');
  const n=JSON.parse(q1(`select row_to_json(x) from (select kind,from_user,text from public.notices where user_id='${B}' order by id desc limit 1) x`)||'null');
  ok(n&&n.kind==='defense'&&n.from_user===A&&/Anna utmanade Bertil/.test(n.text),'försvararen får en notis från servern');
  {const d=g(B);ok(d.hist&&/^Försvar: Anna utmanade Bertil/.test(d.hist[0].n)&&((d.stats.wins||0)+(d.stats.loss||0))===1&&q1(`select bool_and(applied) from public.notices where user_id='${B}' and kind='defense'`)==='t','försvaret sparas direkt i försvararens gladiator (vinst/förlust och historik)')}
  r=await call('tok-anna',{kind:'real',defender:B});ok(!r.ok&&/nyss/.test(r.error),'samma spelare kan inte utmanas igen direkt');
  r=await call('tok-anna',{kind:'real',defender:A});ok(!r.ok,'man kan inte utmana sig själv');

  // ---- Äventyr ----
  const ad=K.ADVENTURES.find(x=>10>=x.lo&&10<=x.hi);
  r=await call('tok-anna',{kind:'adv',adv:ad.id,bots:[0]});ok(!r.ok&&/två/.test(r.error),'äventyr kräver två legosoldater');
  let won=false,tries=0;
  while(tries++<6){const S=g(A);S.adv=null;const k=K.calc(S);S.hp=k.kp;S.tid=k.tidMax;S.sick=0;S.base.hal+=200;S.base.str+=200;save(A,S);
    r=await call('tok-anna',{kind:'adv',adv:ad.id,bots:[0,1]});if(r.ok&&r.won){won=true;break}}
  ok(won&&g(A).adv&&g(A).adv.stage===1,'en vunnen nivå sparar äventyret på servern (nivå 1)');
  refill(A);{const S=g(A);S.tid=100;save(A,S)}const tid0=g(A).tid;r=await call('tok-anna',{kind:'adv',adv:ad.id,bots:[2,3]});
  ok(r.ok&&g(A).tid<tid0&&(g(A).adv===null||g(A).adv.bots[0]===0),'nästa nivå använder de sparade legosoldaterna, och kostar tid');

  // ---- Dagliga bataljer ----
  refill(A);const hour=Math.floor(Date.now()/3600e3)*3600e3,ev='d'+(hour-3600e3);
  r=await call('tok-anna',{kind:'daily',ev});ok(r.ok&&/Daglig batalj/.test(r.rep||'')&&g(A).evDone.includes(ev),'daglig batalj körs på servern och märks som spelad');
  r=await call('tok-anna',{kind:'daily',ev});ok(!r.ok&&/redan/.test(r.error),'samma batalj kan inte spelas två gånger');
  r=await call('tok-anna',{kind:'daily',ev:'d'+(hour+3*3600e3)});ok(!r.ok,'en batalj i framtiden kan inte spelas');
  {const S=g(A);S.born=hour-1800e3;save(A,S)}r=await call('tok-anna',{kind:'daily',ev:'d'+(hour-3600e3*2)});ok(!r.ok&&/innan/.test(r.error),'en batalj från innan gladiatorn fanns kan inte spelas');

  // ---- Lagspel ----
  refill(A);refill(B);
  const gid=+as(A,`insert into public.team_games(host,name,settings,slots) values ('${A}','Kamp','{"per":1}','[{"uid":"${A}","team":0,"name":"Anna","lvl":3,"data":{"base":{"hal":9999}}}]') returning id`).split('\n').pop();
  as(B,`select public.tg_join(${gid},1,'{"name":"Bertil","lvl":3}'::jsonb)`);
  r=await call('tok-bertil',{kind:'tg_run',gid});ok(!r.ok&&/värden/.test(r.error),'bara värden kan starta lagspelet');
  r=await call('tok-anna',{kind:'tg_run',gid});
  const tg=JSON.parse(q1(`select row_to_json(t) from public.team_games t where id=${gid}`));
  ok(r.ok&&tg.status==='done'&&tg.result.per[A]&&tg.result.per[B]&&/lagspel – Kamp/.test(tg.report),'lagspelet spelas på servern och resultatet sparas');
  let denied='';try{as(A,`select public.apply_team(${gid},'x','{}'::jsonb)`)}catch(e){denied=String(e.stderr)}
  ok(/permission denied|servern/.test(denied),'spelare kan inte anropa apply_team');
  const gA=g(A).gold,lvA=g(A).lvl;r=await call('tok-anna',{kind:'team',gid});const wonA=tg.result.per[A].won,rw=K.RULES.teamReward(lvA,wonA);
  ok(r.ok&&g(A).tgClaimed.includes(gid)&&g(A).gold-gA===(wonA?rw.gold:0),`belöningen hämtas på servern (${wonA?'vinst':'förlust'}, +${g(A).gold-gA} sm)`);
  r=await call('tok-anna',{kind:'team',gid});ok(!r.ok&&/redan/.test(r.error),'belöningen kan inte hämtas två gånger');
  r=await call('tok-cesar',{kind:'team',gid});ok(!r.ok&&/inte med/.test(r.error),'den som inte var med får ingen belöning');

  // Kassaboken stämmer
  ok(+q1(`select coalesce(sum(delta),0) from public.ledger where user_id='${A}'`)===g(A).gold,'kassaboken stämmer med silvret');
}finally{kids.forEach(k=>k.kill())}
console.log(fails?`\n${fails} TEST MISSLYCKADES`:'\nALLA SERVERTESTER KLARA');
process.exit(fails?1:0);
