/* ===================== HARENA – porträtt i lager ===================== */
let PID=0;
// o = {g:'Man'|'Kvinna', v:0..2, helm:-1..7, body:-1..7, axl:-1..7, wpn:typ|null, two:bool, sh:-1..9}
function portrait(rid,o={}){
 const id=++PID,u=s=>`${s}${id}`,fem=o.g==='Kvinna',v=o.v||0;
 const tone={man:'#d8cfc6',alv:'#e8e4dc',dva:'#cbbfb3',gob:'#b6bca4',ork:'#9ca48e',tro:'#8e968a',odl:'#a8b0a0',odo:'#c6cac2'}[rid]||'#ccc';
 const hairC=['#2a2622','#6a5a48','#b4a486'][v],ink='#1c1c1c',S1=`stroke="${ink}" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"`;
 const big=rid==='tro'||rid==='ork',small=rid==='gob';
 const hw=(big?44:small?33:fem?34:37),hy=small?102:98,top=hy-48,chin=hy+(big?66:fem?58:62);
 const L=100-hw,Rr=100+hw,jw=fem?14:big?24:18;const H=`M${L} ${hy}C${L} ${top-4} ${Rr} ${top-4} ${Rr} ${hy}C${Rr} ${hy+34} ${100+jw} ${chin} 100 ${chin}C${100-jw} ${chin} ${L} ${hy+34} ${L} ${hy}Z`;
 const defs=`<defs><filter id="${u('pc')}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${3+v}" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="2.2" result="d"/><feTurbulence type="fractalNoise" baseFrequency="1.6" seed="2" result="g"/><feColorMatrix in="g" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 -.45 1.05" result="gm"/><feComposite in="d" in2="gm" operator="in"/></filter>
 <pattern id="${u('hx')}" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 0v3.2" stroke="#2a2a2a" stroke-width=".7" opacity=".55"/></pattern>
 <pattern id="${u('ch')}" width="6" height="5" patternUnits="userSpaceOnUse"><circle cx="3" cy="2.5" r="2.2" fill="none" stroke="#2a2a2a" stroke-width=".8"/></pattern>
 <pattern id="${u('sc')}" width="10" height="8" patternUnits="userSpaceOnUse"><path d="M0 0q5 9 10 0" fill="none" stroke="#2a2a2a" stroke-width="1"/><path d="M-5 4q5 9 10 0M5 4q5 9 10 0" fill="none" stroke="#2a2a2a" stroke-width="1"/></pattern>
 <radialGradient id="${u('vg')}" cx=".5" cy=".55" r=".55"><stop offset="0" stop-color="#bdbab4"/><stop offset=".55" stop-color="#dcdad5"/><stop offset="1" stop-color="#fff"/></radialGradient>
 <linearGradient id="${u('met')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eee"/><stop offset=".45" stop-color="#9a9a9a"/><stop offset="1" stop-color="#3a3a3a"/></linearGradient>
 <linearGradient id="${u('drk')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a7a7a"/><stop offset="1" stop-color="#151515"/></linearGradient>
 <linearGradient id="${u('lea')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9a8a78"/><stop offset="1" stop-color="#3a3028"/></linearGradient>
 <radialGradient id="${u('sk')}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".55" stop-color="${tone}" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient></defs>`;
 const f=x=>`url(#${u(x)})`;
 // vapen bakom
 const W={sva:`<path d="M150 236L194 30l8 2-36 206z" fill="${f('met')}" ${S1}/><path d="M166 196l28 8" stroke="#3a3a3a" stroke-width="7"/>`,
  yxa:`<path d="M156 236l26-190" stroke="#4a3a2a" stroke-width="7"/><path d="M178 66q30-14 22-44q-20 4-28 24z" fill="${f('met')}" ${S1}/>`,
  ham:`<path d="M156 236l26-180" stroke="#4a3a2a" stroke-width="7"/><rect x="164" y="34" width="34" height="22" rx="3" transform="rotate(8 181 45)" fill="${f('met')}" ${S1}/>`,
  sta:`<path d="M150 240l40-236" stroke="#5a4632" stroke-width="7"/><circle cx="190" cy="8" r="6" fill="#ddd" ${S1}/>`,
  sti:`<path d="M152 240l40-226" stroke="#5a4632" stroke-width="5"/><path d="M186 22l10-22 4 24z" fill="${f('met')}" ${S1}/>`,
  kat:`<path d="M158 236l14-90" stroke="#4a3a2a" stroke-width="6"/><path d="M172 146q10-30 6-56" fill="none" stroke="#555" stroke-width="3" stroke-dasharray="3 2"/><circle cx="178" cy="82" r="12" fill="${f('met')}" ${S1}/><path d="M178 66v-6M190 82h6M166 82h-6M178 98v6" stroke="${ink}" stroke-width="2"/>`}[o.wpn]||'';
 // kropp och rustning
 const b=o.body==null?-1:o.body,bodyFill=b<0?'#cfc8bc':b===0?'#d8d2c6':b===1?f('lea'):b===2?'#9a9a9a':b===3?'#8a8a86':b===4?f('met'):b===5?f('drk'):b===6?'#6a5a4a':'#4a4a4e';
 const shoulders=`M12 240q6-60 52-74h72q46 14 52 74z`;
 let body=`<path d="${shoulders}" fill="${bodyFill}" ${S1}/>`;
 if(b===2)body+=`<path d="${shoulders}" fill="${f('ch')}"/>`;if(b===3||b===7)body+=`<path d="${shoulders}" fill="${f('sc')}" opacity=".8"/>`;
 if(b===1)body+=`<path d="M62 168l60 72M138 168l-60 72" stroke="#2a2018" stroke-width="5"/>`;
 if(b>=4&&b!==6)body+=`<path d="M70 176q30 18 60 0M74 200q26 14 52 0M78 222q22 10 44 0" fill="none" stroke="#2a2a2a" stroke-width="1.5"/>`;
 if(b===0||b<0)body+=`<path d="M72 168q28 30 56 0" fill="none" stroke="${ink}"/>`;
 body+=`<path d="${shoulders}" fill="${f('hx')}" opacity=".5"/>`;
 const ax=o.axl==null?-1:o.axl;if(ax>=2||b>=4){const pf=ax>=5||b>=5?f('drk'):f('met');body+=`<path d="M8 196q6-40 50-38q12 14 8 34q-30-6-58 4z" fill="${pf}" ${S1}/><path d="M192 196q-6-40-50-38q-12 14-8 34q30-6 58 4z" fill="${pf}" ${S1}/>`;if(b===7||ax===7)body+=`<path d="M30 164l-6-18 14 12M170 164l6-18-14 12" fill="#ddd" ${S1}/>`}
 else if(ax>=0)body+=`<ellipse cx="40" cy="186" rx="28" ry="16" fill="${f('lea')}" ${S1}/><ellipse cx="160" cy="186" rx="28" ry="16" fill="${f('lea')}" ${S1}/>`;
 const neck=`<path d="M86 ${chin-12}v24q14 8 28 0v-24" fill="${tone}" ${S1}/>`;
 // hår bak (långt)
 const longHair=(fem||rid==='alv'&&v!==2||v===2&&rid!=='odl'&&rid!=='odo')&&rid!=='odl';
 const hairBack=longHair?`<path d="M${100-hw-6} ${hy}q-6-${hy-top+10} ${hw+6}-${hy-top+12}q${hw+12} 2 ${hw+6} ${hy-top+12}q8 50-6 ${fem?100:80}l-10-40q-4-40-${hw-10}-48q-${hw-10} 8-${hw-10} 48l-10 40q-14-${fem?50:30}-6-${fem?100:80}z" fill="${hairC}" ${S1}/>`:'';
 // huvud
 const head=`<path d="${H}" fill="${tone}" ${S1}/><path d="${H}" fill="${f('sk')}"/><path d="M100 ${top+4}q${hw} 4 ${hw} ${hy-top}q0 32-10 50q-10 ${chin-hy-46}-${hw-10} ${chin-hy-46}z" fill="${f('hx')}" opacity=".6"/>`;
 const ey=hy+2,ex=small?12:fem?13:14;
 let eyes;if(rid==='odo')eyes=`<ellipse cx="${100-ex}" cy="${ey}" rx="8" ry="5" fill="#2a2a2a"/><ellipse cx="${100+ex}" cy="${ey}" rx="8" ry="5" fill="#2a2a2a"/><circle cx="${100-ex}" cy="${ey}" r="1.6" fill="#ddd"/><circle cx="${100+ex}" cy="${ey}" r="1.6" fill="#ddd"/>`;
 else if(rid==='odl')eyes=`<path d="M${92-ex} ${ey}q8-7 16 0q-8 6-16 0zM${92+ex} ${ey}q8-7 16 0q-8 6-16 0z" fill="#e8e4c8" ${S1}/><path d="M${100-ex} ${ey-5}v10M${100+ex} ${ey-5}v10" stroke="#111" stroke-width="2.2"/>`;
 else eyes=`<path d="M${92-ex} ${ey}q8-6 16 0q-8 5-16 0zM${92+ex} ${ey}q8-6 16 0q-8 5-16 0z" fill="#f4f2ee" ${S1}/><circle cx="${100-ex}" cy="${ey}" r="2.6" fill="#111"/><circle cx="${100+ex}" cy="${ey}" r="2.6" fill="#111"/>${fem?`<path d="M${91-ex} ${ey-2}l-3-3M${109+ex} ${ey-2}l3-3" stroke="${ink}"/>`:''}<path d="M${90-ex} ${ey-9}q10-${big?2:6} 20-1M${90+ex} ${ey-10}q10-${big?-2:5} 20 1" fill="none" stroke="${ink}" stroke-width="${big?3.4:fem?1.4:2.4}"/>`;
 const nose=rid==='gob'?`<path d="M100 ${ey+4}l10 18-12 2" fill="${tone}" ${S1}/>`:rid==='odl'?`<path d="M96 ${ey+20}h2M102 ${ey+20}h2" stroke="${ink}" stroke-width="2"/>`:`<path d="M100 ${ey+4}v${big?18:16}q-4 4-8 3M96 ${ey+24}q4 2 8 0" fill="none" stroke="${ink}" stroke-width="1.2"/>`;
 const my=ey+(big?34:fem?30:32);
 const mouth=fem?`<path d="M91 ${my}q9 -3 18 0q-9 6-18 0z" fill="#8a7a76" stroke="${ink}" stroke-width="1"/>`:`<path d="M90 ${my}q10 ${big?-3:2} 20 0" fill="none" stroke="${ink}" stroke-width="1.5"/>`;
 let feat='',ears='';
 if(rid==='alv')ears+=`<path d="M${100-hw+2} ${hy}l-22-26 24 12zM${100+hw-2} ${hy}l22-26-24 12z" fill="${tone}" ${S1}/>`;
 if(rid==='gob')ears+=`<path d="M${100-hw+2} ${hy+2}l-34-30 32 14zM${100+hw-2} ${hy+2}l34-30-32 14z" fill="${tone}" ${S1}/>`;
 if(rid==='ork'||rid==='tro')feat+=`<path d="M86 ${my+8}l-4-16 8 6zM114 ${my+8}l4-16-8 6z" fill="#f2eee2" ${S1}/>`;
 if(rid==='tro')feat+=`<circle cx="84" cy="${my-10}" r="3" fill="#6a6a60"/><circle cx="124" cy="${hy-24}" r="2.5" fill="#6a6a60"/><path d="M70 ${top+14}q-8-18 4-26q2 12 8 20zM130 ${top+14}q8-18-4-26q-2 12-8 20z" fill="#d8d0c0" ${S1}/>`;
 if(rid==='odl')feat+=`<path d="M80 ${top+22}h40M76 ${top+34}h48M82 ${my+8}h36" stroke="#4a5a3a" stroke-dasharray="2 3"/><path d="M100 ${top+8}q-5 -14 0 -24q5 10 0 24" fill="#6a7a5a" ${S1}/>`;
 if(rid==='odo')feat+=`<path d="M78 ${my-14}l10 8M118 ${hy-18}l-6 10M114 ${my-2}h12" stroke="#3a3a3a" stroke-width="1.4"/>`;
 if(v===1&&rid!=='odl')feat+=`<path d="M${108+ex-4} ${ey-14}l6 22" stroke="#7a2a2a" stroke-width="1.6"/>`;
 // skägg
 const bd=rid==='dva'?40:16,beard=!fem&&(rid==='dva'||rid==='man'&&v!==0||rid==='ork'&&v===2||rid==='odo'&&v===1)?`<path d="M${L+3} ${hy+12}C${L+4} ${chin} ${100-jw} ${chin+bd} 100 ${chin+bd}C${100+jw} ${chin+bd} ${Rr-4} ${chin} ${Rr-3} ${hy+12}C${Rr-10} ${hy+30} ${112} ${my+12} 100 ${my+12}C${88} ${my+12} ${L+10} ${hy+30} ${L+3} ${hy+12}Z" fill="${hairC}" ${S1}/><path d="M86 ${my-3}q14-8 28 0q-14 3-28 0z" fill="${hairC}" ${S1}/>${rid==='dva'?`<path d="M92 ${chin+bd-6}v22M108 ${chin+bd-6}v22" stroke="${hairC}" stroke-width="6"/><path d="M88 ${chin+bd+6}h8M104 ${chin+bd+6}h8" stroke="#bbb" stroke-width="3"/>`:''}`:'';
 // hår fram
 const hairFront=rid==='odl'||rid==='odo'&&v===0?'':v===0?`<path d="M${100-hw} ${hy-6}q0-${hy-top+6} ${hw}-${hy-top+8}q${hw} 2 ${hw} ${hy-top+8}q-12-16-${hw}-18q-${hw-8} 2-${hw} 18z" fill="${hairC}" ${S1}/>`:v===1?`<path d="M${100-hw+2} ${hy-10}q4-${hy-top} ${hw-2}-${hy-top+4}q${hw} 4 ${hw-2} ${hy-top+4}q-10-6-20-4q-6 8-${hw-14} 2q-${hw-12} 8-${hw-2} 18z" fill="${hairC}" ${S1}/>`:`<path d="M${100-hw} ${hy-4}q2-${hy-top+8} ${hw}-${hy-top+10}q${hw} 2 ${hw} ${hy-top+10}q-${hw} -24-${2*hw} 0z" fill="${hairC}" ${S1}/>${rid==='ork'?`<path d="M96 ${top-2}q4-24 8 0" fill="${hairC}" ${S1}/>`:''}`;
 // hjälm
 const h=o.helm==null?-1:o.helm,HT=`M${100-hw-4} ${hy+4}q-2-${hy-top+14} ${hw+4}-${hy-top+16}q${hw+6} 2 ${hw+4} ${hy-top+16}`;let helm='',hideFace=false,hideHair=h>=0;
 if(h===0)helm=`<path d="${HT}l-8-6q-${hw-6}-22-${2*hw-8}0z" fill="#d6d0c4" ${S1}/><path d="${HT}" fill="none" stroke="${ink}"/>`;
 else if(h===1)helm=`<path d="${HT}l-8-6q-${hw-6}-22-${2*hw-8}0z" fill="${f('lea')}" ${S1}/><path d="M${100-hw} ${hy-12}h${2*hw}" stroke="#2a2018" stroke-width="4"/>`;
 else if(h===2)helm=`<path d="M${100-hw-8} ${chin}q-6-${chin-top+16} ${hw+8}-${chin-top+18}q${hw+14} 2 ${hw+8} ${chin-top+18}l-12 4q0-${chin-hy+14}-8-${chin-hy+20}q-${hw-14}-14-${2*hw-16} 0q-8 6-8 ${chin-hy+20}z" fill="#9a9a9a" ${S1}/><path d="M${100-hw-8} ${chin}q-6-${chin-top+16} ${hw+8}-${chin-top+18}q${hw+14} 2 ${hw+8} ${chin-top+18}l-12 4q0-${chin-hy+14}-8-${chin-hy+20}q-${hw-14}-14-${2*hw-16} 0q-8 6-8 ${chin-hy+20}z" fill="${f('ch')}"/>`;
 else if(h===3||h===4)helm=`<path d="${HT}l-6 4q-${hw-4}-24-${2*hw-6}0z" fill="${f('met')}" ${S1}/><path d="M96 ${top-12}h8v${hy-top+18}h-8z" fill="${f('met')}" ${S1}/>${h===4?`<path d="M${100-hw-4} ${hy+4}l2 30q8 2 12-6l-2-26zM${100+hw+4} ${hy+4}l-2 30q-8 2-12-6l2-26z" fill="${f('met')}" ${S1}/><path d="M${100-hw+4} ${top-2}q${hw-4}-44 ${2*hw-8} 0q-8-6-14-4q-${hw-20}-26-${2*hw-36} 0q-6-2-14 4z" fill="${f('drk')}" ${S1}/>`:''}`;
 else if(h===5){hideFace=true;helm=`<path d="M${100-hw-6} ${chin+4}q-6-${chin-top+18} ${hw+6}-${chin-top+20}q${hw+12} 2 ${hw+6} ${chin-top+20}q0 ${chin-hy}-8 ${chin-hy+4}h-${2*hw-4}q-8-4-8-${chin-hy+4}z" fill="${f('drk')}" ${S1}/><path d="M${100-hw+4} ${ey}h${2*hw-8}M${100-hw+8} ${ey+6}h${2*hw-16}" stroke="#000" stroke-width="3"/><path d="M100 ${ey+12}v${chin-ey-10}" stroke="#555" stroke-width="2"/><path d="M90 ${my}h4M106 ${my}h4M90 ${my+6}h4M106 ${my+6}h4" stroke="#000" stroke-width="2"/>`}
 else if(h>=6)helm=`<path d="${HT}l-6 4q-${hw-4}-24-${2*hw-6}0z" fill="${h===7?'#4a4a4e':'#6a5a4a'}" ${S1}/>${h===7?`<path d="${HT}l-6 4q-${hw-4}-24-${2*hw-6}0z" fill="${f('sc')}"/>`:''}<path d="M${100-hw} ${hy-14}q-30-10-36-${h===7?50:30}q14 18 40 22zM${100+hw} ${hy-14}q30-10 36-${h===7?50:30}q-14 18-40 22z" fill="#e6dccc" ${S1}/><path d="M96 ${top-12}h8v${hy-top+18}h-8z" fill="${f('drk')}" ${S1}/>`;
 // sköld fram
 const s=o.sh==null?-1:o.sh;let shield='';
 if(s>=0){const sf=s<2?f('lea'):s<5?f('met'):f('drk');shield=s===3||s===4?`<path d="M-6 150h70v66q0 26-35 26t-35-26z" fill="${sf}" ${S1}/><path d="M29 150v92M-6 190h70" stroke="#2a2a2a" stroke-width="2"/><circle cx="29" cy="190" r="7" fill="${f('met')}" ${S1}/>`:`<circle cx="30" cy="200" r="${s<1?36:44}" fill="${sf}" ${S1}/><circle cx="30" cy="200" r="${s<1?28:36}" fill="none" stroke="#2a2a2a" stroke-width="1.5"/><circle cx="30" cy="200" r="8" fill="${f('met')}" ${S1}/>`}
 else if(o.off)shield=`<path d="M6 236L-4 110l8-2 14 128z" fill="${f('met')}" ${S1}/>`;
 const face=hideFace?'':eyes+nose+mouth;
 return `<svg viewBox="0 0 200 240" role="img" aria-label="Porträtt, ${race(rid).n}">${defs}<rect width="200" height="240" fill="#fff"/><ellipse cx="100" cy="128" rx="98" ry="118" fill="${f('vg')}"/><g filter="${f('pc')}">${W}${hideHair?'':hairBack}${body}${neck}${h===2||h===5?'':ears}${head}${face}${feat}${beard}${hideHair?'':hairFront}${helm}${shield}</g><text x="194" y="234" text-anchor="end" font-family="Georgia,serif" font-size="7" letter-spacing="1" fill="#8a8a8a">© HARENA</text></svg>`}
