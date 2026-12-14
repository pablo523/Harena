/* ===================== HARENA – strider på servern =====================
   Körs i Edge Function "fight" (och i testerna). Beror på data.js, engine.js,
   rules.js och spel.js. Klienten skickar bara vilken strid och sin taktik.
   Servern läser gladiatorn, laddar KP och tid med serverns klocka, skapar
   seed, kör striden och sparar allt i en transaktion via apply_fight. */

const STRID={
  // Klockslag i rapporten, alltid svensk tid.
  clock:t=>new Date(t).toLocaleTimeString('sv-SE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Stockholm'}),

  // Strider som körs på servern. Fler läggs till ett i taget.
  FLOWS:{
    school(S,g){
      if(g.exam())return {error:'Du har redan tagit gladiatorexamen.'};
      const e=g.fightBlock(10);if(e)return {error:e};
      const lv=S.school,sc=SCHOOL[Math.min(lv,SCHOOL.length)-1];
      const r=g.schoolFight();
      return {won:r.won,rep:r.rep,rounds:r.res.rounds,events:r.res.events,opponent:{n:sc[0],lvl:sc[1],school:lv}};
    },
    beast(S,g,body){
      if(!g.exam())return {error:'Du måste ta gladiatorexamen först.'};
      const i=body.beast;if(!Number.isInteger(i)||i<0||i>=BEASTS.length)return {error:'Okänd best.'};
      const e=g.fightBlock(10);if(e)return {error:e};
      const b=BEASTS[i],r=g.beastFight(i);
      return {won:r.won,rep:r.rep,rounds:r.res.rounds,events:r.res.events,opponent:{n:b.n,lvl:b.lv,beast:i}};
    },
    // Slumpduell: servern slumpar motståndaren (grad mellan din grad −1 och vald maxgrad).
    slump(S,g,body){
      if(!g.exam())return {error:'Du måste ta gladiatorexamen först.'};
      const e=g.fightBlock(10);if(e)return {error:e};
      const max=clamp(Math.floor(+body.max||S.lvl+1),S.lvl,S.lvl+5),r=g.slumpFight(max);
      return {won:r.won,rep:r.rep,rounds:r.res.rounds,events:r.res.events,opponent:{n:r.opp.name,lvl:r.opp.lvl}};
    },
    // Utmaningar mot datorstyrda gladiatorer. Klienten visar listan; servern skapar själva
    // motståndaren med samma namn, ras och grad, men egna egenskaper.
    gen(S,g,body){
      if(!g.exam())return {error:'Du måste ta gladiatorexamen först.'};
      let lvl,race,name,title;
      if(body.src==='inc'){const i=body.i;S.inc=S.inc||[];if(!Number.isInteger(i)||!S.inc[i])return {error:'Utmaningen finns inte längre.'};
        const f=S.inc[i].f||{};lvl=clamp(Math.floor(+f.lvl||S.lvl),Math.max(1,S.lvl-1),S.lvl+2);race=f.race;name=f.name;title='Utmaning från ';
        const e=g.fightBlock(10);if(e)return {error:e};S.inc.splice(i,1)}
      else{lvl=Math.floor(+body.lvl||0);if(lvl<Math.max(1,S.lvl-2)||lvl>Math.min(60,S.lvl+3))return {error:'Ogiltig motståndare.'};race=body.race;name=body.name;title='Utmaning mot ';
        const e=g.fightBlock(10);if(e)return {error:e}}
      if(!PLAYABLE.some(x=>x.id===race))race=undefined;name=String(name||'').slice(0,30)||undefined;
      const opp=genGlad(lvl,{race,n:name}),r=g.duelFight(opp,'pvp',{title:title+opp.name});
      return {won:r.won,rep:r.rep,rounds:r.res.rounds,events:r.res.events,opponent:{n:opp.name,lvl}};
    },
    // Äventyr. Läget (äventyr, nivå, legosoldater) sparas i S.adv på servern.
    adv(S,g,body){
      const ad=ADVENTURES.find(x=>x.id===body.adv);if(!ad)return {error:'Okänt äventyr.'};
      if(!S.adv||S.adv.id!==ad.id){
        if(S.lvl<ad.lo||S.lvl>ad.hi)return {error:'Du har inte rätt grad.'};
        const bots=body.bots;if(!Array.isArray(bots)||bots.length!==2||bots[0]===bots[1]||!bots.every(x=>Number.isInteger(x)&&x>=0&&x<BOTS.length))return {error:'Välj exakt två legosoldater.'};
        S.adv={id:ad.id,stage:0,bots:bots.slice()}}
      if(!ad.lv[S.adv.stage])return {error:'Du har redan klarat äventyret.'};
      const e=g.fightBlock(20);if(e)return {error:e};
      const r=g.advFight(S.adv);if(!r.won)S.adv=null;
      return {won:r.won,rep:r.rep,rounds:r.res.rounds,events:r.res.events,opponent:r.opponent};
    },
    // Daglig batalj. id = 'd' + starttid (hel timme). Körs en gång per gladiator.
    daily(S,g,body){
      const m=/^d(\d{13})$/.exec(String(body.ev||''));if(!m)return {error:'Okänd batalj.'};const t=+m[1];
      if(t%3600000!==0||t>STRID._now||STRID._now-t>6*3600000)return {error:'Bataljen kan inte spelas nu.'};
      if(t<S.born)return {error:'Bataljen startade innan gladiatorn fanns.'};
      S.evDone??=[];if(S.evDone.includes(body.ev))return {error:'Bataljen är redan spelad.'};S.evDone.unshift(body.ev);S.evDone=S.evDone.slice(0,200);
      const hr=+new Date(t).toLocaleString('sv-SE',{hour:'2-digit',hour12:false,timeZone:'Europe/Stockholm'}).slice(0,2),team=hr%2===1;
      const n=team?'Daglig batalj – lag 3 mot 3':'Daglig batalj – 1 mot 1';
      if(S.sick>STRID._now||S.hp<calc(S).kp*.1){g.msg(`${n}: din gladiator kunde inte delta (sjukstugan eller för lite KP).`);return {won:false,rep:'',rounds:0,events:[],opponent:{n,skipped:true}}}
      const r=g.dailyFight({n,team});
      return {won:r.won,rep:r.rep,rounds:r.res.rounds,events:r.res.events,opponent:{n,ev:body.ev}};
    },
    // Utmaning mot en riktig spelare. Försvararen läses från databasen (pre) och får en notis.
    // Lagspel: hämta din belöning från ett avgjort lagspel (en gång per gladiator).
    team:Object.assign(function(S,g,body,tg){
      if(!tg)return {error:'Lagspelet finns inte längre.'};tg={...tg,id:+tg.id};if(tg.status!=='done')return {error:'Lagspelet är inte avgjort.'};
      const me=((tg.result||{}).per||{})[body._uid];if(!me)return {error:'Du var inte med i lagspelet.'};
      S.tgClaimed=S.tgClaimed||[];if(S.tgClaimed.includes(tg.id))return {error:'Belöningen är redan hämtad.'};
      if(S.myTg&&S.myTg.id===tg.id)S.myTg=null;S.tgClaimed=[tg.id,...S.tgClaimed].slice(0,60);
      const won=!!me.won,{xp,gold}=RULES.teamReward(S.lvl,won);S.gold+=gold;const up=g.gainXp(xp);g.st(won?'wins':'loss');g.st('team');g.ach('team');if(won)g.ach('teamwin');
      S.tid=Math.max(0,S.tid-Math.min(S.tid,(tg.result||{}).rounds||5));S.hp=Math.max(1,Math.min(g.K().kp,+me.hp||1));
      const E=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      const rep=(tg.report||'')+`<p class="fin"><b>${E(S.name)}</b> ${won?`vann och får ${xp} erfarenhet och ${gold} silvermynt.`:`förlorade men får ${xp} erfarenhet för mödan.`}${up?` <b>${E(S.name)} stiger till grad ${S.lvl}!</b>`:''}</p>`;
      S.hist.unshift({t:STRID._now,n:'Lagspel: '+tg.name,w:won,rep,c:'team'});S.hist=S.hist.slice(0,50);
      return {won,rep,rounds:(tg.result||{}).rounds||0,events:[],opponent:{n:tg.name,tg:tg.id}};
    },{pre:(db,body)=>Number.isInteger(+body.gid)&&+body.gid>0?db.tgGet(+body.gid):null}),
    real:Object.assign(function(S,g,body,def){
      if(!g.exam())return {error:'Du måste ta gladiatorexamen först.'};
      if(!def||!def.data||!def.data.base)return {error:'Gladiatorn kunde inte laddas.'};
      if(def.user_id===body._uid)return {error:'Du kan inte utmana dig själv.'};
      if(def.data.dead)return {error:'Gladiatorn är död.'};
      S.chal=S.chal||{};const last=S.chal[def.user_id]||0;if(STRID._now-last<2*60000)return {error:'Du har nyss utmanat den gladiatorn. Vänta en stund.'};
      const e=g.fightBlock(10);if(e)return {error:e};
      S.chal[def.user_id]=STRID._now;for(const k in S.chal)if(STRID._now-S.chal[k]>3600000)delete S.chal[k];
      const d=def.data,opp={...d,name:def.name||d.name},pet=(d.pets||[]).find(x=>x.u===d.petOn);
      const Pf=mkF(S,0,g.tacOpt()),E=mkF(opp,1,{give:(d.give??30)/100,tac:d.tac||{p:'nor',s:'nor'},pet:pet&&!(pet.inj>STRID._now)?pet:null});
      const res=battle([Pf],[E]),rep=g.after(res,Pf,'pvp',opp,{title:'Utmaning mot '+opp.name,foes:[E],real:true});
      return {won:res.winA,rep,rounds:res.rounds,events:res.events,opponent:{n:opp.name,lvl:opp.lvl,uid:def.user_id},
        notice:{user_id:def.user_id,from_user:body._uid,text:`${S.name} utmanade ${opp.name} och ${res.winA?'vann':'förlorade'}.`,report:rep,won:!res.winA}};
    },{pre:(db,body)=>/^[0-9a-f-]{36}$/i.test(String(body.defender||''))?db.glad(body.defender):null})
  },

  // Taktiken är det enda klienten får välja, och den gäller bara den här striden.
  // Standardtaktiken (S.tac/S.give, mot odjur S.btac/S.bgive) ändras inte.
  // Okända värden ignoreras.
  // Värden utanför det tillåtna (t.ex. från en gammal sparning) rättas innan servern räknar.
  clampS(S,k){if(!(S.hp<=k.kp))S.hp=k.kp;if(!(S.tid<=k.tidMax))S.tid=k.tidMax;if(!(S.form<=100))S.form=100;if(S.tid<0)S.tid=0},
  fightTac(S,body,beast){
    const base=beast?{p:(S.btac||S.tac).p,s:(S.btac||S.tac).s,give:S.bgive??S.give}:{p:S.tac.p,s:S.tac.s,give:S.give};
    const t=body&&body.tac;
    if(t&&typeof t==='object'){if(PRIM.some(x=>x[0]===t.p))base.p=t.p;if(SEC.some(x=>x[0]===t.s))base.s=t.s}
    if(Number.isFinite(body&&body.give))base.give=Math.max(0,Math.min(100,Math.round(body.give)));
    return base;
  },

  // body: {kind, request_id, tac, give, ...}
  // db: {context(uid, request_id) -> {glad:{data, ver}|null, action:{user_id, response}|null, world},
  //      apply(args) -> svar från apply_fight}
  // context läser allt i en och samma ögonblicksbild av databasen. Är handlingen
  // redan gjord skickas samma svar igen. Blir en annan begäran med samma request_id
  // klar efter läsningen så räknar den här på det gamla läget, och apply_fight ger
  // då det sparade svaret.
  async run({uid,body,db,nowMs,seed}){
    const kind=body&&body.kind,flow=STRID.FLOWS[kind];
    if(!flow)return {ok:false,error:'Okänd strid.'};
    const rid=String(body.request_id||'');
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid))return {ok:false,error:'Ogiltigt request_id.'};
    for(let attempt=0;attempt<3;attempt++){
      const ctx=await db.context(uid,rid),row=ctx&&ctx.glad,prev=ctx&&ctx.action,world=(ctx&&ctx.world)||{};
      if(ctx&&ctx.banned)return {ok:false,error:'Kontot är avstängt.'};
      if(prev){if(prev.user_id!==uid)return {ok:false,error:'Ogiltigt request_id.'};
        return {ok:true,replay:true,ver:row&&row.ver,data:row&&row.data,...(prev.response||{})}}
      if(!row)return {ok:false,error:'Du har ingen gladiator.'};
      const S=SPEL.fix(JSON.parse(JSON.stringify(row.data))),toasts=[];
      const bLv=id=>((world.build||{})[id]||{}).lv||1;
      if(ctx&&'clan' in ctx)S.clanLar=ctx.clan?ctx.clan.lar:0; // lärosalen räknas av databasen (migrering 013)
      const pre=flow.pre?await flow.pre(db,body,uid):null;STRID._now=nowMs;body._uid=uid;
      const out=withRng(seed,()=>{
        const k=calc(S);Object.assign(S,RULES.regen(S,k.kp,k.tidMax,nowMs));S.mix=S.mix.filter(m=>m.until>nowMs);STRID.clampS(S,k);
        const tac=STRID.fightTac(S,body,kind==='beast');
        // Gravgården sparas inte online (inte heller före fas 3), därför world:()=>null.
        const g=SPEL.ctx(S,{toast:t=>toasts.push(t),clock:STRID.clock,bLv,world:()=>null,tac});
        return flow(S,g,body,pre);
      },nowMs);
      if(out.error)return {ok:false,error:out.error};
      const response={won:out.won,rep:out.rep,toasts,events:out.events||[]}; // events: uppspelningen i webbläsaren
      const r=await db.apply({uid,request_id:rid,kind,seed,expected_ver:row.ver,data:S,
        fight:{now:nowMs,won:out.won,rounds:out.rounds,events:out.events,opponent:out.opponent,
               reward:{lvl:[row.data.lvl,S.lvl],xp:[row.data.xp,S.xp],gold:(S.gold||0)-(row.data.gold||0)}},
        response});
      if(r&&r.conflict)continue;
      if(!r||!r.ok)return {ok:false,error:(r&&r.error)||'Striden kunde inte sparas.'};
      if(r.replay)return {ok:true,replay:true,ver:r.ver,data:r.data,...(r.response||{})};
      if(out.notice&&db.notice)await db.notice(out.notice).catch(()=>{});
      if(out.clanOps&&db.clanApply)await db.clanApply(out.clanOps.cid,uid,out.clanOps.ops).catch(e=>console.error('klan',e));
      return {ok:true,ver:r.ver,data:S,...response};
    }
    return {ok:false,error:'Gladiatorn ändrades samtidigt. Försök igen.'};
  }
  ,
  // Klockslaget i Sverige, för köpmän som bara är öppna på natten.
  hour:t=>+new Date(t).toLocaleString('sv-SE',{hour:'2-digit',hour12:false,timeZone:'Europe/Stockholm'}).slice(0,2),

  // Handlingar i staden (fas 4): body {kind:'act', act, request_id, ...}. Samma regler
  // som i webbläsaren (handling.js), med serverns läge, klocka och request_id.
  async act({uid,body,db,nowMs,seed=1}){
    const act=body&&body.act;if(!HANDL.A[act])return {ok:false,error:'Okänd handling.'};
    const rid=String(body.request_id||'');
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid))return {ok:false,error:'Ogiltigt request_id.'};
    for(let attempt=0;attempt<3;attempt++){
      const ctx=await db.context(uid,rid),row=ctx&&ctx.glad,prev=ctx&&ctx.action,world=(ctx&&ctx.world)||{};
      if(ctx&&ctx.banned)return {ok:false,error:'Kontot är avstängt.'};
      if(prev){if(prev.user_id!==uid)return {ok:false,error:'Ogiltigt request_id.'};
        return {ok:true,replay:true,ver:row&&row.ver,data:row&&row.data,...(prev.response||{})}}
      if(!row)return {ok:false,error:'Du har ingen gladiator.'};
      const S=SPEL.fix(JSON.parse(JSON.stringify(row.data))),toasts=[];
      const bLv=id=>((world.build||{})[id]||{}).lv||1;
      const out=withRng(seed,()=>{
        const k=calc(S);Object.assign(S,RULES.regen(S,k.kp,k.tidMax,nowMs));S.mix=S.mix.filter(m=>m.until>nowMs);STRID.clampS(S,k);
        if(ctx&&'clan' in ctx)S.clanLar=ctx.clan?ctx.clan.lar:0;
        const g=SPEL.ctx(S,{toast:t=>toasts.push(t),clock:STRID.clock,bLv,world:()=>null});
        return HANDL.run(S,act,body.args||{},{now:nowMs,bLv,hour:STRID.hour(nowMs),g,world,clan:ctx&&ctx.clan});
      },nowMs);
      if(out.error)return {ok:false,error:out.error};
      const response={toast:out.toast,toasts,info:out.info};
      const r=await db.apply({uid,request_id:rid,kind:'act:'+act,seed,expected_ver:row.ver,data:S,fight:null,response,build:out.build||null});
      if(r&&r.conflict)continue;
      if(!r||!r.ok)return {ok:false,error:(r&&r.error)||'Handlingen kunde inte sparas.'};
      if(r.replay)return {ok:true,replay:true,ver:r.ver,data:r.data,...(r.response||{})};
      return {ok:true,ver:r.ver,data:S,...response,world:r.world||null};
    }
    return {ok:false,error:'Gladiatorn ändrades samtidigt. Försök igen.'};
  }
};
