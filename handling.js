/* ===================== HARENA – handlingar i staden (fas 4) =====================
   Köp, försäljning, bank, kneg, värdshus och läkare. Samma kod körs i webbläsaren
   och på servern (Edge Function "fight", kind act). En handling ändrar gladiatorn S
   och svarar {toast} eller {error}. Beror på data.js, engine.js, rules.js och spel.js.
   ctx: {now, bLv(id), hour (klockslag i Sverige 0–23), g (SPEL.ctx)} */
const HANDL={
  ylvaPer:ctx=>(ctx.bLv('vag')>=2?4.5:6)*3600e3,
  ylvaHere:ctx=>ctx.now%HANDL.ylvaPer(ctx)<3600e3,
  // Varför köpmannen inte handlar med gladiatorn, eller '' om han gör det.
  merchOpen(S,m,ctx){
    if(m.races&&!m.races.includes(S.race))return 'handlar inte med din ras';
    if(m.rep&&S.rep!==m.rep)return m.rep==='pos'?'kräver positivt rykte':'kräver negativt rykte';
    if(m.need&&ctx.bLv(m.need)<2)return 'stadsbyggnaden Två nya köpmän är inte byggd';
    if(m.night&&ctx.hour>=6&&ctx.hour<20)return 'kommer först när mörkret faller (20–06)';
    if(m.travel&&!HANDL.ylvaHere(ctx))return 'är på resande fot';
    return '';
  },
  // Ylva säljer bara några varor per besök.
  travelOk(S,m,ctx){if(!m.travel)return true;const lim=ctx.bLv('vag')>=2?3:2,key=Math.floor(ctx.now/HANDL.ylvaPer(ctx));
    if((S.travel[key]||0)>=lim)return false;S.travel[key]=(S.travel[key]||0)+1;return true},
  merch(S,id,ctx){const m=MERCHANTS.find(x=>x.id===id);if(!m||m.pets)return {error:'Okänd köpman.'};const why=HANDL.merchOpen(S,m,ctx);return why?{error:'Köpmannen '+why+'.'}:{m}},

  A:{
    buy(S,a,ctx){const r=HANDL.merch(S,a.merch,ctx);if(r.error)return r;const x=ITEMS[a.item];
      if(!x||!(x.price>0)||!r.m.stock(x))return {error:'Köpmannen säljer inte det.'};
      if(S.gold<x.price)return {error:'Du har inte råd.'};
      if(!HANDL.travelOk(S,r.m,ctx))return {error:'Ylva säljer inte fler varor till dig detta besök.'};
      S.gold-=x.price;S.inv.push({u:S.nu++,id:x.id,ench:[]});
      return {toast:`Du köpte ${x.n}. Den ligger nu i din arsenal under Utrustning.`}},
    buymat(S,a,ctx){const r=HANDL.merch(S,a.merch,ctx);if(r.error)return r;
      const row=MATS.find(x=>x[0]===a.mat&&(r.m.id==='ylva'?x[2]==='Exotiskt':r.m.id==='torv'&&x[3]>0&&x[2]!=='Exotiskt'));
      if(!row)return {error:'Köpmannen säljer inte det.'};const x=MAT[row[0]];
      if(S.gold<x.p)return {error:'Du har inte råd.'};
      if(!HANDL.travelOk(S,r.m,ctx))return {error:'Ylva säljer inte fler varor till dig detta besök.'};
      S.gold-=x.p;S.mats[x.id]=(S.mats[x.id]||0)+1;return {toast:`Du köpte ${x.n.toLowerCase()}.`}},
    sell(S,a){const i=S.inv.find(x=>x.u===a.u);if(!i||!ITEMS[i.id])return {error:'Föremålet finns inte.'};
      if(Object.values(S.eq).includes(i.u))return {error:'Du bär föremålet. Ta av det först.'};
      if(ITEMS[i.id].legend)return {error:'Legendföremål är bundna och kan inte säljas.'};
      const t=ITEMS[i.id],p=Math.round(t.price*.4);S.gold+=p;S.inv=S.inv.filter(x=>x!==i);return {toast:`Du sålde ${t.n} för ${p} sm.`}},
    bank(S,a){const n=Math.floor(+a.amount||0);if(!(n>0))return {error:'Ange ett belopp.'};
      if(a.dir==='in'){const v=Math.min(n,S.gold);S.gold-=v;S.bank+=v;return {toast:`Du satte in ${v} sm.`}}
      if(a.dir==='out'){const v=Math.min(n,S.bank);S.bank-=v;S.gold+=v;return {toast:`Du tog ut ${v} sm.`}}
      return {error:'Okänd bankhandling.'}},
    kneg(S,a,ctx){const n=clamp(Math.floor(+a.rounds||0),0,S.tid);if(!n)return {error:'Du har ingen tid att kneg.'};
      const rate=.7;S.tid-=n; // rate: samma på alla grader (december 2026)
     const g=Math.round(n*rate);S.gold+=g;ctx.g.st('kneg',n);if(S.stats.kneg>5000)ctx.g.ach('kneg5k');if(S.stats.kneg>15000)ctx.g.ach('kneg15k');
      return {toast:`Du knegade i ${n} rundor och tjänade ${g} silvermynt.`}},
    haggis(S,a,ctx){if(S.gold<10)return {error:'Du har inte råd.'};if(S.form>=100)return {error:'Din form är redan full.'};
      S.gold-=10;S.form=Math.min(100,S.form+5);ctx.g.st('haggis');if(S.stats.haggis>75)ctx.g.ach('haggis');return {toast:'Du äter en rykande grythaggis.'}},
    heal(S,a,ctx){const b=BUILD.find(x=>x.id==='hal'),d=b.lv[ctx.bLv('hal')-1],k=calc(S);
      if((S.cd.hal||0)>ctx.now)return {error:'Läkaren är upptagen. Försök senare.'};if(S.hp>=k.kp)return {error:'Du är redan frisk.'};
      S.hp=Math.min(k.kp,S.hp+Math.round(k.kp*d.pct/100));S.cd.hal=ctx.now+d.cd*60000;return {toast:'Du blev behandlad.'}},
    sickout(S,a,ctx){if(!(S.sick>ctx.now))return {error:'Du ligger inte på sjukstugan.'};const p=S.lvl*15;if(S.gold<p)return {error:'Du har inte råd.'};
      S.gold-=p;S.sick=0;return {toast:'Du är utskriven från sjukstugan.'}},
    // Utrustning
    equip(S,a,ctx){const i=S.inv.find(x=>x.u===a.u),t=i&&ITEMS[i.id];if(!t)return {error:'Föremålet finns inte.'};
      const slot=a.slot,okSlot=t.cat==='weapon'?(slot==='main'||(slot==='off'&&!t.two)):t.cat==='shield'?slot==='off':(t.slot&&slot===t.slot);
      if(!okSlot)return {error:'Föremålet passar inte där.'};
      const why=HANDL.canWear(S,t,slot);if(why)return {error:'Kräver '+why+'.'};
      if(slot==='off'){const m=S.eq.main&&S.inv.find(x=>x.u===S.eq.main),mt=m&&ITEMS[m.id];if(mt&&mt.two)return {error:'Du bär ett tvåhandsvapen och har ingen hand ledig.'}}
      for(const x in S.eq)if(S.eq[x]===i.u)delete S.eq[x];S.eq[slot]=i.u;if(slot==='main'&&t.two)delete S.eq.off;
      S.hp=Math.min(S.hp,calc(S).kp);return {toast:`${t.n} bärs nu.`}},
    unequip(S,a){if(!(a.slot in S.eq))return {error:'Där bär du inget.'};delete S.eq[a.slot];S.hp=Math.min(S.hp,calc(S).kp);return {toast:'Du tog av föremålet.'}},
    // Mixturer och besvärjelser
    // Verkstaden: yrke, ritningar och arbete.
    job(S,a){if(S.job)return {error:'Du har redan ett yrke.'};if(!JOBS.some(x=>x[0]===a.id))return {error:'Okänt yrke.'};S.job={id:a.id,lv:1,xp:0};return {}},
    quitjob(S){S.job=null;S.proj=null;return {}},
    craft(S,a){const j=S.job,r=RECIPES[a.r];if(!j)return {error:'Du har inget yrke.'};if(S.proj)return {error:'Du har redan ett projekt.'};
      if(!Number.isInteger(a.r)||!r||r.job!==j.id||r.lv>j.lv)return {error:'Du kan inte tillverka det.'};
      if(!Object.entries(r.mats).every(([k,n])=>(S.mats[k]||0)>=n))return {error:'Du har inte materialen.'};
      Object.entries(r.mats).forEach(([k,n])=>S.mats[k]-=n);S.proj={r:a.r,done:0};return {}},
    work(S,a,ctx){const j=S.job,pr=S.proj,r=pr&&RECIPES[pr.r];if(!j||!r)return {error:'Du har inget projekt.'};const g=ctx.g;
      const n=Math.min(S.tid,r.rounds-pr.done);if(n<1)return {error:'Du har ingen tid kvar.'};
      const jn=JOBS.find(x=>x[0]===j.id)[1];S.tid-=n;pr.done+=n;j.xp+=n;g.st('work',n);if(S.stats.work>=1000)g.ach('work1k');if(S.stats.work>=10000)g.ach('work10k');
      while(JOBXP[j.lv]&&j.xp>=JOBXP[j.lv]){j.lv++;g.msg(`Ditt yrke ${jn.toLowerCase()} har nått nivå ${j.lv}!`)}
      if(pr.done>=r.rounds){const out=r.out.startsWith('mat:')?MAT[r.out.slice(4)].n:ITEMS[r.out].n;if(r.out.startsWith('mat:'))g.addMat(r.out.slice(4));else g.give(r.out);g.msg(`Du har tillverkat ${out}!`);S.proj=null}
      return {}},
    abort(S){if(!S.proj)return {error:'Du har inget projekt.'};S.proj=null;return {toast:'Projektet är avbrutet. Materialen är förbrukade.'}},
    // Klanens träningslokal: erfarenhet var 12:e timme. ctx.clan kommer från databasen (migrering 013).
    ctrain(S,a,ctx){if(!ctx.clan)return {error:'Du är inte med i någon klan.'};if(S.ctrainT&&ctx.now-S.ctrainT<12*3600e3)return {error:'Du har redan tränat. Vänta tills tiden har gått.'};
      const lv=ctx.clan.tra||1;S.ctrainT=ctx.now;const up=ctx.g.gainXp(60*lv);return {toast:`Du tränade och fick ${60*lv} erfarenhet${up?' och steg i grad!':'.'}`}},
    // Avbryt eller avsluta ett äventyr (läget sparas på servern).
    advquit(S){S.adv=null;return {}},
    // Fördela egenskapspoäng. a.alloc = {egenskap: poäng}.
    alloc(S,a,ctx){const al=a.alloc;if(!al||typeof al!=='object')return {error:'Inga poäng.'};let n=0;
      for(const k in al){const v=al[k];if(!ALLK.includes(k)||!Number.isInteger(v)||v<0)return {error:'Ogiltiga poäng.'};n+=v}
      if(n<1)return {error:'Inga poäng.'};if(n>S.pts)return {error:'Du har inte så många poäng.'};
      const k0=calc(S).kp;for(const k in al)S.base[k]=(S.base[k]||0)+al[k];S.pts-=n;S.hp+=Math.max(0,calc(S).kp-k0);return {toast:`${n} poäng placerade.`,info:{n}}},
    // Avböj en utmaning: publiken muttrar.
    decline(S,a){S.inc=S.inc||[];if(!Number.isInteger(a.i)||!S.inc[a.i])return {error:'Utmaningen finns inte längre.'};S.inc.splice(a.i,1);S.pop=Math.max(0,(S.pop||0)-1);return {toast:'Du avböjde utmaningen. Publiken muttrar.'}},
    // Kejsarens förråd: ta ut ett legendföremål med poletter.
    kejsar(S,a,ctx){const t=ITEMS[a.id];if(!t||!t.legend)return {error:'Föremålet finns inte i förrådet.'};
      const tok=S.legTok||{},c=legendCost(t);for(const k in c)if((tok[k]||0)<c[k])return {error:'Du har inte tillräckligt med poletter.'};
      S.legTok={a:tok.a||0,x:tok.x||0,w:tok.w||0};for(const k in c)S.legTok[k]-=c[k];ctx.g.give(t.id);return {toast:`Du tar ut ${t.n} ur Kejsarens förråd.`}},
    // Biografin. Minst 400 tecken ger bedriften Författare.
    bio(S,a,ctx){const t=String(a.bio??'').slice(0,4000);S.bio=t;if(t.length>=400)ctx.g.ach('bio');return {toast:'Biografin är sparad.'}},
    usemix(S,a,ctx){const i=S.inv.find(x=>x.u===a.u),t=i&&ITEMS[i.id];if(!t||t.cat!=='mix')return {error:'Mixturen finns inte.'};
      if(t.req.lv>S.lvl)return {error:'För låg grad.'};S.mix=S.mix.filter(m=>m.id!==t.id);if(S.mix.length>=3)return {error:'Du kan ha högst tre mixturer aktiva samtidigt.'};
      S.mix.push({id:t.id,until:ctx.now+t.dur*60000});S.inv=S.inv.filter(x=>x!==i);return {toast:`Du dricker ${t.n.toLowerCase()}.`}},
    enchant(S,a){const e=S.inv.find(x=>x.u===a.e),t=e&&ITEMS[e.id],tgt=S.inv.find(x=>x.u===a.tgt),tt=tgt&&ITEMS[tgt.id];
      if(!t||t.cat!=='ench'||!tt)return {error:'Föremålet finns inte.'};if(t.req.lv>S.lvl)return {error:'För låg grad för besvärjelsen.'};
      tgt.ench??=[];if(!((tt.cat==='weapon'||tt.cat==='shield')&&tt.gems&&tt.gems.includes(t.gem)&&tgt.ench.length<(tt.slots||1)&&!tgt.ench.includes(t.id)))return {error:'Besvärjelsen passar inte på föremålet.'};
      tgt.ench.push(t.id);S.inv=S.inv.filter(x=>x!==e);return {toast:`${tt.n} är nu besvärjd med ${t.n.toLowerCase()}.`}},
    // Tärningsspel på värdshuset. Slumpen kommer från servern.
    dice(S,a,ctx){const b=Math.floor(+a.bet||0);if(b<1||b>S.gold)return {error:'Ogiltig insats.'};
      const x=rnd(1,6)+rnd(1,6),h=rnd(1,6)+rnd(1,6),win=x>h;S.gold+=win?b:-b;
      if(win){ctx.g.st('gwin');if(b>=50&&S.stats.gwin>=40)ctx.g.ach('gamble')}else{ctx.g.st('gloss',b);if(S.stats.gloss>2000)ctx.g.ach('gambloss')}
      return {info:{a:x,h,win,b}}},
    // Husdjur hos djurhandlaren
    pet(S,a){const p=PETS.find(x=>x.id===a.pet);if(!p)return {error:'Okänt djur.'};if(S.lvl<p.lv)return {error:'För låg grad.'};if(S.gold<p.price)return {error:'Du har inte råd.'};
      S.gold-=p.price;const o={u:S.nu++,kind:p.id,lvl:1,xp:0,name:''};S.pets.push(o);if(!S.petOn)S.petOn=o.u;return {toast:`Du köpte en ${p.n.toLowerCase()}! Ge den ett namn under Följeslagare.`}},
    // Stadsbyggnader: bidrag med tid, material eller silver. Servern räknar andelen
    // från byggnadens krav (data.js); klienten skickar bara vilken byggnad.
    build(S,a,ctx){const b=BUILD.find(x=>x.id===a.b);if(!b)return {error:'Okänd byggnad.'};const st=(ctx.world.build||{})[b.id]||{lv:1},nx=b.lv[st.lv];
      if(!nx)return {error:'Byggnaden är redan färdig.'};let share=0,msg='';
      if(a.what==='tid'){const n=S.tid;if(n<10)return {error:'Du har för lite tid.'};S.tid=0;ctx.g.st('build',n);share=n/nx.r*.6;msg=`Du bidrog med ${n} rundor.`}
      else if(a.what==='mats'){let gave=0,tot=0;for(const [m,n] of Object.entries(nx.m)){tot+=n;const g=Math.min(S.mats[m]||0,n);if(g){S.mats[m]-=g;gave+=g}}
        if(!gave)return {error:'Du har inga av de material som behövs.'};share=gave/tot*.4;msg=`Du bidrog med ${gave} material.`}
      else if(a.what==='gold'){if(!nx.g)return {error:'Byggnaden behöver inget silver.'};if(S.gold<100)return {error:'Du har inte råd.'};S.gold-=100;share=100/nx.g*.2;msg='Du bidrog med 100 silvermynt.'}
      else return {error:'Okänt bidrag.'};
      ctx.g.ach('build');return {toast:msg,build:{b:b.id,share:Math.min(.25,share)}}},
    // Träningshallen och biblioteket (för gladiatorer utan klan).
    train(S,a,ctx){const id=a.b;if(id!=='tra'&&id!=='bib')return {error:'Okänd anläggning.'};if(S.clan)return {error:'Gladiatorer i klan kan inte använda stadens anläggning.'};
      if((S.cd[id]||0)>ctx.now)return {error:'Du måste vänta innan du kan göra det igen.'};const lv=ctx.bLv(id),cur=BUILD.find(x=>x.id===id).lv[lv-1];
      if(id==='tra'){if(!cur||!cur.xp)return {error:'Träningshallen är inte byggd.'};const g=ctx.g.xpGain(cur.xp);ctx.g.gainXp(g);S.cd.tra=ctx.now+12*3600e3;return {toast:`Du tränar och får ${g} EP.`}}
      if(!cur||!cur.p)return {error:'Biblioteket är inte byggt.'};const k=pick(['str','hal','uth','ini','und']);S.static[k]=(S.static[k]||0)+cur.p;S.cd.bib=ctx.now+cur.cd*3600e3;
      return {toast:`Du studerar och får ${cur.p} statisk${cur.p>1?'a':''} poäng i ${NAMES[k].toLowerCase()}.`}},
  },

  // Krav för att bära ett föremål (som canWear i game.js).
  canWear(S,t,slot){const e=calc(S).e;if(t.req.lv>S.lvl)return 'grad '+t.req.lv;const need=slot==='off'&&t.cat==='weapon'?t.req.str*2:t.req.str;if(t.req.str&&e.str<need)return 'styrka '+need;return ''},

  // Kör en handling. Returnerar {error} eller {toast}.
  run(S,kind,a,ctx){const f=HANDL.A[kind];if(!f)return {error:'Okänd handling.'};if(S.dead)return {error:'Din gladiator är död.'};const r=f(S,a||{},ctx);if(!r.error)HANDL.clan20(S,ctx);return r},
  // Bedriften för 20 dagar i en klan (klanen kommer från databasen när servern kör).
  clan20(S,ctx){if(ctx&&ctx.clan&&ctx.g&&S.clanSince&&(ctx.now-S.clanSince)/864e5>=20)ctx.g.ach('clan20')}
};
