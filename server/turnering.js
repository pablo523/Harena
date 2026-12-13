/* ===================== HARENA – turneringar på servern =====================
   Spelar en turnering som admin har skapat. Körs i Edge Function "fight"
   (kind tour_run) och i testerna. Beror på data.js, engine.js, rules.js,
   spel.js och server/strid.js. Alla deltagare får full KP inför varje match.
   Resultatet räknas för alla deltagare och sparas i en transaktion. */
const TURN={
  // Rundornas namn, räknat bakifrån.
  roundName(left){return left===2?'final':left<=4?'semifinal':left<=8?'kvartsfinal':'runda'},

  // t: turneringen, parts: [{user_id, fee, data, ver}], world: stadens data.
  // Returnerar {status, updates:[{user_id, ver, data}], result}.
  play(t,parts,world,seed,nowMs){
    return withRng(seed,()=>{
      const bLv=id=>((world.build||{})[id]||{}).lv||1,size=t.team_size||1;
      // Gladiatorerna som de ser ut nu, med KP och tid laddade till starttiden.
      const P=parts.map(p=>{const S=SPEL.fix(JSON.parse(JSON.stringify(p.data))),k=calc(S);Object.assign(S,RULES.regen(S,k.kp,k.tidMax,nowMs));S.mix=S.mix.filter(m=>m.until>nowMs);
        // Vald turneringstaktik (migrering 006), annars standardtaktiken.
        const tac=p.tac?STRID.fightTac(S,{tac:p.tac,give:p.tac.give},false):null;
        return {uid:p.user_id,ver:p.ver,fee:p.fee||0,S,tac,g:SPEL.ctx(S,{toast:()=>{},clock:STRID.clock,bLv,world:()=>null,tac})}});
      const refund=(p,why)=>{p.S.gold=(p.S.gold||0)+p.fee;if(why)p.g.msg(why)};
      const out=status=>({status,updates:P.map(p=>({user_id:p.uid,ver:p.ver,data:p.S})),result:R});
      const R={rounds:[],players:P.map(p=>({uid:p.uid,name:p.S.name})),bots:0};
      // Döda gladiatorer kan inte delta: avgiften tillbaka.
      const alive=P.filter(p=>!p.S.dead);P.filter(p=>p.S.dead).forEach(p=>refund(p,null));
      const cancel=why=>{alive.forEach(p=>refund(p,`${t.name} ställdes in: ${why}. Avgiften har betalats tillbaka.`));R.cancelled=why;return out('cancelled')};
      // Lag (eller ensamma gladiatorer), i slumpad ordning.
      const order=alive.slice();for(let i=order.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
      let units=[];for(let i=0;i<order.length;i+=size)units.push(order.slice(i,i+size).map(p=>({p})));
      const avg=Math.round(alive.reduce((a,p)=>a+p.S.lvl,0)/Math.max(1,alive.length))||t.lo;
      const bot=()=>{R.bots++;const g=genGlad(clamp(avg+rnd(-1,1),t.lo,Math.min(t.hi,60)));return {bot:g}};
      if(t.bots){
        units.forEach(u=>{while(u.length<size)u.push(bot())});
        let n=2;while(n<units.length)n*=2;while(units.length<n)units.push(Array.from({length:size},bot));
      }else{
        if(units.length&&units[units.length-1].length<size&&units.length>1){const last=units.pop();last.forEach((m,i)=>units[i%units.length].push(m))}
      }
      if(units.length<2)return cancel(t.bots?'inga deltagare':'för få anmälda');
      const nameOf=m=>m.p?m.p.S.name:m.bot.name,lvlOf=m=>m.p?m.p.S.lvl:m.bot.lvl;
      const tag=u=>u.map(nameOf);
      // Visas i schemat: namn, grad, ras och om det är en bot.
      const info=u=>u.map(m=>({n:nameOf(m),lv:lvlOf(m),r:m.p?m.p.S.race:m.bot.race,bot:!m.p}));
      P.forEach(p=>{if(!p.S.dead){p.g.st('tour');p.g.ach('tour')}});
      // Utslagsträd. Udda antal: den sista går vidare utan match.
      let left=units;
      while(left.length>1){
        const next=[],round=[],rn=TURN.roundName(left.length);
        for(let i=0;i<left.length;i+=2){
          const A=left[i],B=left[i+1];if(!B){next.push(A);round.push({a:tag(A),ad:info(A),bye:true});continue}
          const fa=[],fb=[];
          const mk=(m,side)=>{if(m.p){if(m.p.S.dead)return null;const k=calc(m.p.S),o=m.p.g.tacOpt();return mkF(m.p.S,side,{...o,hp:k.kp,give:t.death?0:o.give})}
            return mkF(m.bot,side,{give:t.death?0:.15,tac:m.bot.tac})};
          A.forEach(m=>{const f=mk(m,0);if(f){f._m=m;fa.push(f)}});B.forEach(m=>{const f=mk(m,1);if(f){f._m=m;fb.push(f)}});
          let winA,rep='';
          if(!fa.length||!fb.length){winA=fa.length>0}
          else{
            const res=battle(fa,fb,{death:t.death});winA=res.winA;
            const mirror={...res,winA:!res.winA,A:res.B,B:res.A};
            const title=`${t.name}, ${rn}`;
            const realA=fa.filter(f=>f._m.p),realB=fb.filter(f=>f._m.p);
            const opp=(fs)=>({name:nameOf(fs[0]._m),lvl:lvlOf(fs[0]._m)});
            const ex={title,death:t.death,noForm:true,xpMult:1.4,noGold:true,team:size>1};
            realA.forEach(f=>{const r=f._m.p.g.after(res,f,'pvp',opp(fb),{...ex,foes:fb});if(!rep)rep=r});
            realB.forEach(f=>{const r=f._m.p.g.after(mirror,f,'pvp',opp(fa),{...ex,foes:fa});if(!rep)rep=r});
            if(!rep)rep=res.out.join('');
          }
          round.push({a:tag(A),b:tag(B),ad:info(A),bd:info(B),w:winA?0:1,rep});next.push(winA?A:B);
          const loser=winA?B:A;loser.forEach(m=>{if(m.p&&!m.p.S.dead)m.p.g.msg(`Du åkte ut ur ${t.name} (${rn}).`)});
          if(left.length===2){R.second=tag(loser);R._second=loser}
        }
        R.rounds.push(round);left=next;
      }
      const win=left[0];R.winner=tag(win);R.winUids=win.filter(m=>m.p).map(m=>m.p.uid);R.teams=units.map(info);
      // Prispotten: avgifterna plus arrangörens pott. 70 % till segraren, 30 % till tvåan.
      const pot=alive.reduce((a,p)=>a+p.fee,0)+(t.pot_extra||0);R.pot=pot;
      const share=(u,amount)=>{const real=u.filter(m=>m.p&&!m.p.S.dead);if(!real.length)return 0;const each=Math.floor(amount/real.length);real.forEach(m=>{m.p.S.gold=(m.p.S.gold||0)+each});return each};
      const second=R._second;delete R._second;
      const p1=share(win,second?Math.round(pot*.7):pot),p2=second?share(second,pot-Math.round(pot*.7)):0;
      R.prize={first:p1,second:p2,item:t.prize_item||null};
      win.forEach(m=>{if(!m.p||m.p.S.dead)return;const S=m.p.S,g=m.p.g;g.st('tourwin');g.ach('tourwin');
        if(t.prize_item&&ITEMS[t.prize_item])S.inv.push({u:S.nu++,id:t.prize_item,ench:[]});
        if(t.legend){S.merits??={};(S.merits.legend??=[]).push({t:nowMs,n:t.name});g.ach('legend');
          // Legendens belöning: 60 egenskapspoäng och poletter till Kejsarens förråd.
          S.pts=(S.pts||0)+60;S.legTok??={a:0,x:0,w:0};for(const k in LEGEND_TOK)S.legTok[k]=(S.legTok[k]||0)+LEGEND_TOK[k];
          g.msg(`Du har vunnit ${t.name} och kröns till legend! Du får 60 egenskapspoäng och poletter till Kejsarens förråd.`)}
        g.msg(`Du vann ${t.name} och fick ${p1} silvermynt${t.prize_item&&ITEMS[t.prize_item]?' och '+ITEMS[t.prize_item].n.toLowerCase():''}!`)});
      if(second)second.forEach(m=>{if(m.p&&!m.p.S.dead&&p2)m.p.g.msg(`Du kom tvåa i ${t.name} och fick ${p2} silvermynt.`)});
      // Är "Återställ efter turneringsstrid" avbockad blir turneringstaktiken den nya standardtaktiken.
      P.forEach(p=>{if(p.tac&&p.S.tacReset===false){p.S.tac={p:p.tac.p,s:p.tac.s};p.S.give=p.tac.give}});
      return out('done');
    },nowMs);
  },

  // body: {kind:'tour_run', tournament}. Vem som helst som är inloggad får starta
  // en turnering vars starttid har passerat; resultatet blir detsamma oavsett vem.
  async run({body,db,nowMs,seed}){
    const id=body.tournament;if(!Number.isInteger(id)||id<1)return {ok:false,error:'Okänd turnering.'};
    for(let attempt=0;attempt<5;attempt++){
      const c=await db.tourContext(id),t=c&&c.t;
      if(!t)return {ok:false,error:'Okänd turnering.'};
      if(t.status!=='open')return {ok:true,status:t.status};
      const start=Date.parse(t.starts_at);if(nowMs<start)return {ok:true,status:'open',wait:start-nowMs};
      const r=TURN.play(t,c.signups||[],c.world||{},seed,start);
      r.result.seed=seed; // sparas så att turneringen kan spelas om och kontrolleras
      const a=await db.applyTour({id,status:r.status,updates:r.updates,result:r.result});
      if(a&&a.conflict)continue;
      if(!a||!a.ok)return {ok:false,error:(a&&a.error)||'Turneringen kunde inte sparas.'};
      return {ok:true,status:a.status||r.status};
    }
    return {ok:false,error:'Deltagarna ändrades medan turneringen spelades. Försök igen.'};
  }
};
