// Vadslagning på turneringar (migrering 017). Bara SQL.
// Kör från repots rot: node tests/server/vad_test.mjs
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
import {readdirSync} from 'node:fs';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..','..'),DB='harena_vad';
const U={a:'00000000-0000-0000-0000-00000000000a',b:'00000000-0000-0000-0000-00000000000b',c:'00000000-0000-0000-0000-00000000000c'};
let fails=0;const ok=(c,t)=>{console.log((c?'OK   ':'FEL  ')+t);if(!c)fails++};
const psql=(sql,file,flags=[])=>execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-v','ON_ERROR_STOP=1','-q',...flags,'-d',DB,...(file?['-f',file]:[])],{encoding:'utf8',input:file?'':sql,stdio:['pipe','pipe','pipe'],maxBuffer:64e6});
const q1=sql=>psql(sql,null,['-A','-t']).trim();
const as=(uid,sql)=>q1(`begin; set local role authenticated; select set_config('request.jwt.claims','{"sub":"${uid}","role":"authenticated"}',true) \\g /dev/null\n${sql}; commit;`);
const svc=sql=>q1(`begin; set local role service_role; select set_config('request.jwt.claims','{"role":"service_role"}',true) \\g /dev/null\n${sql}; commit;`);
const J=(uid,sql)=>JSON.parse(as(uid,sql));

execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-q','-c',`drop database if exists ${DB}`,'-c',`create database ${DB}`],{stdio:'ignore'});
psql(null,join(ROOT,'tests/sql/supabase_mock.sql'));
const migs=readdirSync(join(ROOT,'supabase/migrations')).filter(f=>/^\d{3}_.*\.sql$/.test(f)&&!/_down/.test(f)).sort();
for(const f of migs)psql(null,join(ROOT,'supabase/migrations',f));
psql(null,join(ROOT,'supabase/migrations/017_vadslagning.sql'));ok(true,'alla migreringar kördes, och 017 kan köras två gånger');
psql(`update public.profiles set is_admin=true where id='${U.a}'`);
const g=uid=>JSON.parse(q1(`select data from public.gladiators where user_id='${uid}'`));
for(const [k,n] of Object.entries({a:'Anna',b:'Bertil',c:'Cesar'}))psql(`insert into public.gladiators(user_id,name,race,lvl,data,ver) values ('${U[k]}','${n}','man',5,'{"name":"${n}","race":"man","lvl":5,"gold":1000,"inv":[],"eq":{},"stats":{}}',1)`);
const inMin=m=>new Date(Date.now()+m*60000).toISOString();
const create=o=>+as(U.a,`select public.tour_create('${JSON.stringify({name:'Vadturneringen',lo:1,hi:10,max_slots:8,fee:0,starts_at:inMin(30),...o})}'::jsonb)`);
const bet=(uid,tid,pick,n)=>J(uid,`select public.bet_place(${tid},'${pick}',${n})`);
const pool=(uid,tid)=>J(uid,`select public.bet_pool(${tid})`);
const finish=(tid,players,win)=>svc(`select public.apply_tournament(${tid},'done','[]'::jsonb,'${JSON.stringify({players:players.map(u=>({uid:u})),winUids:win,winner:['x']})}'::jsonb)`);

const t1=create();as(U.a,`select public.tour_signup(${t1})`);as(U.b,`select public.tour_signup(${t1})`);
let r=bet(U.c,t1,U.c,100);ok(!r.ok&&/inte anmäld/.test(r.error),'man kan bara satsa på en anmäld gladiator');
r=bet(U.a,t1,U.a,300);ok(r.ok&&g(U.a).gold===700,'Anna satsar 300 sm på sig själv, silvret dras');
r=bet(U.b,t1,U.a,100);ok(r.ok&&g(U.b).gold===900,'Bertil satsar 100 på Anna');
r=bet(U.c,t1,U.b,600);ok(r.ok&&g(U.c).gold===400,'Cesar satsar 600 på Bertil');
r=bet(U.c,t1,U.b,5000);ok(!r.ok&&/silver/.test(r.error),'man kan inte satsa mer än man har');
let p=pool(U.b,t1);ok(p.total===1000&&p.per[U.a]===400&&p.per[U.b]===600&&p.mine.length===1,'potten visar summan per gladiator och bara mina egna vad');
ok(/permission denied/.test((()=>{try{as(U.c,`insert into public.tournament_bets(tournament_id,user_id,pick,amount) values (${t1},'${U.c}','${U.c}',1)`);return ''}catch(e){return String(e.stderr)}})()),'spelare kan inte skriva vad direkt i tabellen');
ok(q1(`select count(*) from public.tournament_bets`)==='3'&&as(U.b,`select count(*) from public.tournament_bets`)==='1','spelare ser bara sina egna vad');
// Anna vinner: potten 1000, huset tar 50, 950 delas på 400 (Anna 300, Bertil 100)
finish(t1,[U.a,U.b],[U.a]);
ok(g(U.a).gold===700+Math.floor(300*950/400),`Anna får ${Math.floor(300*950/400)} sm`);
ok(g(U.b).gold===900+Math.floor(100*950/400),`Bertil får ${Math.floor(100*950/400)} sm`);
ok(g(U.c).gold===400,'Cesar förlorade sin insats');
ok(+q1(`select count(*) from public.notices where text like '%vadslagningen%' or text like '%förlorade ditt vad%'`)===3,'alla får en notis om vadet');
ok(q1(`select count(*) from public.tournament_bets where payout is null`)==='0','alla vad är avräknade');
finish(t1,[U.a,U.b],[U.a]);ok(g(U.a).gold===700+Math.floor(300*950/400),'en turnering avräknas bara en gång');

// Inställd turnering: allt tillbaka
const t2=create();as(U.a,`select public.tour_signup(${t2})`);bet(U.b,t2,U.a,50);const b2=g(U.b).gold;
as(U.a,`select public.tour_cancel(${t2})`);ok(g(U.b).gold===b2+50,'inställd turnering: insatsen betalas tillbaka');
// Ingen satsade på segraren: allt tillbaka utan avgift
const t3=create();as(U.a,`select public.tour_signup(${t3})`);as(U.b,`select public.tour_signup(${t3})`);bet(U.c,t3,U.b,100);const c3=g(U.c).gold;
finish(t3,[U.a,U.b],[U.a]);ok(g(U.c).gold===c3+100,'ingen satsade på segraren: insatserna betalas tillbaka');
// Vad på någon som lämnade
const t4=create();as(U.a,`select public.tour_signup(${t4})`);as(U.b,`select public.tour_signup(${t4})`);bet(U.c,t4,U.b,70);as(U.b,`select public.tour_leave(${t4})`);const c4=g(U.c).gold;
finish(t4,[U.a],[U.a]);ok(g(U.c).gold===c4+70,'vad på en gladiator som lämnade turneringen betalas tillbaka');
// Stängt
const t5=create();as(U.a,`select public.tour_signup(${t5})`);psql(`update public.tournaments set starts_at=now()+interval '5 minutes' where id=${t5}`);
r=bet(U.b,t5,U.a,10);ok(!r.ok&&/stängt/.test(r.error),'vadslagningen stänger samtidigt som anmälan');
console.log(fails?`\n${fails} TEST MISSLYCKADES`:'\nALLA VADTESTER KLARA');
process.exit(fails?1:0);
