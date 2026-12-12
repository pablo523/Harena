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
const L=[3,8,15,25,40];
console.log('A) fight length & 50/50 mirror');
for(const lv of L){const a=mkBuild(lv),b=mkBuild(lv);const [w,r]=duel(a,b,400);console.log(lv,w.toFixed(2),'rounds',r.toFixed(1),'kp',calc(a).kp,'maxR',calc(a).rounds)}
console.log('B) gear: naked armor vs armored');
for(const lv of L){const a=mkBuild(lv,{noArmor:true}),b=mkBuild(lv);console.log(lv,duel(a,b,400)[0].toFixed(2))}
console.log('C) weapon types (sh) vs sva baseline');
for(const lv of L){let s=lv+':';for(const wt of ['yxa','sva','ham','sti','kat']){s+=` ${wt} ${duel(mkBuild(lv,{wt}),mkBuild(lv),400)[0].toFixed(2)}`}console.log(s)}
console.log('D) styles vs sh-sva');
for(const lv of L){let s=lv+':';for(const [st,wt] of [['two','yxa'],['two','sva'],['dual','sva'],['dual','yxa'],['sta','sta']]){try{s+=` ${st}-${wt} ${duel(mkBuild(lv,{style:st,wt}),mkBuild(lv),400)[0].toFixed(2)}`}catch(e){s+=' err'}}console.log(s)}
console.log('E) extreme builds vs balanced');
const ex={tank:{hal:.5,str:.15,uth:.1,sva:.2,sko:.05},glass:{hal:.12,str:.45,uth:.1,sva:.28,sko:.05},dodge:{hal:.15,str:.2,uth:.1,und:.3,sva:.2,sko:.05},ini:{hal:.2,str:.2,uth:.1,ini:.25,sva:.2,sko:.05},luck:{hal:.2,str:.2,uth:.1,tur:.25,sva:.2,sko:.05},noUth:{hal:.33,str:.3,sva:.27,sko:.1},block:{hal:.22,str:.2,uth:.12,sva:.2,sko:.26}};
for(const lv of L){let s=lv+':';for(const n in ex)s+=` ${n} ${duel(mkBuild(lv,{w:ex[n]}),mkBuild(lv),400)[0].toFixed(2)}`;console.log(s)}
