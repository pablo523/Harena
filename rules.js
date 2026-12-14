/* ===================== HARENA – spelregler (rena funktioner) =====================
   Belöningar, laddning, form, gradhöjning och skador efter strid. Funktionerna
   ändrar ingenting själva: de tar in värden och returnerar resultat, så att samma
   regler kan köras i webbläsaren och på servern (fas 3). Beror bara på data.js. */
const RULES={
  LADD_MS:3*60000,     // en laddning var tredje minut
  FORM_MS:10*60000,    // formen återhämtar sig var tionde minut
  SICK_MS:20*60000,    // sjukstugan efter att ha burits ut
  UNDEAD_SICK_MS:30*60000,

  // Laddning av KP, tid och form fram till tidpunkten now.
  regen(st,kp,tidMax,now){
    const o={hp:st.hp,tid:st.tid,form:st.form,laddT:st.laddT??now,formT:st.formT??now};
    const n=Math.floor((now-o.laddT)/RULES.LADD_MS);
    if(n>0){o.hp=Math.min(kp,o.hp+Math.round(kp*.34*n));o.tid=Math.min(tidMax,o.tid+13*n);o.laddT+=n*RULES.LADD_MS}
    const f=Math.floor((now-o.formT)/RULES.FORM_MS);
    if(f>0){o.form=Math.min(100,o.form+5*f);o.formT+=f*RULES.FORM_MS}
    o.hp=Math.min(o.hp,kp);o.tid=Math.min(o.tid,tidMax);return o},

  // Vad en strid kostar i tid.
  fightCost(tid,rounds){return Math.min(tid,Math.max(5,rounds))},

  // Grundbelöning före bonusar. kind: school, beast, team, adv, pvp.
  // o: {school, beast:{xp,g}, team, xpMult, gMult}
  // Belöningen beror inte på gladiatorns eller motståndarens grad (december 2026):
  //  * dueller, utmaningar, äventyr, bataljer och turneringar: vinst ger slumpvis
  //    WIN_XP erfarenhet och WIN_SM silver, förlust LOSS_XP erfarenhet;
  //  * bestar ger sin fasta erfarenhet och sitt fasta silver (t.ex. ung tiger 30 EP);
  //  * gladiatorskolan: SCHOOL_XP per vinst, så att 12 vunna matcher räcker till examen (grad 4).
  WIN_XP:[80,140],WIN_SM:[20,40],LOSS_XP:12,SCHOOL_XP:141,
  baseReward(kind,won,oppLvl,lvl,o={}){
    const r=([a,b])=>a+Math.floor(rand()*(b-a+1));let xp,g;
    if(kind==='school'){xp=won?RULES.SCHOOL_XP:0;g=won?2+o.school:0}
    else if(kind==='beast'){xp=won?o.beast.xp:6;g=won?o.beast.g:0}
    else{xp=won?Math.round(r(RULES.WIN_XP)*(o.team?1.3:1)):RULES.LOSS_XP;g=won?r(RULES.WIN_SM):0}
    if(o.xpMult)xp=Math.round(xp*o.xpMult);if(o.gMult)g=Math.round(g*o.gMult);
    if(o.noGold)g=0; // turneringar: silvret kommer från prispotten
    return {xp,g}},

  // Inlärningsförmågans bonus. Ödlemän har ingen inlärning.
  xpBonus(x,race,inl,xpP){if(race==='odl')return Math.round(x);return Math.round(x*(1+inl/250+(xpP||0)/100))},
  // Klanens lärosal ger extra erfarenhet.
  clanXp(x,lar){return lar?Math.round(x*(1+lar*.02)):x},

  // Formen sjunker efter en strid, mindre med hög disciplin.
  formAfter(form,won,dis){return Math.max(30,form-Math.round((won?3:6)*(1-dis/400)))},

  // Publikens gåva och popularitet.
  crowd(fav,lvl){return {gift:fav>=40?Math.round(fav/100*20):0, // inte efter grad
    pop:Math.round(fav/10),word:fav<10?'iskall':fav<30?'ljum':fav<55?'varm':fav<80?'het':'extatisk'}},

  // Lägg till erfarenhet och höj graden så långt den räcker.
  levelUp(lvl,xp,pts,add){let up=0;xp+=add;while(lvl<60&&xp>=XPNEXT[lvl-1]){xp-=XPNEXT[lvl-1];lvl++;pts+=PER_LVL;up++}return {lvl,xp,pts,up}},

  // Vad som händer när spelaren faller. r är ett slumptal 0–1.
  injury(kind,death,r){if(kind==='school')return 'school';if(death)return 'die';return r<.1?'die':'sick'},
  // Om spelaren dör: blir odöd om staden har byggt köpmännens andra nivå och spelaren inte redan är odöd.
  deathResult(race,canUndead){return race!=='odo'&&canUndead?'undead':'dead'},

  // En motståndare som faller: dör (dödsmatch eller 8 %) eller bärs ut. r är ett slumptal 0–1.
  foeDown(death,r){return death||r<.08?'kill':'sick'},

  // Belöning för lagspel med riktiga spelare.
  // Lagspel: samma på alla grader (december 2026).
  teamReward(lvl,won){return {xp:won?140:15,gold:won?30:0}}
};
