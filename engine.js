/* ===================== HARENA – regler och stridsmotor ===================== */
/* ---------- slump och tid ----------
   All slump i motorn går via rand(). Normalt är det Math.random, men en strid kan
   köras med en seedad generator (mulberry32) så att samma seed alltid ger samma
   strid. Klockan kan också låsas, så att ålder och mixturer räknas likadant. */
let RNG=Math.random,CLOCK=null;
const rand=()=>RNG(),now=()=>CLOCK==null?Date.now():CLOCK;
function mulberry32(seed){let a=seed>>>0;return function(){a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
// Kör fn med en viss slumpgenerator (och eventuellt fast klocka). Återställer efteråt.
function withRng(rng,fn,at){const r0=RNG,c0=CLOCK;if(rng)RNG=typeof rng==='number'?mulberry32(rng):rng;if(at!=null)CLOCK=at;try{return fn()}finally{RNG=r0;CLOCK=c0}}
const rnd=(a,b)=>a+Math.floor(rand()*(b-a+1)),pick=a=>a[Math.floor(rand()*a.length)],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tpl=inst=>inst?ITEMS[inst.id]:null;

/* ---------- ålder ---------- */
function ageStage(c){const r=race(c.race);if(!c.born||!r.age)return 0;const d=(now()-c.born)/864e5;let s=0;r.age.forEach((t,i)=>{if(t!=null&&d>=t)s=i+1});return s}
function ageMods(c){const r=race(c.race),s=ageStage(c),o={hal:0,str:0,uth:0,ini:0,und:0,sk:0,led:0,inl:0,pro:0};for(let i=0;i<s;i++){const a=r.am[i];if(!a)continue;['hal','str','uth','ini','und','sk','led','inl','pro'].forEach((k,j)=>o[k]+=a[j])}return o}

/* ---------- utrustning ---------- */
const EQS=['main','off','huv','axl','bro','han','ben','fot','man','hal','rin','arm','amu','orn'];
function getEq(c,slot){const v=c.eq&&c.eq[slot];if(v==null)return null;if(typeof v==='object')return v;return (c.inv||[]).find(i=>i.u===v)||null}
function bonuses(c){const b={};const add=o=>{for(const k in o)b[k]=(b[k]||0)+o[k]};
 EQS.forEach(s=>{const i=getEq(c,s);if(!i)return;const t=tpl(i);if(!t)return;add(t.bon||{});(i.ench||[]).forEach(e=>add(ITEMS[e].bon))});
 (c.mix||[]).forEach(m=>{if(m.until>now())add(ITEMS[m.id].bon)});
 (c.ach||[]).forEach(a=>{const d=ACH.find(x=>x.id===a);if(d&&d.bon)add(d.bon)});
 if(c.static)add(c.static);
 return b}
const WRED=[49,76,102,127,151,175,198,222,245,269,294,319,345,372,401,432,466,503,546,597,660,746,888];
function wRed(str){let n=0;while(n<WRED.length&&str>=WRED[n])n++;return n}
function totBonus(c,r){const o={},b=c.base||{},rm=k=>1+(r.m[k]||0)/100,grp=(ks,rate)=>{ks.forEach(k=>{let src=0;ks.forEach(j=>{if(j!==k)src+=(b[j]||0)*rm(j)});const cap=(b[k]||0)*Math.min(1,rm(k));o[k]=Math.min(cap,src*rate)})};
 grp(['hal','str','uth'],r.id==='gob'?.0425:.02);grp(['ini','und',...SKILLS.map(x=>x[0])],.04);return o}
function brkOf(k,t){if(!t||!t.brk)return t?t.brk||0:0;const sk=t.cat==='shield'?k.e.sko:k.e[t.type]||0,req=(t.req&&t.req.sk)||0;if(!req)return t.brk;return Math.round(t.brk*(1+clamp(.15*(sk/req-1),0,1)))}
function calc(c){
 const r=race(c.race),b=bonuses(c),ag=ageMods(c),form=c.form==null?100:c.form,fm=.75+.25*form/100,e={};
 const TB=totBonus(c,r);
 ALLK.forEach(k=>{const isSk=SKILLS.some(s=>s[0]===k);let v=(c.base[k]||0)*(1+(r.m[k]||0)/100)+(TB[k]||0);
  v*=1+((isSk?ag.sk:(ag[k]||0)))/100;if(['hal','str','uth','ini','und'].includes(k)||isSk)v*=fm;
  v+=(b[k]||0)+(isSk&&k!=='sko'?(b.sk||0):0)+(k==='sko'?(b.sk||0):0);
  v*=1+((b[k+'P']||0)+(isSk?(b.skP||0):0)+(b.allP||0))/100;e[k]=Math.max(0,Math.round(v))});
 if(r.id==='odl')e.inl=0;
 const main=tpl(getEq(c,'main'))||ITEMS.w_fist,offI=getEq(c,'off'),off=main.two?null:tpl(offI);
 let wt=r.w;EQS.forEach(s=>{const t=tpl(getEq(c,s));if(t&&t.wt)wt+=t.wt});wt+=(b.wt||0);wt=Math.max(0,wt-wRed(e.str));
 const armor={};SLOTS.forEach(([s])=>{const t=tpl(getEq(c,s));armor[s]=t?t.blk:0});
 const kpRaw=Math.round(e.hal);/* KP = hälsan efter rasens bonus (december 2026) */const kpCap=Math.round(5.5*Math.max(e.str,6));
 return{e,b,r,main,off,wt,wpen:Math.max(0,wt-18)/100,armor,kp:Math.min(kpRaw,kpCap),kpRaw,kpCap,
  rounds:Math.max(2,Math.round(.8*Math.pow(e.uth,.7))),tidMax:100+Math.round(e.uth*.5),
  critCh:Math.max(0,Math.min(r.pt[1]+18,r.pt[0]+e.tur*.16/(1+e.tur/250))+(b.critCh||0)+(main.crit?main.crit.ch:0)),
  critMax:Math.max(0,r.pt[1]+(b.critMax||0)+(main.crit?main.crit.max:0)+18),critDmg:(main.crit?main.crit.dmg:0)*100+(b.critDmg||0)+(r.id==='ork'?7:0),
  fum:clamp(5-e.dis*.05+(b.fum||0),.3,7),abs:(r.id==='dva'?1+Math.floor(c.lvl/10):0),ini:e.ini*(1-Math.max(0,wt-18)/100*.8),xpP:(b.xpP||0)}}

/* ---------- strid ---------- */
const PARTS={huv:['huvud','bakhuvud','panna','käke'],axl:['axel','skuldra'],bro:['bröstkorg','mage','revben','sida'],han:['handled','hand','underarm'],ben:['lår','knä','smalben','höft'],fot:['fot','vrist']};
const LOCW=SLOTS.map(s=>[s[0],s[2]]);
function hitLoc(){let x=rand()*100;for(const [s,w] of LOCW){if((x-=w)<0)return s}return 'bro'}
const SEVW=q=>q<.08?'skadas lätt':q<.16?'skadas':q<.28?'skadas allvarligt':'skadas svårt';
function mkF(c,side,opt={}){
 const k=calc(c),tac=opt.tac||c.tac||{p:'nor',s:'nor'};const ft={name:c.name,side,isP:!!opt.isP,race:c.race,lvl:c.lvl,k,
  hp:opt.hp!=null?Math.min(opt.hp,k.kp):k.kp,max:k.kp,tac,give:opt.give!=null?opt.give:.15,maxR:opt.maxR||k.rounds,role:opt.role||'',heal:opt.heal||0,
  main:{t:k.main,brk:brkOf(k,k.main)+(k.b.brk||0),dead:false},off:k.off?{t:k.off,brk:brkOf(k,k.off)+(k.off.cat==='shield'?(k.b.brk||0):0),dead:false}:null,
  st:{dodge:0,par:0,blk:0,dd:0,dt:0,maxhit:0,hits:0},out:null,fav:20,pet:opt.pet?(()=>{const ps=petStats(opt.pet);return{...ps,hp:ps.max,kind:opt.pet.kind,acted:0,burn:0}})():null,buff:{},sharp:0,drain:0,sand:0,fire:0,alvUp:false,eld:.2,eldN:0};
 if(opt.natural){ft.main.t=opt.natural;ft.off=null}
 return ft}
const TAC={nor:{ini:1,def:1,hit:0,pro:1},off:{ini:1.25,def:.85,hit:0,pro:1.3},def:{ini:.85,def:1.1,hit:0,pro:.7},ber:{ini:1.375,def:.7,hit:.06,pro:1.6}};
const TAC2={nor:{dmg:1,hit:0,ini:1,crit:1},tun:{dmg:1.15,hit:.07,ini:.95,crit:.75},lat:{dmg:.88,hit:-.05,ini:1.05,crit:1.15}};

function battle(A,B,opt={}){if(opt.rng||opt.now!=null)return withRng(opt.rng,()=>battleCore(A,B,opt),opt.now);return battleCore(A,B,opt)}
function battleCore(A,B,opt={}){
 const all=[...A,...B],out=[],dm=!!opt.death,watch=opt.watch||all.find(f=>f.isP)||null;let round=0;
 // Strukturerade händelser: samma fakta som rapporten, utan text. Kämpar anges med index i all.
 const evs=[],fi=f=>all.indexOf(f),ev=o=>{evs.push(o)};
 evs.push({t:'start',f:all.map((f,i)=>({i,side:f.side,name:f.name,race:f.race,lvl:f.lvl,hp:f.hp,max:f.max,main:f.main&&f.main.t?f.main.t.id:null,off:f.off&&f.off.t?f.off.t.id:null}))});
 const nm=f=>`<span class="${f.side===0?'p':'e'}">${esc(f.name)}</span>`,gen=f=>`<span class="${f.side===0?'p':'e'}">${esc(f.name)}${/[sxz]$/i.test(f.name)?'':'s'}</span>`;
 const wn=w=>`<i>${w.n.toLowerCase()}</i>`,wc=w=>`<i>${w.n[0].toUpperCase()+w.n.slice(1).toLowerCase()}</i>`;
 let buf=[],pa=null;const say=s=>buf.push(s);const flush=()=>{if(buf.length)out.push(`<p${pa!==null?` class="a${pa}"`:''}>${buf.join(' ')}</p>`);buf=[];pa=null};
 const alive=t=>t.filter(f=>!f.out);
 const fat=f=>Math.pow(clamp(round/f.maxR,0,1),1.5)*.25*(1-f.k.e.dis/(f.k.e.dis+120));
 const favL=v=>v<10?'iskall':v<30?'ljum':v<55?'varm':v<80?'het':'extatisk';
 function fav(f,n){if(f.race==='best'||f.out)return;const o=f.fav;f.fav=clamp(f.fav+n,0,100);
  if(o<55&&f.fav>=55&&!f.cheer){f.cheer=1;f.buff.dmg=1.06;say(`Publiken börjar skandera ${gen(f)} namn! ${nm(f)} växer av jublet.`)}
  if(o<85&&f.fav>=85&&!f.rose){f.rose=1;const h=Math.max(2,Math.round(f.max*.06));const h0=f.hp;f.hp=Math.min(f.max,f.hp+h);ev({t:'effect',k:'rose',f:fi(f),v:f.hp-h0,r:round});say(`En ros kastas ner på sanden till ${nm(f)}. Publikens kärlek läker ${h} KP.`)}
  if(o>=8&&f.fav<8&&!f.boo){f.boo=1;say(`Publiken buar ut ${nm(f)}.`)}}
 const petAlive=f=>f.pet&&f.pet.hp>0;
 function petAct(f){const p=f.pet;if(!petAlive(f)||p.acted||f.out)return;p.acted=1;if(rand()>p.act)return;const n2=p.ab==='dive'&&rand()<.35?2:1;
  for(let i=0;i<n2;i++){const T=target(f);if(!T)return;const pn=`<span class="${f.side===0?'p':'e'}"><i>${esc(p.name)}</i></span>`;
   const dc=clamp(T.k.e.und/(T.k.e.und+60+f.lvl*4),0,.5);if(rand()<dc){say(`${gen(f)} ${p.n.toLowerCase()} ${pn} kastar sig mot ${nm(T)}, som undviker.`);continue}
   const loc=hitLoc(),dmg=Math.max(1,rnd(...p.d)-Math.floor((T.k.armor[loc]||0)/2));T.hp=Math.max(0,T.hp-dmg);T.st.dt+=dmg;f.st.dd+=dmg;fav(f,2);
   say(`${pn} ${pick({eyes:['hackar','dyker ner mot','klöser'],bite:['biter','sliter i','hugger tänderna i'],tank:['drämmer ramen i','river'],burn:['sprutar glöd över','biter'],dive:['störtdyker mot','river med klorna i'],fire:['biter','slår svansen mot']}[p.ab])} ${nm(T)} (${dmg}).`);
   if(p.ab==='burn')T.burn=2;check(T)}}
 function petTakes(A0,T,w,hand){const p=T.pet,pn=`<span class="${T.side===0?'p':'e'}"><i>${esc(p.name)}</i></span>`;if(rand()<.2){say(`${pn} kastar sig emellan, men ${nm(A0)} missar ${p.n.toLowerCase()}.`);return}
  const dmg=Math.max(1,Math.round(dmgRoll(A0,w,false,hand)*.8));p.hp=Math.max(0,p.hp-dmg);say(`${pn} kastar sig emellan och tar smällen åt ${nm(T)} (${dmg}).${p.hp<=0?` ${pn} haltar skadad ut ur striden.`:''}`)}
 all.forEach(f=>{Object.assign(f.st,{dd:0,dt:0,maxhit:0,dodge:0,dodgeP:0,par:0,blk:0,blkP:0,miss:0,missP:0,crit:0,att:0,abs:0,hits:0});f.rs={dd:0,dt:0,max:0,dodge:0,par:0,blk:0,miss:0};
  if(!f.off&&!f.main.t.two&&f.main.t.cat==='weapon'&&f.race!=='best')f.off={t:ITEMS.w_knuck,brk:999,dead:false}});
 const lead=team=>{const ls=alive(team).map(f=>({f,l:f.k.e.led*(f.role==='lead'?1.4:1)*(f.buff.led||1)})).sort((a,b)=>b.l-a.l);team.forEach(f=>f.lb=0);if(team.length<2||!ls[0])return;const top=Math.min(20,ls[0].l/12);team.forEach(f=>{if(f!==ls[0].f)f.lb=top});if(ls[1])ls[0].f.lb=Math.min(20,ls[1].l/12)};
 const skillOf=(f,w)=>{if(!w||w.type==='none')return 8;const s=f.k.e[w.type]||0;return s*(1-f.k.wpen*.5)*(1+(f.lb||0)/100)*(f.buff.sk||1)};
 function target(f){const en=alive(f.side===0?B:A);if(!en.length)return null;if(en.length===1)return en[0];
  const w=en.map(x=>10+x.k.e.pro*TAC[x.tac.p].pro*(x.role==='prov'?1.6:1)+(opt.focus&&x.role===opt.focus[x.side]?40:0));let s=w.reduce((a,b)=>a+b,0),r=rand()*s;for(let i=0;i<en.length;i++){if((r-=w[i])<0)return en[i]}return en[0]}
 function finish(T,how){T.out=how;ev({t:'out',f:fi(T),how:how==='tired'&&dm?'down':how,r:round});
  if(how==='down'){const L=lastHit&&lastHit.A!==T?lastHit:null;say(`<span class="finb">${L?pick([`Det avgörande slaget! ${wc(L.w)} i ${gen(L.A)} hand träffar en sista gång.`,`${nm(L.A)} samlar sina sista krafter till ett förödande slag.`,`Ett sista, tungt slag från ${nm(L.A)} avgör striden.`])+' ':''}${dm?`${nm(T)} segnar ner i sanden och rör sig inte mer.`:`${nm(T)} segnar ner i sanden och orkar inte resa sig.`}</span>`)}
  if(how==='give')say(pick([`${nm(T)} kastar vapnet i sanden och ger upp.`,`${nm(T)} höjer handen och ger upp striden.`]));
  if(how==='tired'){say(dm?`${nm(T)} tappar andan helt och faller ihop. Motståndaren ger det sista slaget.`:`${nm(T)} tappar andan helt och faller ner på alla fyra. Orken är slut och striden är över.`);if(dm)T.out='down'}}
 const SEV=q=>q<.155?'mycket lätt':q<.355?'lätt':q<.455?'relativt svårt':q<.655?'svårt':q<1?'mycket svårt':'dödligt';const nat=w=>w.type==='nat'||w.type==='none';
 const PART={huv:[['huvudet','mot huvudet'],['tinningen','mot tinningen'],['käken','över käken'],['pannan','i pannan']],axl:[['axeln','i axeln'],['nyckelbenet','över nyckelbenet']],bro:[['bröstkorgen','över bröstkorgen'],['magen','i magen'],['revbenen','mellan revbenen'],['sidan','i sidan']],han:[['armen','i armen'],['handen','över handen'],['underarmen','över underarmen']],ben:[['låret','i låret'],['knät','mot knät'],['vaden','över vaden']],fot:[['foten','över foten'],['vristen','mot vristen']]};
 const VERB={yxa:['klyver','hugger i','biter sig in i'],sva:['hugger','skär','snittar'],ham:['krossar','dundrar in i','mosar'],sta:['dundrar in i','slår','drämmer till'],sti:['spetsar','genomborrar','sticker'],kat:['piskar','slår','river'],none:['slår','drämmer till','klipper till'],nat:['river','biter','klöser']};
 const verb=w=>pick(VERB[w.type]||VERB.none);
 const dh=(n,T,crit)=>`(<b class="dmg">${n}</b>)`;
 const bar=f=>{const q=Math.max(0,f.hp)/f.max,n=Math.round(q*10);return `<span class="hpb">${nm(f)} <span class="bar ${q<.25?'b1':q<.5?'b2':'b3'}">${'▰'.repeat(n)}<i>${'▱'.repeat(10-n)}</i></span> ${Math.max(0,f.hp)}/${f.max}</span>`};
 const CROWD=['Publiken vrålar!','Ett dån går genom läktarna.','Åskådarna reser sig ur bänkarna.','Någon på läktaren tappar sin vinbägare av förtjusning.','”Mer blod!” skriker publiken.','Läktarna skakar av jubel.'];
 const HURT2=[f=>`${nm(f)} vacklar till och blodet rinner fritt.`,f=>`${nm(f)} andas tungt och blod droppar ner i sanden.`,f=>`Det syns att ${nm(f)} har ont. Rörelserna blir stela.`],HURT4=[f=>`${nm(f)} står på darrande ben, blodig från topp till tå.`,f=>`${nm(f)} spottar blod och knappt orkar lyfta vapnet.`,f=>`${nm(f)} vinglar och ser ut att kunna falla när som helst.`];
 let lastHit=null,big={n:0};const ADJ={'mycket lätt':'mycket lätt','lätt':'lätt','relativt svårt':'relativt svår','svårt':'svår','mycket svårt':'mycket svår','dödligt':'dödlig'};
 const OPEN=[a=>`${a} sätter igång en attack mot`,a=>`Med ett vrål kastar sig ${a} över`,a=>`${a} väntar ut rätt ögonblick och gör sedan ett utfall mot`,a=>`Sanden sprutar när ${a} tar sats mot`,a=>`${a} rusar fram och anfaller`,a=>`Med full kraft går ${a} till angrepp mot`,a=>`${a} ser en öppning och slår mot`];
 function attack(A0,T,hand){
  const w=hand.t,S=skillOf(A0,w),req=w.req?w.req.sk:0,loc=hitLoc(),pt=pick(PART[loc]),part=pt[0],pp=pt[1];lastHit={A:A0,w};pa=A0.side;A0.st.att++;T.attd=(T.attd||0)+1;
  const intro=(A0.cont?pick([a=>`Utan att tveka fortsätter ${a} anfallet mot`,a=>`${a} kontrar direkt mot`,a=>`Med förnyad kraft attackerar ${a} igen och siktar på`]):pick(OPEN))(nm(A0))+' '+nm(T)+(w.id==='w_knuck'?' med knytnäven':w.id==='w_fist'?' med bara nävarna':'')+'.';A0.cont=1;
  const fumP=A0.k.fum+(w.id==='w_knuck'?15:0);
  if(petAlive(T)&&rand()<T.pet.taunt){say(intro);petTakes(A0,T,w,hand);return}
  if(rand()*100<fumP){A0.st.miss++;A0.rs.miss++;fav(A0,-6);ev({t:'fumble',a:fi(A0),d:fi(T),r:round});say(intro+' '+pick([`Svetten gör greppet halt och ${nm(A0)} fumlar med ${w.id==='w_knuck'?'sin knytnäve':wn(w)} mitt i hugget.`,`Publiken skrattar högt när ${nm(A0)} fumlar och nästan tappar balansen.`]));return}
  let miss=fat(A0)+(hand===A0.off&&w.id!=='w_knuck'?.12:0)+.07+.6*Math.max(0,1-S/(req*1.5+15))+A0.k.wpen*.25+TAC2[A0.tac.s].hit+TAC[A0.tac.p].hit+(A0.sand?.05:0)+(petAlive(T)&&T.pet.ab==='eyes'?.08:0);A0.sand=0;miss=clamp(miss,.02,.92);
  let mult=1,partial='';
  if(rand()<miss){A0.st.miss++;A0.rs.miss++;if(rand()<.4*clamp(S/(S+40)+A0.k.e.tur/150,.1,1)){mult=.4;partial='del';A0.st.missP++}else{fav(A0,-2);ev({t:'miss',a:fi(A0),d:fi(T),r:round});say(intro+' '+pick([`Slaget viner långt förbi ${nm(T)}.`,`${nm(A0)} missar med bred marginal.`,`Attacken träffar bara luft.`]));return}}
  let crit=!partial&&rand()*100<Math.min(A0.k.critMax,A0.k.critCh*TAC2[A0.tac.s].crit+(A0.sharp?75:0));if(A0.sharp&&!partial)A0.sharp=0;
  const scared=round===1&&A0.race==='tro'&&rand()<.65;
  if(!scared){const D=T.k.e.und*(1-fat(T)*1.5)*(1-T.k.wpen*1.6)*(1+(T.lb||0)/100)*TAC[T.tac.p].def;const dc=clamp(D/(D+S*1.8+15),0,.7);
   if(rand()<dc){T.st.dodge++;T.rs.dodge++;fav(T,4);ev({t:'dodge',a:fi(A0),d:fi(T),r:round});say(intro+' '+pick([`${nm(T)} vrider sig undan i sista stund.`,`${nm(T)} duckar smidigt och attacken går i tomma luften.`,`${nm(T)} tar ett snabbt kliv åt sidan och undviker.`])+(rand()<.2?' '+pick(['Publiken applåderar.','Ett imponerat sus går genom läktarna.']):''));
    if(T.race==='alv'&&!T.alvUp&&T.st.dodge>=(dm?4:2)){T.alvUp=true;T.buff.str=(T.buff.str||0)+Math.round(T.k.e.und*.15);say(`${nm(T)} fylls av självförtroende och slår nu hårdare!`)}
    if(T.race==='gob'&&rand()<.2){A0.sand=1;say(`${nm(T)} kastar sand i ögonen på ${nm(A0)}.`)}return}
   if(rand()<.06*dc*3){mult*=.5;partial=partial||'dodge';T.st.dodgeP++;T.st.dodge++;T.rs.dodge++}}
  else say(`${nm(T)} stelnar av skräck inför trollets väldiga gestalt och kan inte undvika.`);
  if(T.race==='gob'&&rand()<.2)A0.sand=1;
  const sh=T.off&&T.off.t.cat==='shield'&&!T.off.dead&&T.shAct>0?T.off:null;let defTxt='';
  if(sh){T.shAct--;const sk=T.k.e.sko,q=sk/Math.max(5,sh.t.req.sk||5),bq=q<1?.79*q*q*q:Math.min(.99,1-.21*Math.pow(q,-1.2)),am=1-.5*S/(S+sk+20),bw=1-Math.max(0,T.k.wt-20)*.012;
   const bc=clamp(bq*am*bw*(1-fat(T))+(T.tac.p==='def'?.12:T.tac.p==='off'?-.06:T.tac.p==='ber'?-.12:0),0,.95)*(w.kat?.75:1)*(1+(T.k.b.parP||0)/100);const raw=Math.round(dmgRoll(A0,w,crit,hand)*mult);
   if(rand()<bc){const abs=sh.t.abs*(1+.2*clamp(T.k.e.str/Math.max(1,sh.t.req.str||1)-1,0,1))+(T.k.b.abs||0),wear=Math.max(0,raw-abs);sh.brk-=wear;T.st.blk++;T.rs.blk++;A0.st.abs+=raw;fav(T,2);ev({t:'block',a:fi(A0),d:fi(T),r:round,raw,wear:Math.round(wear),broke:sh.brk<=0,crit:!!crit});
    say(intro+' '+`${nm(T)} tar emot slaget med ${wn(sh.t)}${crit?' trots en perfekt träff':''}. ${wear?`Skölden tar ${wear} i skada.`:'Skölden absorberar hela smällen.'}`);if(sh.brk<=0){sh.dead=true;say(`<b>${gen(T)} ${sh.t.n.toLowerCase()} spricker och faller i bitar!</b>`)}return}
   if(rand()<.06){mult*=.5;sh.brk-=Math.round(raw*.5);T.st.blkP++;defTxt=` ${nm(T)} får bara delvis upp skölden.`;if(sh.brk<=0)sh.dead=true}}
  else if(!crit){const offOk=T.off&&T.off.t.cat==='weapon'&&T.off.t.id!=='w_knuck'&&!T.off.dead&&T.offAct>0;const ph=offOk?'off':(!T.main.dead&&T.mainAct>0&&T.main.t.id!=='w_fist'?'main':(T.defx>0?'defx':null));
   if(ph){const hw=ph==='off'?T.off:T.main;const use=()=>{if(ph==='off')T.offAct--;else if(ph==='main')T.mainAct--;else T.defx--};
    const Sd=skillOf(T,hw.t)*(ph==='off'?.5:1);const pc=clamp(Sd/(Sd+S*1.8+10)*(1-T.k.wpen*1.2-fat(T))*TAC[T.tac.p].def,0,.6)*(1+(T.k.b.parP||0)/100);
    if(rand()<pc){use();T.st.par++;T.rs.par++;fav(T,3);const raw=Math.round(dmgRoll(A0,w,false,hand)*mult);hw.brk-=raw;A0.st.abs+=raw;ev({t:'parry',a:fi(A0),d:fi(T),r:round,raw,broke:hw.brk<=0&&hw.t.id!=='w_fist',off:ph==='off'});say(intro+' '+(nat(hw.t)?`${nm(T)} slår undan anfallet med ${wn(hw.t)}.`:pick([`${nm(T)} vrider ${wn(hw.t)} i rätt vinkel och parerar.`,`${nm(T)} möter anfallet och lyckas parera med ${wn(hw.t)}.`])+(nat(w)?'':' Stål gnistrar mot stål')+(nat(hw.t)?'':` och ${wn(hw.t)} tar ${raw} i skada.`)));
     if(hw.brk<=0&&hw.t.id!=='w_fist'){hw.dead=true;say(`<b>${gen(T)} ${hw.t.n.toLowerCase()} går sönder!</b>`);if(hw===T.main)T.main={t:ITEMS.w_fist,brk:999,dead:false}}return}
    defTxt=` ${nm(T)} försöker parera med ${wn(hw.t)} men misslyckas.`}}
  let d=dmgRoll(A0,w,crit,hand)*mult;if(A0.role==='dmg')d=d*1.07+A0.lvl/10;d*=A0.buff.dmg||1;if(T.tac.p==='ber')d*=1.05;
  d=Math.round(d);const blk=Math.floor((T.k.armor[loc]||0)*(w.type==="ham"?.65:1)),abs=T.k.abs;const dealt=Math.max(0,d-blk-abs);
  T.hp=Math.max(0,T.hp-dealt);T.st.dt+=dealt;T.rs.dt+=dealt;A0.st.dd+=dealt;A0.rs.dd+=dealt;A0.st.abs+=d-dealt;A0.st.maxhit=Math.max(A0.st.maxhit,dealt);A0.rs.max=Math.max(A0.rs.max,dealt);if(crit)A0.st.crit++;
  const sev=SEV(dealt/T.max),D=dh(dealt,T,crit),ab=d-dealt>0&&dealt?` <span class="arm">(rustningen tar ${d-dealt})</span>`:'';let res;if(dealt){A0.st.hits++;if(dealt>big.n)big={n:dealt,f:A0,w}}ev({t:'hit',a:fi(A0),d:fi(T),r:round,w:w.id,loc,dmg:dealt,raw:d,crit:!!crit,partial:partial||null,hp:Math.max(0,T.hp)});
  if(!dealt)res=`Slaget träffar ${part}, men rustningen tar hela smällen <span class="arm">(${d})</span>.`;
  else if(defTxt&&!crit&&!partial)res=`${wc(w)} ${verb(w)} ${nm(T)} ${pp}, som skadas ${sev} ${D}.${ab}`;
  else if(crit)res=`<br><span class="crit">PERFEKT TRÄFF!</span> ${nm(A0)} hittar en lucka i försvaret och ${wn(w)} ${verb(w)} ${nm(T)} ${pp}. ${nm(T)} skadas ${sev} ${D}.${ab}`;
  else if(partial==='del')res=`${nm(A0)} får bara in ett snett slag, men det träffar ${nm(T)} ${pp}, som skadas ${sev} ${D}.${ab}`;
  else if(partial==='dodge')res=`${nm(T)} hinner nästan undan men snuddas vid ${part} och skadas ${sev} ${D}.${ab}`;
  else res=pick([`${nm(T)} hinner varken undvika eller parera, och ${wn(w)} ${verb(w)} ${nm(T)} ${pp}. ${nm(T)} skadas ${sev} ${D}.${ab}`,`${nm(T)} försöker vika undan men är för långsam. ${wc(w)} ${verb(w)} ${nm(T)} ${pp}, som skadas ${sev} ${D}.${ab}`,`${wc(w)} ${verb(w)} ${nm(T)} ${pp}. Ett skrik av smärta hörs över arenan, och skadan är ${ADJ[sev]} ${D}.${ab}`,`Innan försvaret hinner upp ${verb(w)} ${gen(A0)} ${w.n.toLowerCase()} ${nm(T)} ${pp}. Skadan är ${ADJ[sev]} ${D}.${ab}`]);
  if(dealt>=T.max*.15&&rand()<.5)res+=' '+pick(CROWD);
  say(intro+defTxt+' '+res);if(crit)fav(A0,12);else if(dealt>=T.max*.15)fav(A0,6);else if(dealt>0)fav(A0,1);if(dealt>=T.max*.15)fav(T,-2);
  if(A0.race==='odo'&&A0.drain<2&&rand()<.1&&T.hp>0){const s=Math.max(1,Math.round(T.hp*.05));const a0=A0.hp;T.hp-=s;A0.hp=Math.min(A0.max,A0.hp+s);A0.drain++;ev({t:'effect',k:'drain',f:fi(A0),d:fi(T),v:s,g:A0.hp-a0,r:round});say(`${nm(A0)} dränerar livskraft ur ${nm(T)} (${s}).`)}
  check(T)}
 function dmgRoll(A0,w,crit,hand){const b=A0.k.b;let str=A0.k.e.str+(A0.buff.str||0);if(A0.race==='ork'&&A0.hp<A0.max*.9)str*=1.1;
  const kk=w.act>1?.055:w.two?.1:.088,P=(w.pot||10)*(A0.race==='tro'?1.15:1),cap=x=>x<=P?x:P+(x-P)*.3;
  const lo=cap(w.d[0]+(b.mind||0)+str*kk),hi=cap(Math.max(w.d[0],w.d[1]+(b.maxd||0))+str*kk);
  let raw=crit?hi*(1.5+A0.k.critDmg/100):lo+rand()*(hi-lo);
  raw*=TAC2[A0.tac.s].dmg;if(hand===A0.off)raw*=race(A0.race).off*.6;return raw}
 function check(T){if(T.out)return;if(T.hp<=0){alive(T.side===0?B:A).forEach(x=>fav(x,15));return finish(T,'down')}if(T.hp<T.max*.25&&!T.h4){T.h4=T.h2=1;say(pick(HURT4)(T))}else if(T.hp<T.max*.5&&!T.h2){T.h2=1;say(pick(HURT2)(T))}if(!dm&&T.hp<=T.max*T.give){fav(T,-25);finish(T,'give')}}
 const INI=[(a,b)=>`${a} öppnar den blodiga bataljen.`,(a,b)=>`Med ett blixtsnabbt ryck tar ${a} kontroll över situationen.`,(a,b)=>`Ett ögonblick av distraktion hos ${b} räcker för att ${a} ska hinna före.`,(a,b)=>`Publiken vrålar när ${a} är först att röra sig.`,(a,b)=>`En vindpust virvlar upp sand och ${a} tar chansen att anfalla först.`,(a,b)=>`${a} läser motståndarens rörelser och slår till först.`,(a,b)=>`${b} verkar ofokuserad och ${a} tar genast initiativet.`];
 {const gear=f=>{const a=[f.main.t,f.off&&f.off.t.id!=='w_knuck'?f.off.t:null].filter(x=>x&&x.id!=='w_fist').map(x=>x.n.toLowerCase());return a.length?(a.length===2&&a[0]===a[1]?`en ${a[0]} i varje hand`:a.join(' och ')):(f.race==='best'?'klor och tänder':'bara nävarna')};
  const who=f=>`${nm(f)}${f.race==='best'?'':`, ${(RACES.find(r=>r.id===f.race)||{n:''}).n.toLowerCase()} av grad ${f.lvl}`}, beväpnad med ${gear(f)}`;
  out.push(`<p class="ropen">${A.length===1&&B.length===1?`I det östra hörnet står ${who(A[0])}. Mittemot, i det västra hörnet, väntar ${who(B[0])}.`:`Lag 1: ${A.map(who).join('; ')}.<br>Lag 2: ${B.map(who).join('; ')}.`} ${pick(['Domaren höjer armen. Striden kan börja!','Ett horn ljuder över arenan.','Publiken håller andan när portarna slår igen.','Trummorna tystnar. Nu gäller det.'])}</p>`)}
 while(alive(A).length&&alive(B).length&&round<200){round++;if(round>1)out.push('</div>');out.push(`<div class="rcard"><p class="rd">Runda ${round}</p>`);ev({t:'round',r:round});lead(A);lead(B);
  for(const f of alive(all)){f.drain=0;f.buff.sk=1;f.buff.led=1;f.rs={dd:0,dt:0,max:0,dodge:0,par:0,blk:0,miss:0};if(f.pet)f.pet.acted=0;if(f.burn>0&&f.hp>0){f.burn--;f.hp=Math.max(0,f.hp-3);ev({t:'effect',k:'burn',f:fi(f),v:-3,r:round});say(`${nm(f)} brinner (3).`);check(f)}
   if(petAlive(f)&&f.pet.ab==='fire'&&round%3===0){const pn=esc(f.pet.name);for(const T of alive(f.side===0?B:A)){const v=rnd(2,5)+Math.floor(f.lvl/5);T.hp=Math.max(0,T.hp-v);say(`<i>${pn}</i> andas eld över ${nm(T)} (${v}).`);check(T)}}}
  for(const f of alive(all)){if(round>f.maxR&&!f.out){finish(f,'tired');continue}
   if(f.race==='man'&&rand()<.3){fav(f,3);f.buff.led=1.15;f.iniB=Math.max(10,f.k.e.ini*.15);say(`${nm(f)} känner sig inspirerad av stämningen på arenan och ger ifrån sig ett högt stridsrop.`)}else f.iniB=0;
   if(round===1&&f.race==='dva'&&rand()<.5){f.sharp=1;say(`${nm(f)} drar en bryne längs eggen på ${wn(f.main.t)}.`)}
   if(f.race==='odl'&&rand()<f.eld){f.eldN++;f.eld=f.eldN===1?.15:.1;const g=f.lvl<10?0:f.lvl<20?1:f.lvl<30?2:f.lvl<40?3:4,dmgR=[[1,3],[2,6],[5,9],[8,12],[11,15]][g],heR=[[3,5],[4,9],[8,11],[11,14],[13,17]][g];const x=rnd(0,3);
    if(x===0){const en=target(f);if(en){const v=rnd(...dmgR);en.hp=Math.max(0,en.hp-v);ev({t:'effect',k:'eld',f:fi(f),d:fi(en),v:-v,r:round});say(`Eldanden slår ner i ${nm(en)} (${v}).`);check(en)}}else if(x===1){const v=rnd(...heR);const h0=f.hp;f.hp=Math.min(f.max,f.hp+v);ev({t:'effect',k:'eld',f:fi(f),d:fi(f),v:f.hp-h0,r:round});say(`Eldanden läker ${nm(f)} (+${v}).`)}else if(x===2){f.buff.sk=1.3;say(`Eldanden leder ${gen(f)} hand.`)}else{const v=rnd(...heR);f.hp=Math.max(0,f.hp-v);ev({t:'effect',k:'eld',f:fi(f),d:fi(f),v:-v,r:round});say(`Eldanden bränner ${nm(f)} själv (${v}).`);check(f)}}
   if(f.heal&&!f.out){const mate=alive(f.side===0?A:B).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];if(mate&&mate.hp<mate.max){const v=Math.round(f.heal);const m0=mate.hp;mate.hp=Math.min(mate.max,mate.hp+v);ev({t:'effect',k:'heal',f:fi(f),d:fi(mate),v:mate.hp-m0,r:round});say(`${nm(f)} förbinder ${gen(mate)} sår (+${v}).`)}}}
  flush();
  const gs=()=>{let u=0;for(let q=0;q<6;q++)u+=rand();return (u-3)*1.414};const act=alive(all).map(f=>({f,i:(f.k.ini+(f.iniB||0))*(1+(f.lb||0)/100)*TAC[f.tac.p].ini*TAC2[f.tac.s].ini*(f.iniD||1)+gs()*4.3})).sort((a,b)=>b.i-a.i).map(x=>x.f);if(act[0])act[0].iniD=(act[0].iniD||1)*.97;
  ev({t:'ini',r:round,order:act.map(fi)});act.forEach(f=>{f.mainAct=f.main.dead?0:f.main.t.act;f.offAct=f.off&&f.off.t.cat==='weapon'&&!f.off.dead?f.off.t.act:0;f.shAct=f.off&&f.off.t.cat==='shield'&&!f.off.dead?1:0;f.defx=0;f.attacked=false;f.cont=0});
  if(act[0]){const other=act.find(x=>x.side!==act[0].side);if(other)say(pick(INI)(nm(act[0]),nm(other)));flush()}
  {const f=act.find(x=>x.race!=='best'&&rand()<.05*40/(40+x.k.e.dis));if(f){say(pick([`En irriterande humla? Något fångar ${gen(f)} uppmärksamhet.`,`Sand yr upp i ${gen(f)} ögon.`]));f.mainAct=0;flush()}}
  let guard=0,moved=true;
  while(moved&&guard++<40){moved=false;for(const f of act){if(f.out)continue;const T=target(f);if(!T)break;
    let hand=null;if(f.mainAct>0){f.mainAct--;hand=f.main;if(f.main.t.defx&&!f.attacked)f.defx=1}else if(f.offAct>0){f.offAct--;hand=f.off}
    if(!hand)continue;moved=true;f.attacked=true;attack(f,T,hand);flush();petAct(f);flush();if(!alive(A).length||!alive(B).length)break}
   if(!alive(A).length||!alive(B).length)break}
  flush();
  if(watch){const r=watch.rs;out.push(`<div class="rs"><div class="rs1">KP vid rundans slut: ${Math.max(0,watch.hp)}/${watch.max}${watch.pet?` · ${esc(watch.pet.name)}: ${watch.pet.hp}/${watch.pet.max} KP`:''}</div><div class="rs2">Delade ut totalt ${r.dd} i skada, tog emot ${r.dt} skada, hade en högsta skada på ${r.max}, undvek ${r.dodge} attacker, parerade ${r.par} attacker, blockerade ${r.blk} attacker och missade ${r.miss} attacker. Publikens gunst: ${favL(watch.fav)}.</div></div>`)}
 }
 const winA=alive(A).length>0&&!alive(B).length?true:alive(B).length>0&&!alive(A).length?false:(()=>{const h=t=>t.reduce((s,f)=>s+Math.max(0,f.hp)/f.max,0)/t.length,a=h(A),b=h(B);return a===b?rand()<.5:a>b})();
 const mvp=[...(winA?A:B)].sort((a,b)=>b.st.dd-a.st.dd)[0];
 const sum=[`<table class="rtab"><thead><tr><th>Gladiator</th><th>Skada ut</th><th>Tog emot</th><th>Träffar</th><th>Perfekta</th><th>Största</th><th>Undvek</th><th>Parerade</th><th>Blockerade</th></tr></thead><tbody>${all.map(f=>{const s=f.st;return `<tr><td>${nm(f)}</td><td><b>${s.dd}</b></td><td>${s.dt}</td><td>${s.hits}/${s.att}</td><td>${s.crit}</td><td>${s.maxhit}</td><td>${s.dodge}</td><td>${s.par}</td><td>${s.blk}</td></tr>`}).join('')}</tbody></table>${big.n?`<p class="sum">Matchens största slag: <b>${big.n}</b> av ${nm(big.f)} med ${wn(big.w)}.</p>`:''}${all.filter(f=>f.race!=='best').map(f=>`<span class="small">Publikens gunst för ${nm(f)}: ${favL(f.fav)}.</span>`).join(' ')}`];
 if(round)out.push('</div>');evs.push({t:'end',winA,rounds:round,hp:all.map(f=>Math.max(0,f.hp)),out:all.map(f=>f.out||null)});globalThis.LASTEV=evs;/* senaste striden, för uppspelningen i webbläsaren */return{winA,out,rounds:round,mvp,A,B,sum,events:evs}}


/* ---------- datorstyrda gladiatorer och bestar ---------- */
function bestOf(list,ok){let best=null;list.forEach(x=>{if(ok(x)&&(!best||x.tier>best.tier))best=x});return best}
function genGlad(lv,o={}){
 const r=o.race||pick(PLAYABLE).id,style=o.style||pick(['sh','sh','two','dual','sta']),wt=o.wt||(style==='sta'?'sta':pick(['sva','yxa','ham','sti','kat'])),b=Object.fromEntries(ALLK.map(k=>[k,0]));
 const pts=Math.round((START_PTS+(lv-1)*PER_LVL)*(o.mult||.95));const w={hal:.24,str:.22,uth:.19,ini:.06,und:.06,[wt]:.2,sko:style==='sh'?.07:0};
 let s=0;for(const k in w)s+=w[k];for(const k in w)b[k]+=Math.round(pts*w[k]/s*(.85+rand()*.3));
 const c={name:o.n||`${pick(NPCN)} ${pick(NPCE)}`,race:r,lvl:lv,base:b,eq:{},tac:{p:pick(['nor','nor','off','def']),s:pick(['nor','nor','tun','lat'])},born:now()-rnd(0,40)*864e5,form:100};
 const k0=calc(c),W=Object.values(ITEMS).filter(x=>x.cat==='weapon'&&!x.legend);
 const two=style==='two'||style==='sta';
 const mw=bestOf(W,x=>x.type===wt&&x.two===two&&x.req.lv<=lv&&x.req.str<=k0.e.str+5)||bestOf(W,x=>x.type===wt&&x.tier===0)||W[0];
 c.eq.main={id:mw.id,ench:[]};
 if(style==='sh'){const s2=bestOf(Object.values(ITEMS).filter(x=>x.cat==='shield'&&!x.legend),x=>x.req.lv<=lv&&x.req.str<=k0.e.str+5);if(s2)c.eq.off={id:s2.id,ench:[]}}
 if(style==='dual'&&!mw.two){const ow=bestOf(W,x=>x.type===wt&&!x.two&&x.offOk&&x.req.lv<=lv&&x.req.str*2<=k0.e.str+10);if(ow)c.eq.off={id:ow.id,ench:[]}}
 const at=clamp(Math.floor(lv/5),0,7);SLOTS.forEach(([sl])=>{if(rand()<.95)c.eq[sl]={id:`a_${sl}_${Math.max(0,at-(rand()<.3?1:0))}`,ench:[]}});
 return c}
const LOOKW={cat:['klor och tänder',1.05],gob:['rostig kniv',.9],man:['svärd',1],horn:['horn',1.1],boar:['betar',1.1],troll:['klubba',1.25],spirit:['spöklik beröring',.9],drake:['klor och eld',1.2],bear:['ramar',1.15],bird:['klor',.95],bug:['käkar',1.05]};
function genBeast(b,lv,mult=1.2){lv=lv||b.lv;const pts=(START_PTS+(lv-1)*PER_LVL)*.9*mult;const base=Object.fromEntries(ALLK.map(k=>[k,0]));
 Object.assign(base,{hal:Math.round(pts*.34),str:Math.round(pts*.27),uth:Math.round(pts*.1),ini:Math.round(pts*.08),und:Math.round(pts*.08)});
 const [wn,m]=LOOKW[b.look]||LOOKW.cat;const t=Math.min(9,Math.floor(lv/4.5));const nat={id:'nat_'+b.id,cat:'weapon',type:'nat',n:wn,two:false,act:1,defx:0,d:[Math.round(WD[t][0]*1.05*m),Math.round(WD[t][1]*1.05*m)],pot:Math.round(WD[t][1]*2.6*m+lv),wt:0,brk:999,req:{sk:0},crit:{ch:1,max:3,dmg:.05},bon:{}};
 base.nat=Math.round(pts*.13+lv*2);
 const c={name:b.n,race:'best',lvl:lv,base,eq:{},tac:{p:'off',s:'nor'},born:0,form:100,beast:b};
 return{c,nat}}
function beastFighter(b,lv,side,mult){const {c,nat}=genBeast(b,lv,mult);const f=mkF(c,side,{give:0,natural:nat});f.k.e.nat=c.base.nat;f.k.critCh=2;f.k.critMax=5;SLOTS.forEach(([s])=>f.k.armor[s]=Math.floor(lv*.35));return f}
