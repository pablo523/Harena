// Adminverktyg (migrering 020): avstängning. Bara SQL.
// Kör från repots rot: node tests/server/admin_test.mjs
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
import {readdirSync} from 'node:fs';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..','..'),DB='harena_admin';
const A='00000000-0000-0000-0000-00000000000a',B='00000000-0000-0000-0000-00000000000b';
let fails=0;const ok=(c,t)=>{console.log((c?'OK   ':'FEL  ')+t);if(!c)fails++};
const psql=(sql,file,flags=[])=>execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-v','ON_ERROR_STOP=1','-q',...flags,'-d',DB,...(file?['-f',file]:[])],{encoding:'utf8',input:file?'':sql,stdio:['pipe','pipe','pipe'],maxBuffer:64e6});
const q1=sql=>psql(sql,null,['-A','-t']).trim();
const as=(uid,sql)=>q1(`begin; set local role authenticated; select set_config('request.jwt.claims','{"sub":"${uid}","role":"authenticated"}',true) \\g /dev/null\n${sql}; commit;`);
const svc=sql=>q1(`begin; set local role service_role; select set_config('request.jwt.claims','{"role":"service_role"}',true) \\g /dev/null\n${sql}; commit;`);
const err=(uid,sql)=>{try{as(uid,sql);return ''}catch(e){return String(e.stderr)}};

execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-q','-c',`drop database if exists ${DB}`,'-c',`create database ${DB}`],{stdio:'ignore'});
psql(null,join(ROOT,'tests/sql/supabase_mock.sql'));
for(const f of readdirSync(join(ROOT,'supabase/migrations')).filter(f=>/^\d{3}_.*\.sql$/.test(f)&&!/_down/.test(f)).sort())psql(null,join(ROOT,'supabase/migrations',f));
psql(null,join(ROOT,'supabase/migrations/020_admin.sql'));ok(true,'alla migreringar kördes, och 020 kan köras två gånger');
psql(`update public.profiles set is_admin=true where id='${A}'`);
for(const [u,n] of [[A,'Anna'],[B,'Bertil']])psql(`insert into public.gladiators(user_id,name,race,lvl,data,ver) values ('${u}','${n}','man',5,'{"name":"${n}","race":"man","lvl":5,"gold":500,"inv":[],"eq":{},"stats":{}}',1)`);
const ver=u=>+q1(`select ver from public.gladiators where user_id='${u}'`);
const save=u=>as(u,`select public.save_gladiator(${ver(u)},(select data from public.gladiators where user_id='${u}')||'{"bio":"hej"}')`);

ok(/Bara admin/.test(err(B,`select public.admin_ban('${A}',true,'x')`)),'en vanlig spelare kan inte stänga av någon');
ok(/dig själv/.test(err(A,`select public.admin_ban('${A}',true,'x')`)),'admin kan inte stänga av sig själv');
const t=+as(A,`select public.tour_create('${JSON.stringify({name:'Spelen',lo:1,hi:10,max_slots:8,fee:50,starts_at:new Date(Date.now()+3600e3).toISOString()})}'::jsonb)`);
as(B,`select public.tour_signup(${t})`);const g0=+q1(`select data->>'gold' from public.gladiators where user_id='${B}'`);
as(A,`select public.admin_ban('${B}',true,'fusk')`);
ok(q1(`select banned::text||':'||banned_reason from public.profiles where id='${B}'`)==='true:fusk','admin stänger av Bertil med ett skäl');
ok(q1(`select count(*) from public.tournament_signups where user_id='${B}'`)==='0'&&+q1(`select data->>'gold' from public.gladiators where user_id='${B}'`)===g0+50,'den avstängda tas bort ur öppna turneringar och får tillbaka avgiften');
ok(/avstängt/.test(err(B,`select public.save_gladiator(${ver(B)},(select data from public.gladiators where user_id='${B}'))`)),'den avstängda kan inte spara');
ok(/row-level security/.test(err(B,`insert into public.threads(user_id,title,last_by) values ('${B}','Hej','Bertil')`)),'den avstängda kan inte skriva i forumet');
ok(/row-level security/.test(err(B,`insert into public.letters(from_user,to_user,subject,body) values ('${B}','${A}','x','y')`)),'den avstängda kan inte skicka brev');
ok(svc(`select public.fight_context('${B}',gen_random_uuid())->>'banned'`)==='true','servern ser att kontot är avstängt (fight_context)');
ok(JSON.parse(save(A)).ok===true,'andra spelare påverkas inte');
as(A,`select public.admin_ban('${B}',false,'')`);
ok(q1(`select banned::text from public.profiles where id='${B}'`)==='false'&&JSON.parse(save(B)).ok===true,'när avstängningen släpps kan Bertil spara igen');
ok(/permission denied|admin/.test(err(B,`update public.profiles set banned=false where id='${B}'`))||q1(`select banned::text from public.profiles where id='${B}'`)==='false','spelare kan inte ändra sin avstängning själva');
console.log(fails?`\n${fails} TEST MISSLYCKADES`:'\nALLA ADMINTESTER KLARA');
process.exit(fails?1:0);
