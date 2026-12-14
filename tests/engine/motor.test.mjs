// Tester för stridsmotorn och spelreglerna. Kör: node --test tests/engine/
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
import vm from 'node:vm';
import * as C from '../../core.mjs';

const HERE=dirname(fileURLToPath(import.meta.url)),ROOT=join(HERE,'..','..');
const T0=1797000000000;
const RACES=['man','alv','dva','gob','ork','tro','odl','odo'];
const duel=(s,lvA,lvB=lvA)=>C.withRng(s,()=>{const a=C.genGlad(lvA,{race:RACES[s%8]}),b=C.genGlad(lvB,{race:RACES[(s+3)%8]});return C.battle([C.mkF(a,0)],[C.mkF(b,1)])},T0);

test('core.mjs är byggd från de aktuella källfilerna',()=>{
  execFileSync(process.execPath,[join(ROOT,'tools/bygg-karna.mjs'),'--kontroll'],{stdio:'pipe'});
});

test('Edge Function fight är byggd från de aktuella källfilerna',()=>{
  execFileSync(process.execPath,[join(ROOT,'tools/bygg-server.mjs'),'--kontroll'],{stdio:'pipe'});
});

test('samma seed ger exakt samma strid',()=>{
  for(let s=1;s<=100;s++){const a=duel(s,1+s%40),b=duel(s,1+s%40);
    assert.equal(a.out.join(''),b.out.join(''));assert.deepEqual(a.events,b.events);assert.equal(a.winA,b.winA)}
});

test('olika seeds ger olika strider',()=>{
  const set=new Set();for(let s=1;s<=50;s++)set.add(duel(s,20).out.join(''));
  assert.ok(set.size>=45,`bara ${set.size} unika av 50`);
});

test('motorn fungerar utan seed och klocka (som i webbläsaren)',()=>{
  const r=C.battle([C.mkF(C.genGlad(8,{race:'man'}),0)],[C.mkF(C.genGlad(8,{race:'ork'}),1)]);
  assert.equal(typeof r.winA,'boolean');assert.ok(r.rounds>0);
  const g=C.genGlad(3);assert.ok(Math.abs(g.born-Date.now())<5*864e5+1e9||g.born<=Date.now());
});

test('withRng återställer slump och klocka även vid fel',()=>{
  assert.throws(()=>C.withRng(1,()=>{throw new Error('x')},5));
  const r1=C.rnd(0,1e9),r2=C.rnd(0,1e9);assert.notEqual(r1,r2); // Math.random igen
  const g=C.genGlad(2);assert.ok(Math.abs(g.born-Date.now())<366*864e5); // riktig klocka igen
});

test('motorn ger samma resultat som före fas 2',()=>{
  // KP = hälsan sedan december 2026: den gamla motorn får samma KP-formel, resten jämförs som förut.
  const ctx=(d,e)=>{const c={console};vm.createContext(c);vm.runInContext(readFileSync(d,'utf8')+'\n'+readFileSync(e,'utf8').replace('const kpRaw=Math.round(8+e.hal*.37+c.lvl*1.1);','const kpRaw=Math.round(e.hal);')+'\n;this.API={mkF,battle,genGlad,genBeast,beastFighter,BEASTS};',c);return c};
  const old=ctx(join(HERE,'fixtures/data_fas1.js'),join(HERE,'fixtures/engine_fas1.js'));
  const mb=s=>{let a=s>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}};
  let diff=0;
  for(let s=1;s<=300;s++){const lv=1+(s%40),two=s%5===0;
    old.__rng=mb(s);old.__T=T0;vm.runInContext('Math.random=()=>__rng();Date.now=()=>__T',old);
    const O=old.API,oa=O.genGlad(lv),ob=O.genGlad(lv),oc=two?O.genGlad(lv):null;
    const or=O.battle(two?[O.mkF(oa,0),O.mkF(oc,0)]:[O.mkF(oa,0)],[O.mkF(ob,1)]);
    const nr=C.withRng(s,()=>{const a=C.genGlad(lv),b=C.genGlad(lv),c=two?C.genGlad(lv):null;return C.battle(two?[C.mkF(a,0),C.mkF(c,0)]:[C.mkF(a,0)],[C.mkF(b,1)])},T0);
    if(or.out.join('')!==nr.out.join('')||or.winA!==nr.winA||or.rounds!==nr.rounds)diff++}
  assert.equal(diff,0,`${diff} av 300 strider skiljer sig`);
});

