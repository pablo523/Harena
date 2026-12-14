/* ===================== HARENA – spellogik efter strid =====================
   Delas mellan webbläsaren (game.js) och servern (Edge Function "fight").
   SPEL.ctx(S, env) ger funktioner som arbetar på gladiatorn S.
   env: toast(text), clock(tid), bLv(byggnad), world() – det som skiljer
   webbläsaren från servern. Slump och tid går via rand() och now() i
   engine.js, så att servern kan köra med seed och serverns klocka. */
const SPEL={
  MIN:60000,
  fix(v){v.stats??={};v.mats??={};v.mix??=[];v.ach??=[];v.hist??=[];v.inv??=[];v.eq??={};v.nu??=1;v.cd??={};v.static??={};v.travel??={};v.job??=null;v.proj??=null;v.tac??={p:'nor',s:'nor'};v.give??=30;v.school??=1;v.bank??=0;v.form??=100;v.rep??=null;v.bio??='';v.pets??=[];v.pop??=0;v.look??=0;return v},
  histCat(kind,t){if(kind!=='pvp')return kind;if(/^Slumpduell/i.test(t))return 'slump';if(/^Utmaning/i.test(t))return 'utm';if(/batalj/i.test(t))return 'bat';return 'tur'},
  SCM:lv=>.8+lv*.08,
  ctx(S,env){
    const MIN=SPEL.MIN,fix=SPEL.fix,histCat=SPEL.histCat;
    const K=()=>calc(S),invOf=u=>S.inv.find(i=>i.u===u),addMat=(id,n=1)=>{S.mats[id]=(S.mats[id]||0)+n};
    const st=(k,n=1)=>{S.stats[k]=(S.stats[k]||0)+n};
    const curPet=()=>null,exam=()=>S.lvl>=4;
    // env.tac = {p, s, give}: taktik för just den här striden. Annars standardtaktiken.
    const tacOpt=()=>({tac:env.tac?{p:env.tac.p,s:env.tac.s}:S.tac,give:(env.tac?env.tac.give:S.give)/100,isP:true,hp:S.hp,maxR:K().rounds,pet:curPet()});
    function msg(t){env.toast(t);{S.news??=[];S.news.unshift({t,at:now()});S.news=S.news.slice(0,30)}}
    function ach(id){if(S.ach.includes(id))return;S.ach.push(id);const a=ACH.find(x=>x.id===id);if(a)msg(`Ny bedrift: ${a.n}!`)}
    function xpGain(x){const k=K();return RULES.xpBonus(x,S.race,k.e.inl,k.xpP)}
    function gainXp(x){const l0=S.lvl,r=RULES.levelUp(S.lvl,S.xp,S.pts,x);S.lvl=r.lvl;S.xp=r.xp;S.pts=r.pts;if(r.up){S.hp=K().kp;
  [4,10,15,20,26,35,45].forEach(g=>{if(S.lvl>=g)ach('g'+g)});if(l0<4&&S.lvl>=4)msg('Du har tagit gladiatorexamen och lämnar gladiatorskolan! Nu väntar arenan: slumpdueller, utmaningar, lagspel och bestar.')}return r.up}
    function die(lines){if(RULES.deathResult(S.race,env.bLv('kop')>=2)==='undead'){S.race='odo';S.hp=1;S.sick=now()+RULES.UNDEAD_SICK_MS;lines.push(`<b class="e">${esc(S.name)} dör i sanden ... men reser sig igen som odöd!</b>`);msg('Din gladiator har dött och återuppstått som odöd.')}
 else{S.dead=now();lines.push(`<b class="e">${esc(S.name)} har dött. Vila i frid.</b>`);const w=env.world();if(w){w.grave??=[];w.grave.unshift({n:S.name,r:S.race,lv:S.lvl,at:now()})}msg('Din gladiator har dött.')}}
    function trackFight(cat,won,res,P,opp,now,real){S.flog=S.flog||[];S.flog.push({t:now,c:cat,w:won?1:0,rl:real?1:0,mh:P.st.maxhit||0,dd:P.st.dd||0,h:P.st.hits||0,d:P.st.dodge||0,b:P.st.blk||0});if(S.flog.length>3000)S.flog=S.flog.slice(-3000);S.kst=S.kst||{};const k=S.kst[cat]=S.kst[cat]||{f:0,w:0,dd:0,dt:0,r:0};k.f++;if(won)k.w++;k.dd+=P.st.dd;k.dt+=P.st.dt;k.r+=res.rounds;
 S.streak=won?Math.max(1,(S.streak||0)+1):Math.min(-1,(S.streak||0)-1);S.bestStreak=Math.max(S.bestStreak||0,S.streak);S.worstStreak=Math.min(S.worstStreak||0,S.streak);
 S.rec=S.rec||{};const up=(key,v,lower)=>{if(v==null||(!v&&!lower))return;const o=S.rec[key];if(!o||(lower?v<o.v:v>o.v))S.rec[key]={v,t:now,n:opp.name}};
 up('hit',P.st.maxhit);up('dmg',P.st.dd);up('hits',P.st.hits);up('dodge',P.st.dodge);up('blk',P.st.blk);up('par',P.st.par);up('long',res.rounds);if(won)up('fast',res.rounds,true);if(won&&P.st.dt===0)up('clean',(S.rec.clean?.v||0)+1);
 const rk=opp.race||'best';S.vsr=S.vsr||{};const v=S.vsr[rk]=S.vsr[rk]||{w:0,l:0};won?v.w++:v.l++;
 const wt=(tpl(invOf(S.eq.main))||{}).type||'none';S.vsw=S.vsw||{};const x=S.vsw[wt]=S.vsw[wt]||{w:0,l:0};won?x.w++:x.l++}
    function after(res,P,kind,opp,extra={}){ // P = spelarens fighter
 const won=res.winA,lvO=opp.lvl||1;let g=0,xp=0,lines=[];
 const cost=RULES.fightCost(S.tid,res.rounds);S.tid-=cost;
 st('fights');ach('first');if(kind==='team'||kind==='adv'||extra.team){st('team');ach('team');if(won)ach('teamwin');if(S.stats.team>=50)ach('team50');if(S.stats.team>=150)ach('team150')}
 if(won){st('wins');ach('firstwin')}else st('loss');
 if(P.st.maxhit>=35)ach('hit35');if(P.st.maxhit>=90)ach('hit90');if(P.st.dodge>4)ach('dodge4');if(P.st.dodge>12)ach('dodge12');if(P.st.par>4)ach('par4');if(P.st.par>12)ach('par12');if(P.st.blk>6)ach('blk6');if(P.st.blk>16)ach('blk16');if(won&&P.st.dt===0)ach('untouch');
 if(res.mvp===P&&extra.team){ach('mvp');st('mvp')}
 if(P.role){st('role_'+P.role);const n=S.stats['role_'+P.role];if(P.role==='prov'){if(n>=25)ach('prov25');if(n>=75)ach('prov75')}if(P.role==='dmg'){if(n>=25)ach('dmg25');if(n>=75)ach('dmg75')}if(P.role==='lead'){if(n>=25)ach('lead25');if(n>=75)ach('lead75')}}
 st('dd',P.st.dd);st('dt',P.st.dt);
 ({xp,g}=RULES.baseReward(kind,won,lvO,S.lvl,{school:S.school,beast:extra.beast,team:extra.team,xpMult:extra.xpMult,gMult:extra.gMult,noGold:extra.noGold}));
 if(kind==='beast'&&won){const b=extra.beast;st('beasts');if(S.stats.beasts>500)ach('beast500');const l=b.loot.length&&rand()<.45?pick(b.loot):null;if(l){addMat(l);lines.push(`Du hittar ${MAT[l].n.toLowerCase()} bland resterna.`)}}
 xp=kind==='school'?xp:xpGain(xp);S.gold+=g; // skolan: exakt 12 vinster till examen, utan bonusar
 S.hp=Math.max(0,P.hp);
 if(!extra.noForm){S.form=RULES.formAfter(S.form,won,K().e.dis)}
 // fallen?
 if(P.out==='down'){const inj=kind==='school'?'school':extra.death?'die':RULES.injury(kind,false,rand());
  if(inj==='die')die(lines);
  else if(inj==='sick'){S.sick=now()+RULES.SICK_MS;S.hp=1;st('sick');ach('sickself');lines.push(`<b class="e">${esc(S.name)} bärs ut på en bår och skickas till sjukstugan i 20 minuter.</b>`)}
  else S.hp=Math.max(1,Math.round(K().kp*.1))}
 // fiender som föll
 (extra.real?[]:(extra.foes||[])).forEach(f=>{if(f.out==='down'&&f.race!=='best'&&kind!=='school'){if(RULES.foeDown(extra.death,extra.death?1:rand())==='kill'){ach('kill');st('kills');lines.push(`${esc(f.name)} andas inte längre.`)}else{ach('sick');st('sent');lines.push(`${esc(f.name)} bärs ut till sjukstugan.`)}}});
 if(P.fav!=null&&!S.dead){const cw=RULES.crowd(P.fav,S.lvl),fl=cw.word,gift=cw.gift;S.gold+=gift;S.pop+=cw.pop;if(P.fav>=85)ach('crowd');lines.push(`Publiken var ${fl} (${P.fav})${gift?` och kastade ${gift} silvermynt ner på sanden`:''}. Popularitet +${Math.round(P.fav/10)}.`)}
 if(P.pet){const pp=S.pets.find(x=>x.u===S.petOn);if(pp){pp.xp=(pp.xp||0)+(won?2:1);if(pp.lvl<20&&pp.xp>=pp.lvl*5){pp.xp=0;pp.lvl++;lines.push(`<b>${esc(petStats(pp).name)} når grad ${pp.lvl}!</b>`);if(pp.lvl>=10)ach('petlv')}if(P.pet.hp<=0){pp.inj=now()+15*MIN;lines.push(`${esc(petStats(pp).name)} är skadad och måste vila i 15 minuter.`)}}}
 if(S.clan)xp=RULES.clanXp(xp,S.clanLar);const up=S.dead?0:gainXp(xp);
 if(!S.dead)lines.unshift(won?`<b class="p">${esc(S.name)}</b> får ${xp} erfarenhetspoäng och ${g} silvermynt för bragden.`:`<b class="p">${esc(S.name)}</b> får ${xp} erfarenhetspoäng och 0 silvermynt som ersättning för mödan trots förlusten.`);
 if(!S.dead)lines.push(`Striden varade i ${res.rounds} rundor och kostade ${cost} rundor tid.`);
 if(up)lines.push(`<b class="p">${esc(S.name)} stiger till grad ${S.lvl}!</b>`);
 const KT={school:'gladiatorskola',beast:'best',team:'lagspel',adv:'äventyr',pvp:'duell'};const n=res.A.length+res.B.length,who=f=>`<span class="${f.side===0?'p':'e'}">${esc(f.name)}</span> ( ${f.race==='best'?'':race(f.race).n.toLowerCase()+', '}grad ${f.lvl} )`;
 const winT=won?res.A:res.B,losT=won?res.B:res.A,nms=t=>t.map(f=>`<span class="${f.side===0?'p':'e'}">${esc(f.name)}</span>`).join(' och ');
 const FTc=env.tac?env.tac:{p:S.tac.p,s:S.tac.s,give:S.give};
 const me0=res.A.find(f=>f.isP)||res.A[0],head=`<p class="hd"><b>typ:</b> ${extra.type||KT[kind]||'strid'}${extra.title?` – ${esc(extra.title)}`:''}<br><b>info:</b> En match mellan ${n} deltagare som beskådades av ${rnd(40,120)+S.lvl*rnd(8,20)} åskådare. Utspelades idag ${env.clock(now())}.<br><br>Din taktik i striden: ${PRIM.find(x=>x[0]===FTc.p)[1]}${FTc.s!=='nor'?', '+SEC.find(x=>x[0]===FTc.s)[1].toLowerCase():''} – gav upp vid ${extra.death?0:FTc.give}% – ${P.max0||P.max} KP vid start.${extra.death?' <b class="e">DÖDSMATCH</b>':''}</p><p class="hd"><b>Lag 1</b><br>${res.A.map(who).join('<br>')}</p><p class="hd"><b>Lag 2</b><br>${res.B.map(who).join('<br>')}</p>`;
 const fin=`<p class="fin"><b>Lag ${won?1:2} går segrande ur striden!</b></p><p>${nms(winT)} ${pick(['lyfter armarna mot publiken och lämnar arenan med livet i behåll.','tar emot publikens jubel och lämnar sanden som segrare.','nickar stumt åt publiken och lämnar arenan.'])}<br>${nms(losT)} ${pick(['släpar sig ur arenan med hängande huvud och trasiga drömmar om seger.','lämnar sanden under publikens burop.','bärs ut genom portarna medan publiken vänder sig bort.'])}</p>`;
 const rep=head+res.out.join('')+`<div class="rcard rend">${fin}<div class="fin">${lines.map(l=>`<p>${l}</p>`).join('')}</div>${res.sum.join('')}</div>`;
 const nowT=now(),cat=histCat(kind,extra.title||'');trackFight(cat,won,res,P,opp,nowT,!!extra.real);
 S.hist.unshift({t:nowT,n:extra.title||opp.name,w:won,rep,c:cat,r:res.rounds,dd:P.st.dd,dt:P.st.dt,mx:P.st.maxhit,xp:S.dead?0:xp,g,ol:opp.lvl||null,or:opp.race||null,up:up||0});S.hist=S.hist.slice(0,50);return rep}
    function fightBlock(cost=10){if(S.dead){return 'Din gladiator är död.'}if(S.sick&&S.sick>now()){return 'Du ligger på sjukstugan.'}
 if(S.hp<K().kp*.2){return 'Du har för lite KP. Vänta på nästa ladd eller besök Läkekonstens sal.'}if(S.tid<cost){return `Du har för lite tid (${S.tid} rundor).`}return null}
    // Gladiatorskolan: samma flöde i webbläsaren och på servern.
    function schoolFight(){const lv=S.school,sc=SCHOOL[Math.min(lv,SCHOOL.length)-1];
      const b={n:sc[0],look:/goblin/i.test(sc[0])?'gob':/varg|tiger|hund|råtta/i.test(sc[0])?'cat':/gås/.test(sc[0])?'bird':'man',id:'sc'+lv};const f=beastFighter(b,sc[1],1,SPEL.SCM(lv));const Pf=mkF(S,0,tacOpt());const res=battle([Pf],[f]);
      const won=res.winA;if(won&&S.school<SCHOOL.length)S.school++;else if(!won&&S.school>1)S.school--;
      return {won,res,rep:after(res,Pf,'school',{name:sc[0],lvl:sc[1]},{title:'Gladiatorskolan: '+sc[0],noForm:true})}}
    const give=id=>{const o={u:S.nu++,id,ench:[]};S.inv.push(o);return o};
    // En vanlig strid mot en motståndare (som duel() i game.js).
    function duelFight(opp,kind,extra={}){const Pf=mkF(S,0,tacOpt());const E=extra.fighter||mkF(opp,1,{give:extra.death?0:.15,tac:opp.tac});
      const res=battle([Pf],[E],{death:extra.death});return {won:res.winA,res,rep:after(res,Pf,kind,opp,{...extra,foes:[E]})}}
    // Slumpduell: motståndaren slumpas av den som kör striden (servern).
    function slumpFight(max){const opp=genGlad(clamp(rnd(S.lvl-1,max),1,60));return {...duelFight(opp,'pvp',{title:'Slumpduell mot '+opp.name}),opp}}
    // Legosoldater i äventyr (som botF i game.js).
    function botF(i,lv){const [n,kind]=BOTS[i];const st0={tank:{style:'sh',wt:'sva'},dps:{style:'two',wt:'yxa'},heal:{style:'sta'},dps2:{style:'sh',wt:'sti'},lead:{style:'sh',wt:'sva'},duel:{style:'dual',wt:'sva'}}[kind];
      const c=genGlad(lv,{...st0,n,race:'man',mult:.85});if(kind==='tank')c.base.pro=30;if(kind==='lead')c.base.led=40;return mkF(c,0,{role:kind==='tank'?'prov':kind==='lead'?'lead':'',heal:kind==='heal'?3+lv*.6:0})}
    // Byte från äventyr (som loot i game.js).
    function loot(name){const r=rand();if(/kista/i.test(name)){const pool=Object.values(ITEMS).filter(x=>(/Vapen/.test(name)?x.cat==='weapon':/Rustning/.test(name)?x.cat==='armor':/Föremål/.test(name)?x.cat==='acc':['weapon','armor','acc'].includes(x.cat))&&x.req.lv<=S.lvl+3&&x.price>0);const it=pick(pool);give(it.id);msg(`Du öppnar en ${name.toLowerCase()} och hittar ${it.n}!`)}
      else if(/Smaragd/.test(name)){addMat('g_smaragd');msg('Du hittar en smaragd!')}else{const m=pick(['drakfjall','drakben','minne','njure','cyklop','eldsav','guld']);addMat(m,1+rnd(0,1));msg(`Du hittar ${name.toLowerCase()} och lite ${MAT[m].n.toLowerCase()}.`);S.gold+=rnd(40,120)}}
    // En nivå i ett äventyr. a = {id, stage, bots}. Ändrar a.stage.
    function advFight(a){const ad=ADVENTURES.find(x=>x.id===a.id),lvl=ad.lv[a.stage];const A=[mkF(S,0,tacOpt()),...a.bots.map(b=>botF(b,S.lvl))];
      const B=Array.from({length:lvl[2]},(_,i)=>beastFighter({n:lvl[2]>1?`${lvl[0].replace(/(ar|or|er|skara|flock)$/,'')} ${i+1}`:lvl[0],look:lvl[3],id:'adv'+i},lvl[1],1,lvl[2]>1?.5:1.6));
      const res=battle(A,B);const rep=after(res,A[0],'adv',{name:lvl[0],lvl:lvl[1]},{team:true,title:`${ad.n}: ${lvl[0]}`,foes:B,xpMult:1.6,gMult:1.5});
      if(res.winA){a.stage++;if(rand()<.6)loot(lvl[4])}else msg('Äventyret är över. Ditt följe bar dig tillbaka till staden.');
      return {won:res.winA,res,rep,opponent:{n:lvl[0],lvl:lvl[1],adv:ad.id,stage:a.stage}}}
    // Daglig batalj (som runDaily i game.js). ev = {n, team}.
    function dailyFight(ev){const lv=S.lvl;let res,P0,title=ev.n,rep;
      if(ev.team){const A=[mkF(S,0,tacOpt()),mkF(genGlad(lv),0),mkF(genGlad(lv),0)],B=[0,1,2].map(()=>mkF(genGlad(clamp(lv+rnd(-2,2),1,60)),1));res=battle(A,B);P0=A[0];rep=after(res,P0,'team',{name:'motståndarlaget',lvl:lv},{team:true,title,foes:B,noForm:true})}
      else{const o=genGlad(clamp(lv+rnd(-2,2),1,60));P0=mkF(S,0,tacOpt());const E=mkF(o,1);res=battle([P0],[E]);rep=after(res,P0,'pvp',o,{title,foes:[E],noForm:true})}
      if(res.winA&&rand()<.35){const g=pick(['rubin','opal','onyx','smaragd','topas','safir']);addMat('g_'+g);msg(`Du vann ${title.toLowerCase()} och fick en ${g}!`)}else msg(`${title}: ${res.winA?'vinst':'förlust'}. Se Historia.`);
      return {won:res.winA,res,rep}}
    // Bestar: samma flöde som duel() i game.js.
    function beastFight(i){const b=BEASTS[i];const Pf=mkF(S,0,tacOpt());const f=beastFighter(b,b.lv,1);const res=battle([Pf],[f],{death:undefined});
      return {won:res.winA,res,rep:after(res,Pf,'beast',{name:b.n,lvl:b.lv},{fighter:f,beast:b,title:'Best: '+b.n,foes:[f]})}}
    return {duelFight,slumpFight,botF,loot,advFight,dailyFight,give,beastFight,st,msg,ach,xpGain,gainXp,die,trackFight,after,fightBlock,schoolFight,tacOpt,exam,addMat,K};
  }
};