function lookOf(c){const g=k=>{const i=typeof c.eq?.[k]==='object'?c.eq[k]:(c.inv||[]).find(x=>x.u===c.eq?.[k]);return i?ITEMS[i.id]:null};const m=g('main'),of=g('off');
 return{g:c.gender,v:c.look||0,pv:c.pv||1,helm:g('huv')?.tier??-1,body:g('bro')?.tier??-1,axl:g('axl')?.tier??-1,wpn:m&&m.type!=='none'?m.type:null,two:m?.two,sh:of&&of.cat==='shield'?of.tier:-1,off:of&&of.cat==='weapon'}}
function petArt(kind){const P={korp:`<path d="M20 60q0-30 30-32q24 2 24 30q-2 26-26 28q-28-2-28-26z" fill="#2a2a34"/><circle cx="40" cy="38" r="14" fill="#2a2a34"/><path d="M28 40l-18 4 18 4z" fill="#c8a040"/><circle cx="36" cy="36" r="3" fill="#fff"/>`,
 varg:`<path d="M14 70q4-30 30-34l10-16 6 16q20 4 24 30z" fill="#7a7a7a"/><path d="M44 36l-6-14 12 8z" fill="#5a5a5a"/><circle cx="54" cy="44" r="2.5" fill="#111"/><path d="M76 56l10 4-10 4z" fill="#3a3a3a"/>`,
 bjorn:`<ellipse cx="48" cy="58" rx="36" ry="26" fill="#5a4a3e"/><circle cx="48" cy="32" r="18" fill="#5a4a3e"/><circle cx="34" cy="18" r="6" fill="#5a4a3e"/><circle cx="62" cy="18" r="6" fill="#5a4a3e"/><circle cx="42" cy="30" r="2.5" fill="#111"/><circle cx="54" cy="30" r="2.5" fill="#111"/><ellipse cx="48" cy="40" rx="6" ry="4" fill="#2a2018"/>`,
 sala:`<path d="M8 60q20-20 44-14t40 6q-10 14-40 12q-24-2-44-4z" fill="#8a3a1a"/><circle cx="80" cy="54" r="8" fill="#8a3a1a"/><circle cx="82" cy="52" r="2" fill="#ffcf5a"/><path d="M30 50q4-10 8 0M48 48q4-10 8 0" stroke="#ff9a3a" stroke-width="3" fill="none"/>`,
 gryf:`<path d="M16 66q10-24 34-26l24-20q-4 22-14 30q14 6 14 18z" fill="#8a7a5a"/><circle cx="60" cy="36" r="12" fill="#c8c0b0"/><path d="M70 36l12 4-12 4z" fill="#c8a040"/><circle cx="62" cy="34" r="2.5" fill="#111"/>`,
 drake:`<path d="M10 66q20-30 50-26l20-14 2 18q8 10 4 24z" fill="#3a4a3a"/><path d="M30 44l10-30 10 26zM50 40l16-24 2 24z" fill="#5a6a5a"/><circle cx="74" cy="44" r="2.5" fill="#ffcf5a"/><path d="M82 50q10-4 14 4" stroke="#ff7a2f" stroke-width="3" fill="none"/>`};
 return `<svg viewBox="0 0 96 80" aria-hidden="true">${P[kind]||P.korp}</svg>`}
