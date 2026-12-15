/* Figurer till 2,5D-arenan i stridsrapporten. Ritas som SVG, vända åt höger (spegla för motståndarsidan).
   Bara utseende: läser namn, ras och vapen-id från stridens startdata. */
(function(){
const RC={man:['#d9b38a',1],alv:['#ecd6bc',1.04],dva:['#c9976c',.82],gob:['#8aa152',.76],ork:['#6f8f48',1.1],tro:['#8c9480',1.24]};
const W=(t,x,y)=>{// vapen från handen (x,y), riktat uppåt-framåt
 const g=s=>`<g transform="translate(${x} ${y}) rotate(-35)">${s}</g>`,shaft='#6b4a2a',steel='#d8d8d0',edge='#9a9a92';
 if(t==='yxa')return g(`<rect x="-2.5" y="-58" width="5" height="66" rx="2" fill="${shaft}"/><path d="M2 -58 Q26 -62 24 -38 Q12 -42 2 -40Z" fill="${steel}" stroke="${edge}"/>`);
 if(t==='ham')return g(`<rect x="-2.5" y="-56" width="5" height="64" rx="2" fill="${shaft}"/><rect x="-13" y="-66" width="26" height="15" rx="3" fill="#8a8a84" stroke="#55554f"/>`);
 if(t==='sta')return g(`<rect x="-2.5" y="-74" width="5" height="96" rx="2.5" fill="${shaft}"/><circle cx="0" cy="-76" r="5" fill="#b08a4a"/>`);
 if(t==='sti')return g(`<rect x="-2" y="-80" width="4" height="100" rx="2" fill="${shaft}"/><path d="M-6 -78 L0 -98 L6 -78Z" fill="${steel}" stroke="${edge}"/>`);
 if(t==='kat')return g(`<rect x="-2.5" y="-24" width="5" height="30" rx="2" fill="${shaft}"/><path d="M0 -24 q8 -8 2 -16 q-8 -8 2 -16" stroke="#8a8a84" stroke-width="3" fill="none"/><circle cx="2" cy="-60" r="8" fill="#77776f"/><path d="M-8 -60h-4M12 -60h4M2 -70v-4M2 -50v4" stroke="#55554f" stroke-width="3"/>`);
 if(t==='none')return '';
 return g(`<rect x="-2" y="-4" width="4" height="12" fill="${shaft}"/><rect x="-8" y="-6" width="16" height="4" rx="1" fill="#b08a4a"/><path d="M-3 -6 L-3 -62 L0 -70 L3 -62 L3 -6Z" fill="${steel}" stroke="${edge}"/>`)};
function human(race,main,off,team,tint){const [skin,h]=RC[race]||RC.man,big=race==='ork'||race==='tro',st=race==='dva',lw=big?13:st?12:10;
 const wt=w=>{const m=/^w_([a-z]+)_/.exec(w||'');return m?m[1]:(w==='w_fist'||w==='w_knuck'||!w)?'none':'sva'};
 const shield=/^(s_|L_s)/.test(off||''),offw=/^w_/.test(off||'')?wt(off):null,cl=tint||'#8a6a3a';
 return `<g transform="translate(70 176) scale(${h}) translate(-70 -176)">
 <path d="M44 64 Q36 120 30 150 L58 150 L64 70Z" fill="${team}" opacity=".95"/>
 <path d="M56 118 L50 174 L62 174 L66 122Z" fill="#3a2c20"/><path d="M76 122 L82 174 L94 174 L86 118Z" fill="#3a2c20"/>
 <rect x="47" y="170" width="17" height="6" rx="2" fill="#2a1e14"/><rect x="80" y="170" width="17" height="6" rx="2" fill="#2a1e14"/>
 ${offw?`<path d="M50 72 L40 104" stroke="${skin}" stroke-width="${lw}" stroke-linecap="round"/>${W(offw,40,106)}`:''}
 <path d="M50 64 Q70 54 92 64 L90 124 Q70 132 52 124Z" fill="${cl}" stroke="#2a1e14" stroke-width="2"/>
 <path d="M52 100 L90 100" stroke="#4a3420" stroke-width="5"/><circle cx="71" cy="100" r="3.5" fill="#d9a441"/>
 ${shield?`<g><ellipse cx="46" cy="96" rx="17" ry="24" fill="#8a6a2a" stroke="#2a1e14" stroke-width="3"/><ellipse cx="46" cy="96" rx="11" ry="17" fill="none" stroke="#c9a14a" stroke-width="2"/><circle cx="46" cy="96" r="5" fill="#e2c26a"/></g>`:offw?'':`<path d="M52 70 L46 106" stroke="${skin}" stroke-width="${lw}" stroke-linecap="round"/>`}
 <path d="M88 70 Q100 86 104 100" stroke="${skin}" stroke-width="${lw}" stroke-linecap="round" fill="none"/>
 ${W(wt(main),104,102)}
 <circle cx="104" cy="102" r="${lw/2+1}" fill="${skin}"/>
 ${race==='alv'||race==='gob'?`<path d="M58 40 L46 30 L60 46Z M84 40 L96 30 L82 46Z" fill="${skin}"/>`:''}
 <circle cx="71" cy="42" r="${big?19:17}" fill="${skin}" stroke="#2a1e14" stroke-width="2"/>
 <circle cx="78" cy="40" r="2.2" fill="#1a1208"/>
 ${race==='ork'?'<path d="M74 52 l2 -7 l2 7Z M82 51 l2 -7 l2 7Z" fill="#f4eedc"/>':''}
 ${race==='dva'?`<path d="M56 46 Q71 78 88 46 Q80 56 71 56 Q62 56 56 46Z" fill="#7a4a22"/>`:''}
 ${race==='man'||race==='dva'?'<path d="M53 40 Q71 12 89 40 L89 33 Q71 6 53 33Z" fill="#b8b8b0" stroke="#55554f" stroke-width="1.5"/><path d="M71 8 q12 -6 8 10" stroke="'+team+'" stroke-width="5" fill="none"/>':''}
 ${race==='alv'?'<path d="M54 36 Q71 10 88 36 Q80 26 71 26 Q60 26 54 36Z" fill="#e8d07a"/>':''}
 ${race==='tro'?'<path d="M58 30 l-4 -10 l8 6Z M84 30 l4 -10 l-8 6Z" fill="#6a6f5c"/>':''}
 </g>`}
function beast(kind,name){const n=String(name).toLowerCase();
 if(/råtta|rat/.test(n))return quad('#8a857a',.55,{tail:'#c9a08a'});
 if(/gås|gas/.test(n))return bird('#f2efe6','#e0a030');
 if(/varg|hund/.test(n))return quad('#7a7a74',.85,{});
 if(kind==='cat')return quad('#d08a32',.9,{stripes:1});
 if(kind==='boar')return quad('#5e4434',/elefant|noshörning/.test(n)?1.3:.92,{tusk:1});
 if(kind==='bear')return quad(/silver/.test(n)?'#b8bcc0':'#5a3a24',1.15,{});
 if(kind==='horn')return quad('#ece6da',.95,{horn:1});
 if(kind==='bird')return bird('#7a5a8a','#c9a14a');
 if(kind==='drake')return quad(/röd|eld/.test(n)?'#a83a22':'#4a7a3a',1.25,{wings:1,horn:1});
 if(kind==='spirit')return `<g opacity=".85"><path d="M70 30 Q104 40 96 100 Q92 140 70 170 Q76 130 58 110 Q36 90 52 50Z" fill="#9fd3ff"/><circle cx="76" cy="62" r="5" fill="#fff"/></g>`;
 if(kind==='bug')return `<g transform="translate(0 40)">${[0,1,2].map(i=>`<path d="M${50+i*14} 100 l-14 34 M${56+i*14} 100 l14 34" stroke="#2a2420" stroke-width="5"/>`).join('')}<ellipse cx="70" cy="92" rx="42" ry="24" fill="#3a3a52" stroke="#1a1a24" stroke-width="3"/><circle cx="112" cy="88" r="12" fill="#2a2a3a"/><circle cx="116" cy="84" r="3" fill="#ff5a3a"/></g>`;
 if(kind==='troll')return human('tro','w_ham_1_0',null,'#4a5a3a','#5a5a48');
 if(kind==='gob')return human('gob','w_yxa_0_0',null,'#6a2a1a','#5a4a2a');
 return human('man',/präst|fanatiker/.test(n)?'w_sta_1_0':'w_sva_0_0',/desertör/.test(n)?'s_0':null,'#4a3a2a','#6a5a48')}
function quad(c,s,o){return `<g transform="translate(70 176) scale(${s}) translate(-70 -176)">
 ${o.wings?`<path d="M60 96 Q40 30 96 40 Q80 70 84 98Z" fill="${c}" opacity=".75" stroke="#1a1208"/>`:''}
 <path d="M24 108 Q8 100 10 80" stroke="${o.tail||c}" stroke-width="6" fill="none" stroke-linecap="round"/>
 ${[34,48,88,102].map(x=>`<rect x="${x}" y="122" width="10" height="52" rx="4" fill="${c}" stroke="#1a1208" stroke-width="1.5"/>`).join('')}
 <ellipse cx="68" cy="116" rx="48" ry="26" fill="${c}" stroke="#1a1208" stroke-width="2"/>
 ${o.stripes?[50,64,78].map(x=>`<path d="M${x} 92 q4 14 0 30" stroke="#2a1a0a" stroke-width="4" fill="none"/>`).join(''):''}
 <ellipse cx="116" cy="98" rx="20" ry="17" fill="${c}" stroke="#1a1208" stroke-width="2"/>
 <circle cx="122" cy="93" r="3" fill="#1a1208"/><path d="M104 84 l4 -12 l6 10Z" fill="${c}" stroke="#1a1208"/>
 ${o.tusk?'<path d="M130 106 q8 -2 6 -12" stroke="#f4eedc" stroke-width="4" fill="none"/>':''}
 ${o.horn?'<path d="M124 84 L140 62 L130 88Z" fill="#e8d07a" stroke="#8a6a20"/>':''}
 </g>`}
function bird(c,b){return `<g transform="translate(0 30)"><path d="M62 146 l-6 26 M78 146 l6 26" stroke="#e0a030" stroke-width="4"/><ellipse cx="70" cy="122" rx="34" ry="26" fill="${c}" stroke="#2a2016" stroke-width="2"/><path d="M48 116 Q70 96 90 120 Q70 128 48 116Z" fill="#d8d2c4" stroke="#2a2016"/><path d="M96 112 Q104 76 106 60" stroke="${c}" stroke-width="12" stroke-linecap="round" fill="none"/><circle cx="108" cy="56" r="11" fill="${c}" stroke="#2a2016" stroke-width="2"/><path d="M118 54 l14 4 l-14 4Z" fill="${b}"/><circle cx="111" cy="53" r="2" fill="#000"/></g>`}
window.lvFigure=function(f){const team=f.side?'#a8261a':'#2f6f3a';
 const body=f.race==='best'||!RC[f.race]?beast((typeof BEASTS!=='undefined'&&(BEASTS.find(x=>x.n===f.name)||{}).look)||'',f.name):human(f.race,f.main,f.off,team);
 return `<svg class="lvsvg" viewBox="0 0 150 180" aria-hidden="true"><g${f.side?' transform="translate(150 0) scale(-1 1)"':''}>${body}</g></svg>`};
})();
