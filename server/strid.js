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
    }
  },

  // Taktiken är det enda klienten får välja, och den gäller bara den här striden.
  // Standardtaktiken (S.tac/S.give, mot odjur S.btac/S.bgive) ändras inte.
  // Okända värden ignoreras.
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
      if(prev){if(prev.user_id!==uid)return {ok:false,error:'Ogiltigt request_id.'};
        return {ok:true,replay:true,ver:row&&row.ver,data:row&&row.data,...(prev.response||{})}}
      if(!row)return {ok:false,error:'Du har ingen gladiator.'};
      const S=SPEL.fix(JSON.parse(JSON.stringify(row.data))),toasts=[];
      const bLv=id=>((world.build||{})[id]||{}).lv||1;
      const out=withRng(seed,()=>{
        const k=calc(S);Object.assign(S,RULES.regen(S,k.kp,k.tidMax,nowMs));S.mix=S.mix.filter(m=>m.until>nowMs);
        const tac=STRID.fightTac(S,body,kind==='beast');
        // Gravgården sparas inte online (inte heller före fas 3), därför world:()=>null.
        const g=SPEL.ctx(S,{toast:t=>toasts.push(t),clock:STRID.clock,bLv,world:()=>null,tac});
        return flow(S,g,body);
      },nowMs);
      if(out.error)return {ok:false,error:out.error};
      const response={won:out.won,rep:out.rep,toasts};
      const r=await db.apply({uid,request_id:rid,kind,seed,expected_ver:row.ver,data:S,
        fight:{now:nowMs,won:out.won,rounds:out.rounds,events:out.events,opponent:out.opponent,
               reward:{lvl:[row.data.lvl,S.lvl],xp:[row.data.xp,S.xp],gold:(S.gold||0)-(row.data.gold||0)}},
        response});
      if(r&&r.conflict)continue;
      if(!r||!r.ok)return {ok:false,error:(r&&r.error)||'Striden kunde inte sparas.'};
      if(r.replay)return {ok:true,replay:true,ver:r.ver,data:r.data,...(r.response||{})};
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
      if(prev){if(prev.user_id!==uid)return {ok:false,error:'Ogiltigt request_id.'};
        return {ok:true,replay:true,ver:row&&row.ver,data:row&&row.data,...(prev.response||{})}}
      if(!row)return {ok:false,error:'Du har ingen gladiator.'};
      const S=SPEL.fix(JSON.parse(JSON.stringify(row.data))),toasts=[];
      const bLv=id=>((world.build||{})[id]||{}).lv||1;
      const out=withRng(seed,()=>{
        const k=calc(S);Object.assign(S,RULES.regen(S,k.kp,k.tidMax,nowMs));S.mix=S.mix.filter(m=>m.until>nowMs);
        const g=SPEL.ctx(S,{toast:t=>toasts.push(t),clock:STRID.clock,bLv,world:()=>null});
        return HANDL.run(S,act,body.args||{},{now:nowMs,bLv,hour:STRID.hour(nowMs),g,world});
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
