// Fas 4: klanens silver och förråd (migrering 010). Bara SQL.
// Kör från repots rot: node tests/server/klan_test.mjs
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
import {readdirSync} from 'node:fs';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..','..'),DB='harena_klan';
const A='00000000-0000-0000-0000-00000000000a',B='00000000-0000-0000-0000-00000000000b',C='00000000-0000-0000-0000-00000000000c';
let fails=0;const ok=(c,t)=>{console.log((c?'OK   ':'FEL  ')+t);if(!c)fails++};
const psql=(sql,file,flags=[])=>execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-v','ON_ERROR_STOP=1','-q',...flags,'-d',DB,...(file?['-f',file]:[])],{encoding:'utf8',input:file?'':sql,stdio:['pipe','pipe','pipe'],maxBuffer:64e6});
const q1=sql=>psql(sql,null,['-A','-t']).trim();
const as=(uid,sql)=>q1(`begin; set local role authenticated; select set_config('request.jwt.claims','{"sub":"${uid}","role":"authenticated"}',true) \\g /dev/null\n${sql}; commit;`);
const J=(uid,sql)=>JSON.parse(as(uid,sql));
const err=(uid,sql)=>{try{as(uid,sql);return ''}catch(e){return String(e.stderr)}};

execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-q','-c',`drop database if exists ${DB}`,'-c',`create database ${DB}`],{stdio:'ignore'});
psql(null,join(ROOT,'tests/sql/supabase_mock.sql'));
const migs=readdirSync(join(ROOT,'supabase/migrations')).filter(f=>/^\d{3}_.*\.sql$/.test(f)&&!/_down/.test(f)&&f<'010').sort();
for(const f of migs)psql(null,join(ROOT,'supabase/migrations',f));
const save=(uid,S)=>{const ver=+(q1(`select coalesce((select ver from public.gladiators where user_id='${uid}'),0)`)||0);as(uid,`select public.save_gladiator(${ver},'${JSON.stringify(S).replace(/'/g,"''")}'::jsonb)`)};
const glad=(n,o={})=>({name:n,race:'man',lvl:10,gold:1000,inv:[{u:1,id:'w_sva_0_0',ench:[]},{u:2,id:'w_yxa_0_0',ench:[]}],eq:{main:2},nu:3,mats:{},stats:{},...o});
save(A,glad('Anna'));save(B,glad('Bertil'));save(C,glad('Cesar'));
// En notis med silver från före 010
psql(`insert into public.notices (user_id,kind,text,gold) values ('${B}','sale','Gammal försäljning',77)`);
psql(null,join(ROOT,'supabase/migrations/010_klan.sql'));psql(null,join(ROOT,'supabase/migrations/010_klan.sql'));psql(null,join(ROOT,'supabase/migrations/011_klanbygg.sql'));psql(null,join(ROOT,'supabase/migrations/011_klanbygg.sql'));
ok(true,'migrering 010 kördes, och kan köras två gånger');
const g=uid=>JSON.parse(q1(`select data from public.gladiators where user_id='${uid}'`));
const clan=()=>JSON.parse(q1(`select data from public.clans where id='lejon'`));
const sumOk=uid=>+q1(`select coalesce(sum(delta),0) from public.ledger where user_id='${uid}'`)===g(uid).gold;
ok(g(B).gold===1077&&q1(`select count(*) from public.notices where gold>0`)==='0','olästa notiser med silver betalades ut av migreringen');
ok(/row-level security|violates/.test(err(A,`insert into public.notices (user_id,from_user,kind,text,gold) values ('${A}','${A}','info','gratis',100000)`)),'en spelare kan inte skicka en notis med silver');

// Grunda
{const S=g(C);S.gold=50;save(C,S);ok(/200/.test(err(C,`select public.clan_create('fattig','Fattiga','')`)),'att grunda en klan kräver 200 silvermynt')}
as(A,`select public.clan_create('lejon','Lejonen','')`);ok(g(A).gold===800,'att grunda en klan drar 200 silvermynt i databasen');
psql(`update public.gladiators set clan='lejon' where user_id in ('${B}')`);

// Skänk
let r=J(B,`select public.clan_donate('lejon',300)`);ok(r.ok&&g(B).gold===777&&clan().bank===300&&clan().contrib[B].sm===300,'skänk: silvret dras och kassan ökar');
r=J(B,`select public.clan_donate('lejon',100000)`);ok(!r.ok,'man kan inte skänka mer än man har');
r=J(C,`select public.clan_donate('lejon',10)`);ok(!r.ok&&/inte med/.test(r.error),'bara medlemmar kan skänka');

