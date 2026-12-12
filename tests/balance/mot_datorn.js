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
for(const lv of [4,10,20,30]){let w=0,n=600,R=0;for(let i=0;i<n;i++){const a=mkBuild(lv),b=genGlad(lv);const A=mkF(a,0,{maxR:calc(a).rounds}),B=mkF(b,1,{maxR:calc(b).rounds});const r=battle([A],[B]);if(r.winA)w++;R+=r.rounds}console.log(lv,'vs NPC same lvl',(w/n).toFixed(2),'rounds',(R/n).toFixed(1))}
