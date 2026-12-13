// Fas 4.4: låsta fält (migrering 014). Bara SQL.
// Kör från repots rot: node tests/server/las_test.mjs
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
import {readdirSync} from 'node:fs';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..','..'),DB='harena_las';
const A='00000000-0000-0000-0000-00000000000a',B='00000000-0000-0000-0000-00000000000b';
let fails=0;const ok=(c,t)=>{console.log((c?'OK   ':'FEL  ')+t);if(!c)fails++};
const psql=(sql,file,flags=[])=>execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-v','ON_ERROR_STOP=1','-q',...flags,'-d',DB,...(file?['-f',file]:[])],{encoding:'utf8',input:file?'':sql,stdio:['pipe','pipe','pipe'],maxBuffer:64e6});
const q1=sql=>psql(sql,null,['-A','-t']).trim();
const as=(uid,sql)=>q1(`begin; set local role authenticated; select set_config('request.jwt.claims','{"sub":"${uid}","role":"authenticated"}',true) \\g /dev/null\n${sql}; commit;`);
const err=(uid,sql)=>{try{as(uid,sql);return ''}catch(e){return String(e.stderr)}};

execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-q','-c',`drop database if exists ${DB}`,'-c',`create database ${DB}`],{stdio:'ignore'});
psql(null,join(ROOT,'tests/sql/supabase_mock.sql'));
const migs=readdirSync(join(ROOT,'supabase/migrations')).filter(f=>/^\d{3}_.*\.sql$/.test(f)&&!/_down/.test(f)&&f<'015').sort();
for(const f of migs)psql(null,join(ROOT,'supabase/migrations',f));
psql(null,join(ROOT,'supabase/migrations/014_las.sql'));
ok(true,'alla migreringar kördes, och 014 kan köras två gånger');

const ver=uid=>+(q1(`select coalesce((select ver from public.gladiators where user_id='${uid}'),0)`)||0);
const save=(uid,S)=>JSON.parse(as(uid,`select public.save_gladiator(${ver(uid)},'${JSON.stringify(S).replace(/'/g,"''")}'::jsonb)`));
const g=uid=>JSON.parse(q1(`select data from public.gladiators where user_id='${uid}'`));
const glad=(n,o={})=>({name:n,race:'man',lvl:1,gold:120,inv:[],eq:{},mats:{},stats:{},...o});

