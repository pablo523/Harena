//
globalThis.mkBuild=function(lv,o={}){const pts=START_PTS+(lv-1)*PER_LVL;const wt=o.wt||'sva',style=o.style||'sh';
 const w=o.w||{hal:.25,str:.24,uth:.16,ini:.07,und:.07,[wt]:.21,sko:style==='sh'?.08:0};const b=Object.fromEntries(ALLK.map(k=>[k,0]));let s=0;for(const k in w)s+=w[k];for(const k in w)b[k]=Math.round(pts*w[k]/s);
 if(o.add){for(const k in o.add)b[k]+=o.add[k]}
 const c={name:o.n||'X',race:o.race||'man',lvl:lv,base:b,eq:{},tac:o.tac||{p:'nor',s:'nor'},born:Date.now(),form:100};
 const ref={...c,base:Object.fromEntries(ALLK.map(k=>[k,0]))};const pb=Object.fromEntries(ALLK.map(k=>[k,0]));for(const k in w)pb[k]=Math.round(pts*w[k]/s);ref.base=pb;const k0=calc(ref);
 const W=Object.values(ITEMS).filter(x=>x.cat==='weapon');const two=style==='two'||style==='sta';
 const best=(arr,f)=>arr.filter(f).sort((a,b)=>b.tier-a.tier||b.price-a.price)[0];
 const mw=best(W,x=>x.type===wt&&x.two===two&&x.req.lv<=lv&&x.req.str<=k0.e.str)||best(W,x=>x.type===wt&&x.two===two);c.eq.main={id:mw.id,ench:[]};
 if(style==='sh'){const s2=best(Object.values(ITEMS).filter(x=>x.cat==='shield'),x=>x.req.lv<=lv&&x.req.str<=k0.e.str);if(s2)c.eq.off={id:s2.id,ench:[]}}
 if(style==='dual'){const ow=best(W,x=>x.type===wt&&!x.two&&x.req.lv<=lv&&x.req.str*2<=k0.e.str);if(ow)c.eq.off={id:ow.id,ench:[]}}
 const at=clamp(Math.floor(lv/5),0,7);if(!o.noArmor)SLOTS.forEach(([sl])=>{c.eq[sl]={id:`a_${sl}_${at}`,ench:[]}});return c}
globalThis.duel=function(a,b,n=600){let w=0,R=0;for(let i=0;i<n;i++){const A=mkF(a,0,{maxR:calc(a).rounds}),B=mkF(b,1,{maxR:calc(b).rounds});const r=battle([A],[B]);if(r.winA)w++;R+=r.rounds}return [w/n,R/n]}
const SCM=lv=>.8+lv*.08;
// skolan: spelare grad efter nivå
SCHOOL.forEach((sc,i)=>{const lv=i+1;const pl=Math.min(3,1+Math.floor(i/3.5));let w=0;const n=300;for(let j=0;j<n;j++){const p=mkBuild(pl,{style:'sh',noArmor:1});const b={n:sc[0],look:'man',id:'sc'+lv};const f=beastFighter(b,sc[1],1,SCM(lv));const P=mkF(p,0);if(battle([P],[f]).winA)w++}console.log('skola',lv,sc[0],'g'+sc[1],'spelare g'+pl,(w/n).toFixed(2))});
// bestar
const out=[];BEASTS.forEach(b=>{let w=0;const n=150;for(let j=0;j<n;j++){const p=mkBuild(b.lv,{style:j%2?'sh':'two'});if(battle([mkF(p,0)],[beastFighter(b,b.lv,1)]).winA)w++}out.push(`${b.n} g${b.lv}: ${(w/n).toFixed(2)}`)});console.log(out.join(' | '))
