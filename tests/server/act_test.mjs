// Fas 4: handlingar i staden på servern och transaktionsloggen (ledger).
// Kör från repots rot:
//   PG_MODULE=/tmp/srvtest/ DENO=/tmp/denoinst/node_modules/.bin/deno node tests/server/act_test.mjs
import {spawn,execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..','..');
const DENO=process.env.DENO||'deno',DB='harena_act',MOCK=54333,FN=8000;
const A='00000000-0000-0000-0000-00000000000a',B='00000000-0000-0000-0000-00000000000b';
let fails=0;const ok=(c,t)=>{console.log((c?'OK   ':'FEL  ')+t);if(!c)fails++};
const psql=(sql,file,flags=[])=>execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-v','ON_ERROR_STOP=1','-q',...flags,'-d',DB,...(file?['-f',file]:[])],{encoding:'utf8',input:file?'':sql,stdio:['pipe','pipe','pipe'],maxBuffer:64e6});
const q1=sql=>psql(sql,null,['-A','-t']).trim();
const as=(uid,sql)=>q1(`begin; set local role authenticated; select set_config('request.jwt.claims','{"sub":"${uid}","role":"authenticated"}',true) \\g /dev/null\n${sql}; commit;`);
const canon=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(n=>[n,x[n]])):x);

execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-q','-c',`drop database if exists ${DB}`,'-c',`create database ${DB}`],{stdio:'ignore'});
for(const f of ['tests/sql/supabase_mock.sql','supabase/migrations/000_init.sql','supabase/migrations/001_strider.sql','supabase/migrations/002_server_las.sql','supabase/migrations/003_bestar.sql','supabase/migrations/004_turneringar.sql','supabase/migrations/005_meriter.sql','supabase/migrations/006_turneringstaktik.sql'])psql(null,join(ROOT,f));

const tmp=mkdtempSync(join(tmpdir(),'harena-'));
writeFileSync(join(tmp,'k.mjs'),readFileSync(join(ROOT,'core.mjs'),'utf8')+'\n'+readFileSync(join(ROOT,'server/strid.js'),'utf8')+'\nexport {STRID};\n');
const C=await import(pathToFileURL(join(tmp,'k.mjs')));
function newGlad(name,o={}){const base=Object.fromEntries(C.ALLK.map(k=>[k,0]));Object.assign(base,{hal:40,str:40,uth:25,sva:30,sko:15});const t=Date.now()-3600e3;
  const S=C.SPEL.fix({name,race:'man',gender:'Man',look:0,pv:1,lvl:5,xp:0,pts:0,base,born:t,gold:500,tid:100,form:80,laddT:Date.now(),formT:Date.now(),school:9,inv:[{u:1,id:'w_sva_0_0',ench:[]},{u:2,id:'w_sva_0_0',ench:[]}],eq:{main:1},nu:3,...o});
  const k=C.calc(S);S.hp=Math.round(k.kp/2);S.tid=k.tidMax;S.stats={};return S}
const save=(uid,S)=>{const ver=+(q1(`select coalesce((select ver from public.gladiators where user_id='${uid}'),0)`)||0);as(uid,`select public.save_gladiator(${ver},'${JSON.stringify(S).replace(/'/g,"''")}'::jsonb)`)};
const glad=uid=>JSON.parse(q1(`select json_build_object('data',data,'ver',ver) from public.gladiators where user_id='${uid}'`));
// Gladiatorerna skapas innan 007 körs: startraden i loggen ska då komma från migreringen.
save(A,newGlad('Anna'));
psql(null,join(ROOT,'supabase/migrations/007_ekonomi.sql'));psql(null,join(ROOT,'supabase/migrations/007_ekonomi.sql'));psql(null,join(ROOT,'supabase/migrations/008_auktioner.sql'));psql(null,join(ROOT,'supabase/migrations/009_byggnader.sql'));psql(null,join(ROOT,'supabase/migrations/009_byggnader.sql'));
ok(true,'migrering 007 kördes, och kan köras två gånger');
save(B,newGlad('Bertil',{race:'ork'}));
const sumOk=uid=>+q1(`select coalesce(sum(delta),0) from public.ledger where user_id='${uid}'`)===glad(uid).data.gold;
ok(sumOk(A)&&sumOk(B),'loggen börjar med silvret som fanns (startrad från migreringen och ny gladiator)');

const kids=[];
const start=(cmd,args,env,ready)=>new Promise((res,rej)=>{const p=spawn(cmd,args,{env:{...process.env,...env},stdio:['ignore','pipe','pipe']});kids.push(p);let out='';
  const on=d=>{out+=d;if(out.includes(ready))res(p)};p.stdout.on('data',on);p.stderr.on('data',on);p.on('exit',c=>rej(new Error(cmd+' '+c+'\n'+out)));setTimeout(()=>rej(new Error('tidsgräns\n'+out)),30000)});