// Skatt
psql(`update public.clans set data=jsonb_set(data,'{tax}','10') where id='lejon'`);
r=J(B,`select public.clan_tax('lejon')`);ok(r.ok&&r.paid===77&&g(B).gold===700&&clan().bank===377,'skatt: 10 % av silvret dras en gång');
r=J(B,`select public.clan_tax('lejon')`);ok(r.ok&&r.paid===0&&g(B).gold===700,'skatten dras inte två gånger samma dag');

// Utbetalning
as(A,`select public.clan_pay('lejon','${B}',100)`);ok(g(B).gold===800&&clan().bank===277,'utbetalning från kassan går direkt till mottagaren');
ok(/kassan/.test(err(B,`select public.clan_pay('lejon','${B}',100)`)),'bara den som får hantera kassan kan betala ut');

// Förråd
r=J(B,`select public.clan_store_put('lejon',2)`);ok(!r.ok&&/bär/.test(r.error),'ett föremål som bärs kan inte lämnas');
r=J(B,`select public.clan_store_put('lejon',1)`);ok(r.ok&&!g(B).inv.some(i=>i.u===1)&&clan().store.length===1,'lämna i förrådet: föremålet flyttas från gladiatorn');
// Klienten försöker lägga till föremål i förrådet via clan_update
{const c=JSON.parse(q1(`select json_build_object('ver',ver,'data',data) from public.clans where id='lejon'`));const d=c.data;d.store=[...d.store,{id:'w_sva_9_0',ench:[],by:'fusk'}];d.taxPaid={};
 as(A,`select public.clan_update('lejon',${c.ver},'${JSON.stringify(d).replace(/'/g,"''")}'::jsonb)`);ok(clan().store.length===1&&clan().taxPaid[B],'clan_update kan inte längre ändra förrådet eller skatten')}
r=J(A,`select public.clan_store_take('lejon',0)`);ok(r.ok&&g(A).inv.some(i=>i.id==='w_sva_0_0'&&i.u>=3)&&clan().store.length===0,'hämta från förrådet: föremålet flyttas till gladiatorn');
r=J(A,`select public.clan_store_take('lejon',0)`);ok(!r.ok,'samma föremål kan inte hämtas två gånger');
// Klanbyggnader och gruva (011)
{const S=g(B);S.tid=100;S.gold=5000;save(B,S);
 r=J(B,`select public.clan_work('lejon','for',60,0)`);ok(r.ok&&g(B).tid===40&&clan().build.for.r===60,'arbete: rundorna dras och byggnaden växer');
 r=J(B,`select public.clan_work('lejon','sov',0,700)`);ok(r.ok&&g(B).gold===4300&&clan().build.sov.sm===700,'silver till en byggnad dras från gladiatorn');
 r=J(B,`select public.clan_work('lejon','sov',0,5000)`);ok(r.ok&&clan().build.sov.sm===800&&g(B).gold===4200,'man betalar aldrig mer än vad som saknas');
 psql(`update public.gladiators set data=jsonb_set(data,'{tid}','2000') where user_id='${B}'`);
 r=J(B,`select public.clan_work('lejon','sov',2000,0)`);ok(r.ok&&r.lv===2&&clan().build.sov.lv===2&&clan().build.sov.r===0,'när kraven är uppfyllda byggs den ut en nivå');
 r=J(B,`select public.clan_work('lejon','fusk',10,0)`);ok(!r.ok,'okänd byggnad nekas');
 r=J(C,`select public.clan_work('lejon','for',10,0)`);ok(!r.ok,'bara medlemmar kan arbeta');
 const b0=clan().bank;const m=+as(B,`select public.clan_mine('lejon')`);ok(m===60&&clan().bank===b0+60,'gruvan ger 60 sm per nivå till kassan');
 ok(+as(A,`select public.clan_mine('lejon')`)===0&&clan().bank===b0+60,'gruvan ger bara silver en gång per dag');
 const c=JSON.parse(q1(`select json_build_object('ver',ver,'data',data) from public.clans where id='lejon'`));const d=c.data;d.build.sov.lv=8;d.mineDay='x';
 as(A,`select public.clan_update('lejon',${c.ver},'${JSON.stringify(d).replace(/'/g,"''")}'::jsonb)`);ok(clan().build.sov.lv===2&&clan().mineDay!=='x','clan_update kan inte längre ändra byggnaderna eller gruvan')}
ok([A,B,C].every(sumOk),'summan i loggen stämmer med silvret för alla');
console.log(fails?`\n${fails} TEST MISSLYCKADES`:'\nALLA KLANTESTER KLARA');
process.exit(fails?1:0);
