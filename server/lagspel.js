/* ===================== HARENA – lagspel på servern =====================
   Värden startar lagspelet (kind tg_run). Servern läser deltagarnas gladiatorer
   ur databasen (inte det klienten skickade in), spelar matchen och sparar
   resultatet med apply_team. Varje deltagare hämtar sedan sin belöning med
   strid-flödet "team" (STRID.FLOWS.team). Beror på data.js, engine.js och spel.js. */
const LAG={
  // g: lagspelet, glads: {uid: gladiatordata}. Returnerar {rep, result}.
  fight(g,glads,nowMs){const st=g.settings||{},per=clamp(+st.per||2,1,5);let slots=(g.slots||[]).filter(x=>glads[x.uid]).map(x=>({...x}));
    if(st.random){const hs=slots.slice().sort(()=>rand()-.5);hs.forEach((x,i)=>x.team=st.beast?0:i%2)}
    slots.forEach(x=>{x.team=x.team===1&&!st.beast?1:0});
    const avg=Math.round(slots.reduce((s,x)=>s+(glads[x.uid].lvl||1),0)/Math.max(1,slots.length))||1;const T=[[],[]];
    slots.forEach(x=>{const d=SPEL.fix(JSON.parse(JSON.stringify(glads[x.uid]))),k=calc(d);Object.assign(d,RULES.regen(d,k.kp,k.tidMax,nowMs));
      const tac={p:x.tac&&PRIM.some(y=>y[0]===x.tac.p)?x.tac.p:d.tac.p,s:x.tac&&SEC.some(y=>y[0]===x.tac.s)?x.tac.s:d.tac.s};const f=mkF(d,x.team,{tac,give:clamp(+(x.give??15),0,90)/100,hp:Math.max(1,d.hp||1)});f.uid=x.uid;T[x.team].push(f)});
    for(let t=0;t<2;t++)while(T[t].length<per){if(t===1&&st.beast){const near=BEASTS.slice().sort((a,b)=>Math.abs(a.lv-avg)-Math.abs(b.lv-avg));T[1].push(beastFighter(near[rnd(0,Math.min(4,near.length-1))],clamp(avg,1,60),1))}else if(st.bots)T[t].push(mkF(genGlad(clamp(avg+rnd(-1,1),st.lo||1,st.hi||60)),t));else break}
    if(!T[0].length||!T[1].length)return null;
    const res=battle(T[0],T[1],{});const won=res.winA?0:1;const per2={};[...T[0],...T[1]].forEach(f=>{if(f.uid)per2[f.uid]={won:f.side===won,hp:Math.max(1,Math.round(f.hp))}});
    const E=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const who=f=>`<span class="${f.side===0?'p':'e'}">${E(f.name)}</span> ( ${f.race==='best'?'odjur':(RACES.find(r=>r.id===f.race)||{n:''}).n.toLowerCase()+', grad '+f.lvl} )`;
    const when=new Date(nowMs).toLocaleString('sv-SE',{timeZone:'Europe/Stockholm'});
    const rep=`<p class="hd"><b>typ:</b> lagspel – ${E(g.name)}<br><b>info:</b> En match mellan ${T[0].length+T[1].length} deltagare. Utspelades ${when}.</p><p class="hd"><b>Lag 1</b><br>${T[0].map(who).join('<br>')}</p><p class="hd"><b>Lag 2</b><br>${T[1].map(who).join('<br>')}</p>${res.out.join('')}<div class="rcard rend"><p class="fin"><b>Lag ${won+1} går segrande ur striden!</b></p>${res.sum.join('')}</div>`;
    return {rep,result:{win:won,rounds:res.rounds,per:per2}}},

  async run({uid,body,db,nowMs,seed=1}){
    const gid=Number(body.gid);if(!Number.isInteger(gid)||gid<=0)return {ok:false,error:'Okänt lagspel.'};
    const g=await db.tgGet(gid);if(!g)return {ok:false,error:'Lagspelet finns inte längre.'};
    if(g.host!==uid)return {ok:false,error:'Bara värden kan starta lagspelet.'};
    if(g.status!=='open')return {ok:true,game:g};
    const glads={};for(const x of g.slots||[]){const r=await db.glad(x.uid);if(r&&r.data&&r.data.base&&!r.data.dead)glads[x.uid]=r.data}
    const out=withRng(seed,()=>LAG.fight(g,glads,nowMs),nowMs);if(!out)return {ok:false,error:'Det finns inte tillräckligt med deltagare.'};
    const saved=await db.applyTeam(gid,out.rep,out.result);return {ok:true,game:saved}}
};