test('händelserna börjar med start, slutar med end och stämmer med vinnaren',()=>{
  for(let s=1;s<=200;s++){const r=duel(s,1+s%45),e=r.events;
    assert.equal(e[0].t,'start');assert.equal(e.at(-1).t,'end');assert.equal(e.at(-1).winA,r.winA);assert.equal(e.at(-1).rounds,r.rounds);
    for(const x of e)assert.doesNotThrow(()=>JSON.stringify(x))}
});

test('KP i början minus skada plus läkning blir KP i slutet',()=>{
  let n=0;
  for(let s=1;s<=400;s++){const r=duel(s,1+s%45),st=r.events[0].f,end=r.events.at(-1);const hp=st.map(f=>f.hp);
    for(const e of r.events){if(e.t==='hit')hp[e.d]-=e.dmg;
      if(e.t==='effect'){if(e.k==='burn')hp[e.f]+=e.v;else if(e.k==='drain'){hp[e.d]-=e.v;hp[e.f]+=e.g}else if(e.k==='eld'||e.k==='heal')hp[e.d]+=e.v;else if(e.k==='rose')hp[e.f]+=e.v}}
    hp.forEach((h,i)=>{if(end.hp[i]>0){n++;assert.equal(h,end.hp[i],`seed ${s} kämpe ${i}`)}})}
  assert.ok(n>100);
});

test('balans: rimliga utfall (grova gränser, inte exakta värden)',()=>{
  let w=0;for(let s=1;s<=400;s++)if(duel(s,20).winA)w++;
  assert.ok(w>140&&w<260,`lika grad: A vann ${w} av 400`);
  let hi=0;for(let s=1;s<=200;s++)if(duel(s,20,8).winA)hi++;
  assert.ok(hi>170,`grad 20 mot grad 8: vann bara ${hi} av 200`);
  let R=0;for(let s=1;s<=200;s++)R+=duel(s,15).rounds;R/=200;
  assert.ok(R>2&&R<40,`snitt ${R} rundor`);
});

/* ---- Spelreglerna jämförs med formlerna som de såg ut i game.js före fas 2 (commit adc8ecc) ---- */
const PER_LVL=C.PER_LVL,XPNEXT=C.XPNEXT,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const OLD={
  regen(S,kp,tidMax,now){S={...S};S.laddT??=now;const n=Math.floor((now-S.laddT)/(3*60000));if(n>0){S.hp=Math.min(kp,S.hp+Math.round(kp*.34*n));S.tid=Math.min(tidMax,S.tid+13*n);S.laddT+=n*3*60000}
    S.formT??=now;const f=Math.floor((now-S.formT)/(10*60000));if(f>0){S.form=Math.min(100,S.form+5*f);S.formT+=f*10*60000}S.hp=Math.min(S.hp,kp);S.tid=Math.min(S.tid,tidMax);return S},
  reward(kind,won,lvO,lvl,school,b,team,xpMult,gMult){const ratio=clamp(lvO/lvl,.5,1.8);let xp,g;
    if(kind==='school'){xp=won?18+school*7:5;g=won?2+school:0}
    else if(kind==='beast'){xp=won?Math.round(b.xp*(1+lvO/10)):6;g=won?b.g+Math.round(lvO/3):0}
    else{xp=won?Math.round((40+lvO*9)*ratio*(team?1.3:1)):12;g=won?Math.round((6+lvO*2.5)*ratio):0}
    if(xpMult)xp=Math.round(xp*xpMult);if(gMult)g=Math.round(g*gMult);return {xp,g}},
  xpGain(x,race,inl,xpP){if(race==='odl')return Math.round(x);return Math.round(x*(1+inl/250+(xpP||0)/100))},
  levelUp(lvl,xp,pts,add){xp+=add;let up=0;while(lvl<60&&xp>=XPNEXT[lvl-1]){xp-=XPNEXT[lvl-1];lvl++;pts+=PER_LVL;up++}return {lvl,xp,pts,up}},
  form(form,won,dis){return Math.max(30,form-Math.round((won?3:6)*(1-dis/400)))},
  team(lv,won){return {xp:won?Math.round(25+lv*7):Math.round(8+lv*2.5),gold:won?10+lv*3:0}},
};