await start('node',[join(ROOT,'tests/server/mock-supabase-http.mjs'),String(MOCK),DB],{},'mock-supabase');
await start(DENO,['run','--allow-net','--allow-env','--no-prompt',join(ROOT,'supabase/functions/fight/index.ts')],{SUPABASE_URL:`http://127.0.0.1:${MOCK}`,SUPABASE_SERVICE_ROLE_KEY:'test-service-key',DENO_NO_UPDATE_CHECK:'1'},'Listening');
const act=async(tok,a,args,rid=randomUUID())=>{const r=await fetch(`http://127.0.0.1:${FN}/`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok},body:JSON.stringify({kind:'act',act:a,args,request_id:rid})});return r.json()};
const torvItem=Object.values(C.ITEMS).find(x=>C.MERCHANTS[0].stock(x)&&x.price>0&&x.price<200);
const grusItem=Object.values(C.ITEMS).find(x=>C.MERCHANTS.find(m=>m.id==='grus').stock(x)&&x.price>0);

try{
  // Köp
  let g0=glad(A),r=await act('tok-anna','buy',{merch:'torv',item:torvItem.id});let g1=glad(A);
  ok(r.ok&&g1.data.gold===g0.data.gold-torvItem.price&&g1.data.inv.some(i=>i.id===torvItem.id&&i.u===g0.data.nu)&&g1.ver===g0.ver+1,`köp hos Torvald: ${torvItem.n} för ${torvItem.price} sm`);
  r=await act('tok-anna','buy',{merch:'grus',item:grusItem.id});ok(!r.ok&&/ras/.test(r.error),'en köpman som inte handlar med din ras nekar');
  r=await act('tok-bertil','buy',{merch:'grus',item:grusItem.id});ok(r.ok||/råd/.test(r.error),'samma köpman säljer till en ork');
  r=await act('tok-anna','buy',{merch:'torv',item:'fusk'});ok(!r.ok&&/säljer inte/.test(r.error),'en vara som köpmannen inte säljer nekas');
  {const S=glad(A).data;S.gold=1;save(A,S);r=await act('tok-anna','buy',{merch:'torv',item:torvItem.id});ok(!r.ok&&/råd/.test(r.error)&&glad(A).data.gold===1,'för lite silver nekas');S.gold=500;save(A,S)}
  // Material
  r=await act('tok-anna','buymat',{merch:'torv',mat:'jarn'});ok(r.ok&&glad(A).data.mats.jarn===1,'köp av material');
  // Sälj
  r=await act('tok-anna','sell',{u:1});ok(!r.ok&&/bär/.test(r.error),'ett föremål som bärs kan inte säljas');
  g0=glad(A);r=await act('tok-anna','sell',{u:2});g1=glad(A);
  ok(r.ok&&!g1.data.inv.some(i=>i.u===2)&&g1.data.gold===g0.data.gold+Math.round(C.ITEMS['w_sva_0_0'].price*.4),'försäljning för 40 % av nypriset');
  r=await act('tok-anna','sell',{u:2});ok(!r.ok,'samma föremål kan inte säljas två gånger');
  // Bank
  g0=glad(A);r=await act('tok-anna','bank',{dir:'in',amount:100});g1=glad(A);ok(r.ok&&g1.data.gold===g0.data.gold-100&&g1.data.bank===g0.data.bank+100,'insättning på banken');
  r=await act('tok-anna','bank',{dir:'out',amount:99999});const g2=glad(A);ok(r.ok&&g2.data.bank===0&&g2.data.gold===g0.data.gold,'uttag begränsas till saldot');
  // Kneg, värdshus, läkare
  g0=glad(A);r=await act('tok-anna','kneg',{rounds:20});g1=glad(A);ok(r.ok&&g1.data.tid<g0.data.tid&&g1.data.gold>g0.data.gold&&g1.data.stats.kneg===20,'kneg ger silver och drar tid');
  r=await act('tok-anna','haggis',{});ok(r.ok&&glad(A).data.form===85,'grythaggis höjer formen');
  r=await act('tok-anna','heal',{});ok(r.ok&&glad(A).data.cd.hal>Date.now(),'läkaren behandlar');
  r=await act('tok-anna','heal',{});ok(!r.ok&&/upptagen/.test(r.error),'läkaren har nedkylning');
  {const S=glad(A).data;S.sick=Date.now()+600000;save(A,S);r=await act('tok-anna','sickout',{});ok(r.ok&&!glad(A).data.sick,'utskrivning från sjukstugan')}
  r=await act('tok-anna','fusk',{});ok(!r.ok&&/Okänd/.test(r.error),'okänd handling nekas');
  // Samma request_id 20 gånger samtidigt
  {g0=glad(A);const rid=randomUUID();const rs=await Promise.all(Array.from({length:20},()=>act('tok-anna','buy',{merch:'torv',item:torvItem.id},rid)));g1=glad(A);
   ok(rs.every(x=>x.ok)&&g1.data.gold===g0.data.gold-torvItem.price&&g1.ver===g0.ver+1,'20 samtidiga anrop med samma request_id: ett köp');
   ok(q1(`select count(*) from public.ledger where ref='act:buy:${rid}'`)==='1','och exakt en rad i loggen')}
  // Samma handling lokalt ger samma resultat
  {const pre=glad(A),now=Date.now(),S=C.SPEL.fix(JSON.parse(JSON.stringify(pre.data)));const k=C.calc(S);Object.assign(S,C.RULES.regen(S,k.kp,k.tidMax,now));
   const g=C.SPEL.ctx(S,{toast:()=>{},clock:C.STRID.clock,bLv:()=>1,world:()=>null});C.HANDL.run(S,'kneg',{rounds:5},{now,bLv:()=>1,hour:12,g});
   r=await act('tok-anna','kneg',{rounds:5});const post=glad(A).data;
   ok(post.gold===S.gold&&post.stats.kneg===S.stats.kneg,'samma handling i webbläsaren och på servern ger samma resultat')}
  // Utrustning, mixturer, besvärjelser, tärningar och husdjur
  {const S=glad(A).data;S.lvl=30;S.gold=100000;S.base.str=200;
   const ench=Object.values(C.ITEMS).find(x=>x.cat==='ench'&&x.req.lv<=30&&Object.values(C.ITEMS).some(w=>w.cat==='weapon'&&w.gems&&w.gems.includes(x.gem)));
   const wep=Object.values(C.ITEMS).find(w=>w.cat==='weapon'&&!w.two&&w.gems&&w.gems.includes(ench.gem)&&w.req.lv>=2&&w.req.lv<=30)||Object.values(C.ITEMS).find(w=>w.cat==='weapon'&&!w.two&&w.gems&&w.gems.includes(ench.gem)&&w.req.lv<=30);
   const two=Object.values(C.ITEMS).find(w=>w.cat==='weapon'&&w.two&&w.req.lv<=30);
   const shield=Object.values(C.ITEMS).find(w=>w.cat==='shield'&&w.req.lv<=30);
   const mix=Object.values(C.ITEMS).find(x=>x.cat==='mix'&&x.req.lv<=30);
   S.inv.push({u:50,id:wep.id,ench:[]},{u:51,id:ench.id,ench:[]},{u:52,id:two.id,ench:[]},{u:53,id:shield.id,ench:[]},{u:54,id:mix.id,ench:[]});S.nu=60;S.eq={};save(A,S);
   r=await act('tok-anna','equip',{u:50,slot:'main'});ok(r.ok&&glad(A).data.eq.main===50,'utrustar vapen i vapenhanden');
   r=await act('tok-anna','equip',{u:53,slot:'off'});ok(r.ok&&glad(A).data.eq.off===53,'utrustar sköld');
   r=await act('tok-anna','equip',{u:52,slot:'main'});ok(r.ok&&glad(A).data.eq.main===52&&!('off' in glad(A).data.eq),'tvåhandsvapen tar bort skölden');
   r=await act('tok-anna','equip',{u:53,slot:'off'});ok(!r.ok&&/tvåhands/.test(r.error),'sköld nekas med tvåhandsvapen');
   r=await act('tok-anna','equip',{u:53,slot:'main'});ok(!r.ok&&/passar/.test(r.error),'sköld i vapenhanden nekas');
   r=await act('tok-anna','equip',{u:999,slot:'main'});ok(!r.ok,'föremål som inte finns nekas');
   {const S2=glad(A).data;S2.lvl=1;save(A,S2);r=await act('tok-anna','equip',{u:50,slot:'main'});ok(!r.ok&&/Kräver grad/.test(r.error),'för låg grad nekas');S2.lvl=30;save(A,S2)}
   r=await act('tok-anna','unequip',{slot:'main'});ok(r.ok&&!('main' in glad(A).data.eq),'tar av vapnet');
   r=await act('tok-anna','enchant',{e:51,tgt:50});const w=glad(A).data.inv.find(i=>i.u===50);ok(r.ok&&w.ench.includes(ench.id)&&!glad(A).data.inv.some(i=>i.u===51),`besvärjelse på vapnet (${ench.n})`);
   r=await act('tok-anna','usemix',{u:54});ok(r.ok&&glad(A).data.mix.some(m=>m.id===mix.id)&&!glad(A).data.inv.some(i=>i.u===54),'dricker en mixtur');
   const g0=glad(A).data.gold;let n=0,net=0;for(let i=0;i<12;i++){r=await act('tok-anna','dice',{bet:10});if(r.ok){n++;net+=r.info.win?10:-10}}
   ok(n===12&&glad(A).data.gold===g0+net,`tärningsspel: 12 kast, resultatet stämmer med silvret (${net>=0?'+':''}${net} sm)`);
   r=await act('tok-anna','dice',{bet:10e9});ok(!r.ok,'för hög insats nekas');
   const p0=C.PETS.find(p=>p.lv<=30);r=await act('tok-anna','pet',{pet:p0.id});ok(r.ok&&glad(A).data.pets.length===1,'köper ett husdjur');
   {const S2=glad(A).data;S2.lvl=1;save(A,S2);const p1=C.PETS.find(p=>p.lv>1);if(p1){r=await act('tok-anna','pet',{pet:p1.id});ok(!r.ok&&/grad/.test(r.error),'husdjur kräver grad')}S2.lvl=30;save(A,S2)}}
  // Stadsbyggnader och träning
  {const S=glad(A).data;S.tid=100;S.gold=1000;S.mats={...S.mats,jarn:50,granatra:50};S.clan=null;save(A,S);
   const w0=JSON.parse(q1(`select coalesce(data,'{}'::jsonb) from public.world where id=1`)),p0=((w0.build||{}).kop||{}).p||0;
   r=await act('tok-anna','build',{b:'kop',what:'tid'});const w1=JSON.parse(q1(`select data from public.world where id=1`));
   ok(r.ok&&glad(A).data.tid===0&&(w1.build.kop.p>p0||w1.build.kop.lv>((w0.build||{}).kop||{lv:1}).lv)&&r.world,'bidrag med tid: tiden dras och byggnaden växer (andelen räknas av servern)');
   const gb=C.BUILD.find(b=>b.lv[1]&&b.lv[1].g>0);const g0=glad(A).data.gold;r=await act('tok-anna','build',{b:gb.id,what:'gold'});ok(r.ok&&glad(A).data.gold===g0-100,`bidrag med silver till ${gb.n}: 100 sm dras`);
   r=await act('tok-anna','build',{b:'fusk',what:'tid'});ok(!r.ok,'okänd byggnad nekas');
   r=await act('tok-anna','build',{b:'kop',what:'tid'});ok(!r.ok&&/tid/.test(r.error),'utan tid går det inte att bidra med tid');
   ok(/permission denied/.test((()=>{try{as(A,`select public.contribute('kop',0.25)`);return ''}catch(e){return String(e.stderr)}})()),'spelare kan inte längre anropa contribute direkt');
   r=await act('tok-anna','train',{b:'tra'});ok(r.ok||/inte byggd/.test(r.error),'träningshallen: '+(r.ok?'tränar':'inte byggd ännu, nekas'));
   {const S2=glad(A).data;S2.clan='x';save(A,S2);r=await act('tok-anna','train',{b:'bib'});ok(!r.ok&&/klan/.test(r.error),'gladiatorer i klan kan inte använda anläggningen');S2.clan=null;save(A,S2)}}
  // Loggen
  ok(sumOk(A)&&sumOk(B),'summan i loggen stämmer med silvret efter alla handlingar');
  ok(+q1(`select count(*) from public.ledger where user_id='${A}' and source='server' and actor='apply_fight' and ref like 'act:%'`)>=8,'serverns handlingar loggas med källa, funktion och request_id');
  {const S=glad(B).data;S.gold+=777;save(B,S);ok(q1(`select source||':'||delta from public.ledger where user_id='${B}' order by id desc limit 1`)==='client:777'&&sumOk(B),'en klientsparning som ändrar silvret loggas med källan client')}
  ok(q1(`select items_in->>0 from public.ledger where user_id='${A}' and ref like 'act:buy:%' order by id limit 1`)===torvItem.id,'köpta föremål syns i loggen');
  ok(/permission denied/.test((()=>{try{as(B,`insert into public.ledger (user_id,delta,gold) values ('${B}',1,1)`);return ''}catch(e){return String(e.stderr)}})()),'spelare kan inte skriva i loggen');
  ok(as(B,`select count(*) from public.ledger`)==='0','spelare kan inte läsa loggen');
  as(A,`delete from public.gladiators where user_id='${A}'`);ok(+q1(`select coalesce(sum(delta),0) from public.ledger where user_id='${A}'`)===0,'när gladiatorn raderas blir summan noll');
  save(A,newGlad('Ny Anna'));ok(sumOk(A),'och en ny gladiator börjar om');
}finally{kids.forEach(k=>k.kill())}
console.log(fails?`\n${fails} TEST MISSLYCKADES`:'\nALLA HANDLINGSTESTER KLARA');
process.exit(fails?1:0);
