// Fas 4.3: auktioner på servern (migrering 008). Bara SQL, ingen Edge Function.
// Kör från repots rot: node tests/server/auction_test.mjs
import {execFileSync,spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..','..'),DB='harena_auk';
const A='00000000-0000-0000-0000-00000000000a',B='00000000-0000-0000-0000-00000000000b',Cc='00000000-0000-0000-0000-00000000000c';
let fails=0;const ok=(c,t)=>{console.log((c?'OK   ':'FEL  ')+t);if(!c)fails++};
const psql=(sql,file,flags=[])=>execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-v','ON_ERROR_STOP=1','-q',...flags,'-d',DB,...(file?['-f',file]:[])],{encoding:'utf8',input:file?'':sql,stdio:['pipe','pipe','pipe'],maxBuffer:64e6});
const q1=sql=>psql(sql,null,['-A','-t']).trim();
const as=(uid,sql)=>q1(`begin; set local role authenticated; select set_config('request.jwt.claims','{"sub":"${uid}","role":"authenticated"}',true) \\g /dev/null\n${sql}; commit;`);
const J=(uid,sql)=>JSON.parse(as(uid,sql));
const asAsync=(uid,sql)=>new Promise(res=>{const p=spawn('psql',['-h','/tmp','-p','5433','-U','postgres','-q','-A','-t','-d',DB]);let o='',e='';p.stdout.on('data',d=>o+=d);p.stderr.on('data',d=>e+=d);p.on('close',()=>res((o+e).trim()));
  p.stdin.end(`begin; set local role authenticated; select set_config('request.jwt.claims','{"sub":"${uid}","role":"authenticated"}',true) \\g /dev/null\n${sql}; commit;`)});

execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-q','-c',`drop database if exists ${DB}`,'-c',`create database ${DB}`],{stdio:'ignore'});
for(const f of ['tests/sql/supabase_mock.sql','supabase/migrations/000_init.sql','supabase/migrations/001_strider.sql','supabase/migrations/002_server_las.sql','supabase/migrations/003_bestar.sql','supabase/migrations/004_turneringar.sql','supabase/migrations/005_meriter.sql','supabase/migrations/006_turneringstaktik.sql','supabase/migrations/007_ekonomi.sql'])psql(null,join(ROOT,f));
const glad=(uid,name,o={})=>({name,race:'man',lvl:10,gold:1000,inv:[{u:1,id:'w_sva_0_0',ench:[]},{u:2,id:'w_yxa_0_0',ench:['x']},{u:3,id:'w_sta_0_0',ench:[]}],eq:{main:3},nu:4,mats:{jarn:10},stats:{},...o});
const save=(uid,S)=>{const ver=+(q1(`select coalesce((select ver from public.gladiators where user_id='${uid}'),0)`)||0);as(uid,`select public.save_gladiator(${ver},'${JSON.stringify(S).replace(/'/g,"''")}'::jsonb)`)};
save(A,glad(A,'Anna'));save(B,glad(B,'Bertil'));save(Cc,glad(Cc,'Cesar'));
// En gammal auktion från före 008
as(A,`insert into public.auctions (seller,seller_name,item,price) values ('${A}','Anna','{"id":"w_sva_0_0","n":"Gammal"}',50)`);
psql(null,join(ROOT,'supabase/migrations/008_auktioner.sql'));psql(null,join(ROOT,'supabase/migrations/008_auktioner.sql'));
ok(true,'migrering 008 kördes, och kan köras två gånger');
ok(q1(`select start_price||':'||buyout||':'||(ends_at>now()) from public.auctions where price=50`)==='50:50:true','gamla auktioner får startpris, utköpspris och sluttid');
const g=uid=>JSON.parse(q1(`select data from public.gladiators where user_id='${uid}'`));
const sumOk=uid=>+q1(`select coalesce(sum(delta),0) from public.ledger where user_id='${uid}'`)===g(uid).gold;

ok(/permission denied/.test((()=>{try{as(A,`insert into public.auctions (seller,seller_name,item,price,start_price,ends_at) values ('${A}','x','{}',1,1,now())`);return ''}catch(e){return String(e.stderr)}})()),'spelare kan inte skriva direkt i auktionstabellen');

// Lägg ut
let r=J(A,`select public.auction_create(1,null,null,100,300,24,'Träsvärd')`);
ok(r.ok&&!r.data.inv.some(i=>i.u===1),'föremålet tas ur förrådet när det läggs ut');
const a1=+q1(`select max(id) from public.auctions`);
r=J(A,`select public.auction_create(3,null,null,100,null,24,'x')`);ok(!r.ok&&/bär/.test(r.error),'ett föremål som bärs kan inte läggas ut');
r=J(A,`select public.auction_create(2,null,null,100,null,24,'x')`);ok(!r.ok&&/[Bb]esvärjda/.test(r.error),'besvärjda föremål kan inte läggas ut');
r=J(A,`select public.auction_create(99,null,null,100,null,24,'x')`);ok(!r.ok,'ett föremål som inte finns kan inte läggas ut');
r=J(A,`select public.auction_create(null,'jarn',4,10,null,6,'Järn')`);ok(r.ok&&r.data.mats.jarn===6,'material: antalet dras');
const a2=+q1(`select max(id) from public.auctions`);
r=J(A,`select public.auction_create(null,'jarn',40,10,null,6,'Järn')`);ok(!r.ok,'mer material än man har nekas');
r=J(A,`select public.auction_create(null,'jarn',1,10,5,6,'Järn')`);ok(!r.ok&&/Utköp/.test(r.error),'utköpspris under startpris nekas');

// Bud
r=J(A,`select public.auction_bid(${a1},200)`);ok(!r.ok&&/egen/.test(r.error),'man kan inte bjuda på sin egen vara');
r=J(B,`select public.auction_bid(${a1},50)`);ok(!r.ok&&/minst 100/.test(r.error),'budet måste vara minst startpriset');
r=J(B,`select public.auction_bid(${a1},120)`);ok(r.ok&&r.data.gold===880,'bud: silvret dras direkt');
r=J(Cc,`select public.auction_bid(${a1},121)`);ok(!r.ok&&/minst 126/.test(r.error),'nästa bud måste vara 5 % högre');
r=J(Cc,`select public.auction_bid(${a1},150)`);ok(r.ok&&g(B).gold===1000&&g(Cc).gold===850,'överbjuden: förra budgivaren får tillbaka sitt silver');
ok(q1(`select count(*) from public.notices where user_id='${B}' and text like '%överbjuden%'`)==='1','den överbjudna får en notis');
// Utköp via bud
r=J(B,`select public.auction_bid(${a1},999)`);
ok(r.ok&&g(B).inv.some(i=>i.id==='w_sva_0_0'&&i.u>=4)&&g(B).gold===700&&g(Cc).gold===1000&&g(A).gold===1300,'bud över utköpspriset blir utköp: varan till köparen, silver till säljaren, budgivaren får tillbaka');
ok(q1(`select status||':'||winner_name from public.auctions where id=${a1}`)==='sold:Bertil','auktionen är såld');
r=J(Cc,`select public.auction_buyout(${a1})`);ok(!r.ok,'en såld vara kan inte köpas igen');

// Två köpare samtidigt
{r=J(A,`select public.auction_create(null,'jarn',1,10,100,6,'Järn')`);const id=+q1(`select max(id) from public.auctions`);
 const res=await Promise.all([asAsync(B,`select public.auction_buyout(${id})`),asAsync(Cc,`select public.auction_buyout(${id})`)]);
 const okN=res.filter(x=>/"ok": ?true/.test(x)).length;ok(okN===1&&g(A).mats.jarn===5&&(g(B).mats.jarn||0)+(g(Cc).mats.jarn||0)===21,'två köpare samtidigt: en får varan, den andra behåller sitt silver')}

// Dra tillbaka
r=J(B,`select public.auction_withdraw(${a2})`);ok(!r.ok,'bara säljaren kan dra tillbaka');
r=J(A,`select public.auction_withdraw(${a2})`);ok(r.ok&&r.data.mats.jarn===9,'säljaren drar tillbaka och får tillbaka materialet');
{r=J(A,`select public.auction_create(null,'jarn',2,10,null,6,'Järn')`);const id=+q1(`select max(id) from public.auctions`);J(B,`select public.auction_bid(${id},10)`);
 r=J(A,`select public.auction_withdraw(${id})`);ok(!r.ok&&/bud/.test(r.error),'en auktion med bud kan inte dras tillbaka');
 // Avslut efter sluttid och tre minuter utan nya bud
 psql(`update public.auctions set ends_at=now()-interval '1 minute', last_bid_at=now()-interval '1 minute' where id=${id}`);
 as(Cc,`select public.auction_settle()`);ok(q1(`select status from public.auctions where id=${id}`)==='open','auktionen avslutas inte förrän budet har legat still i tre minuter');
 r=J(Cc,`select public.auction_bid(${id},20)`);ok(r.ok,'det går att bjuda under de tre minuterna');
 psql(`update public.auctions set last_bid_at=now()-interval '4 minutes' where id=${id}`);
 const n=+as(B,`select public.auction_settle()`);ok(n===1&&q1(`select status||':'||winner_name from public.auctions where id=${id}`)==='sold:Cesar'&&g(Cc).mats.jarn>=2,'efter tre minuter avslutas auktionen och högsta budgivaren får varan')}
{r=J(A,`select public.auction_create(null,'jarn',1,10,null,1,'Järn')`);const id=+q1(`select max(id) from public.auctions`);const before=g(A).mats.jarn;
 psql(`update public.auctions set ends_at=now()-interval '1 minute' where id=${id}`);as(B,`select public.auction_settle()`);
 ok(q1(`select status from public.auctions where id=${id}`)==='unsold'&&g(A).mats.jarn===before+1,'utan bud går varan tillbaka till säljaren')}
ok([A,B,Cc].every(sumOk),'summan i loggen stämmer med silvret för alla tre');
ok(+q1(`select count(*) from public.ledger where ref like 'auktion:%'`)>=8,'auktionernas silverflyttar loggas med referens');
console.log(fails?`\n${fails} TEST MISSLYCKADES`:'\nALLA AUKTIONSTESTER KLARA');
process.exit(fails?1:0);