// Första gladiatorn: fusk i startvärdena tas bort
save(A,glad('Anna',{gold:99999,inv:[{u:1,id:'w_sva_0_0',ench:[]}],mats:{guld:50}}));
ok(g(A).gold===120&&g(A).inv.length===0&&Object.keys(g(A).mats).length===0,'en ny gladiator börjar med 120 sm och tom arsenal, vad webbläsaren än skickar');
// Vanlig sparning
let r=save(A,{...g(A),gold:5000,name:'Anna',form:90});
ok(r.ok&&g(A).gold===120&&g(A).form===90&&r.ignored.includes('gold')&&r.data.gold===120,'silver från webbläsaren ignoreras, andra fält sparas, och svaret har serverns läge');
r=save(A,{...g(A),inv:[{u:7,id:'w_sva_0_0',ench:[]}],eq:{main:7},mats:{guld:9},job:{id:'vap',lv:9,xp:0},proj:{r:0,done:999},adv:{id:'jakt',stage:3,bots:[0,1]},evDone:[],tgClaimed:[],chal:{},ctrainT:0});
ok(g(A).inv.length===0&&!g(A).eq.main&&!g(A).job&&!g(A).proj&&!g(A).adv,'föremål, utrustning, material, yrke, projekt och äventyr ändras inte från webbläsaren');
ok(q1(`select count(*) from public.write_log where user_id='${A}' and 'gold'=any(ignored)`)>='1','skrivloggen visar att silvret ignorerades');
// Servern kan ändra (som apply_fight gör)
psql(`update public.gladiators set data=jsonb_set(data,'{gold}','777'), ver=ver+1 where user_id='${A}'`);
ok(g(A).gold===777,'databasen (servern och dess funktioner) kan ändra silvret');
// Död och ny gladiator
save(A,{...g(A),dead:Date.now()});ok(+q1(`select count(*) from public.gladiators where user_id='${A}' and dead`)===1,'gladiatorn dör');
r=save(A,glad('Anna II',{gold:88888,inv:[{u:1,id:'w_sva_0_0',ench:[]}]}));
ok(r.ok&&g(A).name==='Anna II'&&g(A).gold===120&&g(A).inv.length===0&&r.data&&r.data.gold===120,'en ny gladiator efter döden får startvärden, inte den gamlas silver och inte fusk');
// Admin
ok(/Bara admin/.test(err(A,`select public.admin_set('{"name":"Anna II","race":"man","gold":5}'::jsonb)`)),'en vanlig spelare kan inte använda admin_set');
psql(`update public.profiles set is_admin=true where id='${A}'`);
r=JSON.parse(as(A,`select public.admin_set('${JSON.stringify({...g(A),gold:10120})}'::jsonb)`));ok(r.ok&&g(A).gold===10120,'admin kan ändra sin egen gladiator med admin_set');
// Stängda vägar
ok(/permission denied/.test(err(A,`select public.tg_finish(1,'x','{}'::jsonb)`)),'tg_finish är stängd för spelare');
ok(/permission denied/.test(err(A,`select public.send_defense(1,'x','x',true)`)),'send_defense är stängd för spelare');
ok(+q1(`select coalesce(sum(delta),0) from public.ledger where user_id='${A}'`)===g(A).gold,'kassaboken stämmer med silvret');
// Backa
psql(null,join(ROOT,'supabase/migrations/014_las_down.sql'));
r=save(A,{...g(A),gold:5});ok(g(A).gold===5,'014_las_down: fälten går att spara igen');

// ---- Migrering 015: gladiatorns utveckling ----
psql(null,join(ROOT,'supabase/migrations/014_las.sql'));psql(null,join(ROOT,'supabase/migrations/015_las2.sql'));psql(null,join(ROOT,'supabase/migrations/015_las2.sql'));
ok(true,'015 kördes, och kan köras två gånger');
{const before=g(A);r=save(A,{...before,lvl:60,xp:999999,pts:500,base:{...(before.base||{}),str:9999},stats:{wins:1000},hp:99999,tid:99999,school:40,race:'odo',bio:'hej'});
 const d=g(A);ok(r.ok&&d.lvl===before.lvl&&d.xp===before.xp&&d.pts===before.pts&&JSON.stringify(d.base)===JSON.stringify(before.base)&&d.race===before.race&&d.hp===before.hp&&d.bio==='hej','grad, erfarenhet, poäng, egenskaper, ras och KP ändras inte från webbläsaren, men biografin sparas')}
save(A,{...g(A),dead:Date.now()});
ok(/För många/.test(err(A,`select public.save_gladiator(${ver(A)},'${JSON.stringify(glad('Fuskare',{base:{str:500}}))}'::jsonb)`)),'en ny gladiator med fler än 150 egenskapspoäng nekas');
ok(/Ogiltig ras/.test(err(A,`select public.save_gladiator(${ver(A)},'${JSON.stringify(glad('Odöd',{race:'odo',base:{str:10}}))}'::jsonb)`)),'en ny gladiator med en ras som inte går att välja nekas');
r=save(A,glad('Ny',{lvl:40,xp:5,pts:99,base:{str:80,hal:70},school:9,stats:{wins:5}}));
{const d=g(A);ok(r.ok&&d.lvl===1&&d.xp===0&&d.pts===0&&d.school===1&&!d.stats.wins&&d.base.str===80,'en ny gladiator börjar på grad 1 med sina 150 poäng')}
psql(null,join(ROOT,'supabase/migrations/015_las2_down.sql'));
r=save(A,{...g(A),pts:3});ok(g(A).pts===3,'015_las2_down: utvecklingen går att spara igen');
console.log(fails?`\n${fails} TEST MISSLYCKADES`:'\nALLA LÅSTESTER KLARA');
process.exit(fails?1:0);