test('laddning, form och gradhöjning ger samma värden som före fas 2',()=>{
  const R=C.RULES,mb=C.mulberry32(99),ri=(a,b)=>a+Math.floor(mb()*(b-a+1));
  for(let i=0;i<5000;i++){
    const kp=ri(30,900),tidMax=ri(60,200),now=T0+ri(0,5e6),S={hp:ri(0,kp),tid:ri(0,tidMax),form:ri(30,100),laddT:i%7?now-ri(0,4e6):undefined,formT:i%5?now-ri(0,4e6):undefined};
    const o=OLD.regen(S,kp,tidMax,now),n=R.regen(S,kp,tidMax,now);
    for(const k of ['hp','tid','form','laddT','formT'])assert.equal(n[k],o[k],`regen ${k}`);
    // Belöningen (december 2026): beror inte på grad. Kontrolleras i testet nedan.
    const won=!!(i&1);
    const x=ri(0,3000),race=RACES[i%8],inl=ri(0,300),xpP=i%3?ri(0,30):undefined;assert.equal(R.xpBonus(x,race,inl,xpP),OLD.xpGain(x,race,inl,xpP));
    const L=ri(1,60),lx=ri(0,XPNEXT[L-1]||1),lp=ri(0,50),la=ri(0,40000);{const r=R.levelUp(L,lx,lp,la);let l=L,x=lx+la,p=lp;while(l<60&&x>=XPNEXT[l-1]){x-=XPNEXT[l-1];l++;p+=20}assert.deepEqual([r.lvl,r.xp,r.pts],[l,x,p])}
    const f=ri(30,100),dis=ri(0,400);assert.equal(R.formAfter(f,won,dis),OLD.form(f,won,dis));
    const tid=ri(0,200),rounds=ri(1,60);assert.equal(R.fightCost(tid,rounds),Math.min(tid,Math.max(5,rounds)));
    const fav=ri(0,100),lvl=ri(1,60);const cw=R.crowd(fav,lvl);assert.equal(cw.gift,fav>=40?Math.round(fav/100*20):0);assert.equal(cw.pop,Math.round(fav/10));
  }
  assert.equal(R.injury('school',false,.01),'school');assert.equal(R.injury('pvp',true,.99),'die');assert.equal(R.injury('pvp',false,.09),'die');assert.equal(R.injury('pvp',false,.1),'sick');
  assert.equal(R.foeDown(false,.079),'kill');assert.equal(R.foeDown(false,.08),'sick');assert.equal(R.foeDown(true,.9),'kill');
  assert.equal(R.deathResult('man',true),'undead');assert.equal(R.deathResult('odo',true),'dead');assert.equal(R.deathResult('man',false),'dead');
  assert.equal(R.clanXp(100,0),100);assert.equal(R.clanXp(100,5),110);
});

test('belöningen beror inte på grad (december 2026)',()=>{
  const R=C.RULES;
  for(let i=0;i<3000;i++){const lvl=1+(i%60),lvO=1+((i*7)%60);
    const w=R.baseReward('pvp',true,lvO,lvl,{});assert.ok(w.xp>=80&&w.xp<=140&&w.g>=20&&w.g<=40,'vinst '+JSON.stringify(w));
    assert.deepEqual(R.baseReward('pvp',false,lvO,lvl,{}),{xp:12,g:0});
    const t=R.baseReward('team',true,lvO,lvl,{team:true});assert.ok(t.xp>=104&&t.xp<=182);
    assert.deepEqual(R.baseReward('beast',true,lvO,lvl,{beast:{xp:30,g:3}}),{xp:30,g:3});
    assert.deepEqual(R.teamReward(lvl,true),{xp:140,gold:30})}
  // Gladiatorskolan: 12 vinster (utan bonusar) räcker till grad 4, 11 räcker inte.
  const sc=R.baseReward('school',true,1,1,{school:1}).xp;
  assert.equal(R.levelUp(1,0,0,sc*12).lvl,4);assert.ok(R.levelUp(1,0,0,sc*11).lvl<4);
  assert.equal(R.baseReward('school',false,1,1,{school:1}).xp,0);
});

test('fix() fyller i saknade fält i gamla sparfiler utan att skriva över befintliga',()=>{
  const fix=C.SPEL.fix;
  const old=fix({name:'Gammal',race:'man',lvl:7,xp:10,gold:55,form:80,inv:[{id:'x'}]});
  assert.equal(old.form,80);assert.equal(old.gold,55);assert.deepEqual(old.inv,[{id:'x'}]);
  for(const k of ['stats','mats','mix','ach','hist','eq','cd','pets','tac'])assert.ok(old[k]!=null,k);
  assert.equal(old.school,1);assert.equal(old.bank,0);
  const twice=fix(structuredClone(old));assert.deepEqual(twice,old);
});
