/* ===================== HARENA – klanstrider och vidunder på servern =====================
   Läggs till i STRID.FLOWS. Klanen och medlemmarnas gladiatorer läses med
   clan_context, och resultatet skrivs med clan_apply (migrering 013).
   Beror på data.js, engine.js, rules.js, spel.js och server/strid.js. */
const KLAN={
  // Vidundrets grad och hälsa, som i game.js när en strid påbörjas.
  monOf(m,members){const avg=Math.round(members.reduce((s,x)=>s+(x.lvl||1),0)/Math.max(1,members.length)),lv=clamp(avg+3,m.lo,m.hi),
    bb=BEASTS.find(x=>x.n===m.n)||BEASTS[BEASTS.length-1],f=beastFighter(bb,lv,1);return {lv,max:Math.round(f.max*m.m)}},
  active:(d,now)=>(d.mon||[]).filter(x=>x.hp>0&&now-x.at<3*864e5),
  // Ledaren påbörjar en strid mot ett vidunder (kind cmon_start). Ändrar bara klanen.
  async monStart({uid,body,db,nowMs,seed=1}){
    const cx=await db.clanContext(String(body.cid||''));if(!cx||!cx.clan)return {ok:false,error:'Klanen finns inte.'};
    if(cx.clan.leader!==uid)return {ok:false,error:'Bara ledaren kan påbörja en strid mot ett vidunder.'};
    const m=CMON[body.m];if(!Number.isInteger(body.m)||!m)return {ok:false,error:'Okänt vidunder.'};
    if(KLAN.active(cx.clan.data||{},nowMs).length>=2)return {ok:false,error:'Klanen har redan två aktiva vidunder.'};
    const me=cx.members.find(x=>x.user_id===uid);
    const {lv,max}=withRng(seed,()=>KLAN.monOf(m,cx.members),nowMs);
    const r=await db.clanApply(cx.clan.id,uid,{monAdd:{id:'m'+nowMs,n:m.n,lo:m.lo,hi:m.hi,lv,hp:max,max,tries:m.tries,used:0,at:nowMs,by:{},rw:m.m*400},
      log:[`${me?me.name:'Ledaren'} påbörjade en strid mot ${m.n}`]});
    return r&&r.ok?{ok:true,toast:`Striden mot ${m.n} har börjat!`}:{ok:false,error:(r&&r.error)||'Det gick inte.'}}
};
const clanPre=(db,body)=>/^[a-z0-9-]{3,24}$/.test(String(body.cid||''))?db.clanContext(body.cid):null;
const E_=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Klanstrid: ledaren startar, var sjätte timme. Lagets gladiatorer läses från databasen.
STRID.FLOWS.cfight=Object.assign(function(S,g,body,cx){
  if(!cx||!cx.clan)return {error:'Klanen finns inte.'};const c=cx.clan,d=c.data||{},uid=body._uid,now=STRID._now;
  if(c.leader!==uid)return {error:'Bara ledaren kan starta en klanstrid.'};
  const last=(d.battles||[])[0];if(last&&now-last.at<6*3600e3)return {error:'Nästa klanstrid kan inte startas än.'};
  const mem=cx.members;const n=Math.floor(+body.n||0);if(n<1||n>Math.min(5,mem.length))return {error:'Ogiltig lagstorlek.'};
  const e=g.fightBlock(10);if(e)return {error:e};
  const picked=mem.slice(0,n);if(!picked.some(m=>m.user_id===uid))picked[picked.length-1]=mem.find(m=>m.user_id===uid)||{user_id:uid};
  const team=picked.map(m=>m.user_id===uid?S:SPEL.fix(JSON.parse(JSON.stringify(m.data)))),uids=picked.map(m=>m.user_id);
  const others=CLANS.filter(x=>x.id!==c.id),opp=pick(others).n+' (gästlag)';
  const A=team.map(x=>{const f=mkF(x,0,x===S?{...g.tacOpt(),hp:undefined}:{});if(x===S)f.isP=true;f.hp=f.max;return f}),B=team.map(x=>mkF(genGlad(clamp(x.lvl+rnd(-1,1),1,60)),1));
  const res=battle(A,B,{});const P0=A.find(f=>f.isP);
  const rep=g.after(res,P0,'team',{lvl:Math.round(team.reduce((s,x)=>s+x.lvl,0)/team.length)},{type:'klanstrid',title:`${c.name} mot ${opp}`,team:true});
  const won=res.winA,gain=won?150*n:0;
  return {won,rep,rounds:res.rounds,events:res.events,opponent:{n:opp,clan:c.id},
    clanOps:{cid:c.id,ops:{battle:{at:now,opp,team:team.map(x=>x.name).join(', '),won,rep:rep.length<60000?rep:'',gain,uids},log:[`Klanstrid mot ${opp}: ${won?'vinst, kassan fick '+gain+' sm':'förlust'}`]}}};
},{pre:clanPre});

// Attack mot klanens vidunder: en gång per dygn och medlem.
STRID.FLOWS.cmon=Object.assign(function(S,g,body,cx){
  if(!cx||!cx.clan)return {error:'Klanen finns inte.'};const c=cx.clan,uid=body._uid,now=STRID._now;
  if(!cx.members.some(x=>x.user_id===uid))return {error:'Du är inte medlem i klanen.'};
  const m=KLAN.active(c.data||{},now).find(x=>x.id===body.mid);if(!m)return {error:'Vidundret finns inte längre.'};
  if(S.lvl<m.lo||S.lvl>m.hi)return {error:`Vidundret är för grad ${m.lo}–${m.hi}.`};
  if(m.used>=m.tries)return {error:'Inga försök kvar.'};
  if((m.by||{})[uid]&&now-m.by[uid]<864e5)return {error:'Du har redan attackerat i dag.'};
  const e=g.fightBlock(10);if(e)return {error:e};
  const bb=BEASTS.find(x=>x.n===m.n)||BEASTS[BEASTS.length-1];const E=beastFighter(bb,m.lv,1);E.hp=Math.min(E.max,m.hp);const P0=mkF(S,0,g.tacOpt());
  const res=battle([P0],[E],{});const dealt=Math.max(0,Math.round(Math.min(m.hp,P0.st.dd)));
  let rep=g.after(res,P0,'beast',{lvl:m.lv},{fighter:E,beast:bb,title:m.n+' (klanvidunder)',foes:[E]})+`<p class="fin"><b>Du gjorde ${dealt} i skada på vidundret.</b></p>`;
  if(m.hp-dealt<=0){g.gainXp(50*m.lv);g.msg(`${m.n} är besegrat! Du får ${50*m.lv} erfarenhet.`)}
  return {won:res.winA,rep,rounds:res.rounds,events:res.events,opponent:{n:m.n,lvl:m.lv,clanMon:m.id},
    clanOps:{cid:c.id,ops:{monHit:{id:m.id,dealt},log:[`${S.name} gjorde ${dealt} i skada på ${m.n}`]}}};
},{pre:clanPre});
