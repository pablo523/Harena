/* Harena 3D: borgen i bakgrunden och arenan där striderna spelas upp.
   Bara utseende. Läser stridens händelser, ändrar inget i spelet. */
window.TRE=(function(){
let ready=false,started=false,R,C,mode='borg',root,lab,hud,onPick=()=>{},offset=0;
const api={
 load(cb){if(window.THREE)return cb();const s=document.createElement('script');s.src='vendor/three/three.min.js';s.onload=cb;s.onerror=()=>console.warn('three.js kunde inte laddas');document.head.appendChild(s)},
 start(pick){onPick=pick||onPick;if(api.failed)return;if(started){if(root)root.hidden=false;return}started=true;api.load(()=>{try{own(build)()}catch(e){console.warn('3D kunde inte startas, pergament används',e);api.failed=true;api.stop();document.documentElement.classList.remove('tre','tre-borg','tre-strid');if(lab)lab.hidden=true;if(hud)hud.hidden=true}})},
 stop(){if(root)root.hidden=true;if(lab)lab.hidden=true;if(hud)hud.hidden=true},
 mode(m){mode=m;if(lab)lab.hidden=m!=='borg';if(hud&&m!=='arena')hud.hidden=true},
 fight(F){api._F=F;api.mode('arena');if(ready)own(setupFight)(F)},
 anim(e){if(ready&&mode==='arena')own(doAnim)(e)},
 end(ev){if(ready)doEnd(ev)},
 speed:1
};
let setupFight=()=>{},doAnim=()=>{},doEnd=()=>{};
// Egen slumpgenerator: 3D-scenen får aldrig förbruka spelets Math.random.
let _seed=1234567;const _prng=()=>{_seed=(_seed*1664525+1013904223)>>>0;return _seed/4294967296};
const own=f=>function(){const MR=Math.random;Math.random=_prng;try{return f.apply(this,arguments)}finally{Math.random=MR}};
function build(){if(!window.THREE)return;
root=document.createElement('div');root.id='tre3d';root.setAttribute('aria-hidden','true');document.body.prepend(root);
lab=document.createElement('div');lab.id='tre3dlab';document.body.appendChild(lab);
hud=document.createElement('div');hud.id='tre3dhud';hud.hidden=true;document.body.appendChild(hud);
const W=()=>innerWidth,H=()=>innerHeight;
R=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});R.setPixelRatio(Math.min(devicePixelRatio,1.75));R.setSize(W(),H());
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.15;R.outputColorSpace=THREE.SRGBColorSpace;
root.appendChild(R.domElement);
C=new THREE.PerspectiveCamera(40,W()/H(),.5,1200);
addEventListener('resize',()=>{C.aspect=W()/H();C.updateProjectionMatrix();R.setSize(W(),H())});
const rnd=(a,b)=>a+Math.random()*(b-a);

/* ---------- texturer ritade på canvas ---------- */
function tex(w,h,draw,rep){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1])}return t}
const stone=(g,w,h,base,arches)=>{g.fillStyle=base;g.fillRect(0,0,w,h);
 for(let y=0;y<h;y+=16){const off=(y/16)%2?0:20;for(let x=-40;x<w;x+=40){const l=rnd(-18,14);g.fillStyle=`rgba(${l<0?0:255},${l<0?0:240},${l<0?0:220},${Math.abs(l)/100})`;g.fillRect(x+off+1,y+1,38,14)}g.fillStyle='rgba(20,14,8,.45)';g.fillRect(0,y,w,2)}
 for(let y=0;y<h;y+=16){const off=(y/16)%2?0:20;g.fillStyle='rgba(20,14,8,.35)';for(let x=off;x<w;x+=40)g.fillRect(x,y,2,16)}
 if(arches){for(let i=0;i<arches;i++){const cx=(i+.5)*w/arches,aw=w/arches*.5,top=h*.30,bot=h*.86;g.fillStyle='#120c08';g.beginPath();g.moveTo(cx-aw/2,bot);g.lineTo(cx-aw/2,top+aw/2);g.arc(cx,top+aw/2,aw/2,Math.PI,0);g.lineTo(cx+aw/2,bot);g.fill();
   g.strokeStyle='rgba(230,210,170,.35)';g.lineWidth=4;g.beginPath();g.arc(cx,top+aw/2,aw/2+3,Math.PI,0);g.stroke()}
  g.fillStyle='rgba(30,20,12,.5)';g.fillRect(0,h*.18,w,6);g.fillRect(0,h*.9,w,6)}};
const tStone=tex(1024,256,(g,w,h)=>stone(g,w,h,'#9a8f80',0),[8,2]);
const tWall=tex(2048,256,(g,w,h)=>stone(g,w,h,'#a39684',24),[2,1]);
const tSand=tex(1024,1024,(g,w,h)=>{g.fillStyle='#d6b47a';g.fillRect(0,0,w,h);for(let i=0;i<26000;i++){const l=rnd(0,1);g.fillStyle=l>.5?`rgba(255,240,200,${rnd(.05,.25)})`:`rgba(110,70,30,${rnd(.05,.22)})`;g.fillRect(rnd(0,w),rnd(0,h),rnd(1,3),rnd(1,3))}
 for(let i=0;i<40;i++){g.strokeStyle=`rgba(120,80,40,${rnd(.08,.2)})`;g.lineWidth=rnd(1,3);g.beginPath();const x=rnd(0,w),y=rnd(0,h);g.arc(x,y,rnd(20,120),rnd(0,6),rnd(0,6));g.stroke()}
 const bl=g.createRadialGradient(w*.58,h*.46,4,w*.58,h*.46,60);bl.addColorStop(0,'rgba(110,10,5,.75)');bl.addColorStop(1,'rgba(110,10,5,0)');g.fillStyle=bl;g.beginPath();g.ellipse(w*.58,h*.46,70,40,.5,0,7);g.fill()});
const tGrass=tex(512,512,(g,w,h)=>{g.fillStyle='#3e5a2a';g.fillRect(0,0,w,h);for(let i=0;i<9000;i++){g.fillStyle=`rgba(${rnd(30,110)|0},${rnd(70,130)|0},${rnd(20,50)|0},.35)`;g.fillRect(rnd(0,w),rnd(0,h),2,rnd(2,6))}},[40,40]);
const banner=(c1,c2,ch)=>tex(256,512,(g,w,h)=>{g.fillStyle=c1;g.fillRect(0,0,w,h);g.fillStyle=c2;g.fillRect(0,0,w,24);g.fillRect(0,h-24,w,24);
 g.fillStyle=c2;g.beginPath();g.moveTo(w*.2,h*.25);g.lineTo(w*.8,h*.25);g.lineTo(w*.8,h*.5);g.quadraticCurveTo(w*.8,h*.7,w*.5,h*.78);g.quadraticCurveTo(w*.2,h*.7,w*.2,h*.5);g.fill();
 g.fillStyle=c1;g.font='bold 120px serif';g.textAlign='center';g.textBaseline='middle';g.fillText(ch,w*.5,h*.5)});

const M=(c,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.6},o));
function fighter(o){const g=new THREE.Group(),body=new THREE.Group();g.add(body);
 const sk=M(o.skin),ar=M(o.armor,{metalness:.35,roughness:.35}),cl=M(o.cloth),le=M(0x3a2a1c,{roughness:.9});
 const legL=new THREE.Mesh(new THREE.CapsuleGeometry(.28*o.s,1.2*o.s,4,8),le),legR=legL.clone();legL.position.set(-.35*o.s,1*o.s,0);legR.position.set(.35*o.s,1*o.s,0);body.add(legL,legR);
 const torso=new THREE.Mesh(new THREE.CylinderGeometry(.62*o.s,.5*o.s,1.7*o.s,12),ar);torso.position.y=2.45*o.s;body.add(torso);
 const skirt=new THREE.Mesh(new THREE.CylinderGeometry(.55*o.s,.8*o.s,.8*o.s,12,1,true),cl);skirt.position.y=1.6*o.s;skirt.material.side=THREE.DoubleSide;body.add(skirt);
 const cape=new THREE.Mesh(new THREE.PlaneGeometry(1.3*o.s,2.4*o.s,4,6),M(o.cape,{side:THREE.DoubleSide}));cape.position.set(0,2.2*o.s,-.55*o.s);cape.rotation.x=.12;body.add(cape);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.42*o.s,16,12),sk);head.position.y=3.65*o.s;body.add(head);
 if(o.helm){const hm=new THREE.Mesh(new THREE.CylinderGeometry(.46*o.s,.48*o.s,.6*o.s,16,1,false,0,Math.PI*1.75),ar);hm.position.y=3.78*o.s;hm.rotation.y=Math.PI*1.1;body.add(hm);
  const pl=new THREE.Mesh(new THREE.ConeGeometry(.16*o.s,.9*o.s,8),M(0xb02a1a));pl.position.set(0,4.35*o.s,-.05);pl.rotation.x=-.5;body.add(pl)}
 if(o.tusks){for(const sx of[-.15,.15]){const t=new THREE.Mesh(new THREE.ConeGeometry(.05*o.s,.25*o.s,6),M(0xf2ead8));t.position.set(sx*o.s,3.5*o.s,.36*o.s);t.rotation.x=-2.6;body.add(t)}}
 const shL=new THREE.Group(),shR=new THREE.Group();shL.position.set(-.8*o.s,3.0*o.s,0);shR.position.set(.8*o.s,3.0*o.s,0);body.add(shL,shR);
 const armL=new THREE.Mesh(new THREE.CapsuleGeometry(.2*o.s,1*o.s,4,8),sk);armL.position.y=-.65*o.s;shL.add(armL);
 const armR=armL.clone();shR.add(armR);
 if(o.shield){const sh=new THREE.Mesh(new THREE.CylinderGeometry(.9*o.s,.9*o.s,.14*o.s,24),M(o.shield,{metalness:.3,roughness:.5}));sh.rotation.z=Math.PI/2;sh.rotation.y=Math.PI/2;sh.position.set(-.05,-1*o.s,.45*o.s);shL.add(sh);
  const boss=new THREE.Mesh(new THREE.SphereGeometry(.22*o.s,12,8),M(0xd8b050,{metalness:.35,roughness:.3}));boss.position.set(-.05,-1*o.s,.55*o.s);shL.add(boss)}
 const wpn=new THREE.Group();wpn.position.set(0,-1.25*o.s,.2);shR.add(wpn);
 const grip=new THREE.Mesh(new THREE.CylinderGeometry(.07*o.s,.07*o.s,o.axe?2.4*o.s:.5*o.s),M(0x4a3020));grip.rotation.x=Math.PI/2;grip.position.z=o.axe?.9*o.s:0;wpn.add(grip);
 if(o.axe){const bl=new THREE.Mesh(new THREE.CylinderGeometry(.7*o.s,.7*o.s,.08*o.s,16,1,false,0,Math.PI),M(0xb8b8b0,{metalness:.35,roughness:.25}));bl.rotation.x=Math.PI/2;bl.rotation.z=Math.PI/2;bl.position.set(0,.05,2*o.s);wpn.add(bl)}
 else{const gd=new THREE.Mesh(new THREE.BoxGeometry(.7*o.s,.1*o.s,.12*o.s),M(0xd8b050,{metalness:.35,roughness:.3}));gd.position.z=.3*o.s;wpn.add(gd);
  const bl=new THREE.Mesh(new THREE.BoxGeometry(.14*o.s,.04*o.s,2.1*o.s),M(0xe0e0d8,{metalness:.35,roughness:.15}));bl.position.z=1.4*o.s;wpn.add(bl)}
 g.traverse(m=>{if(m.isMesh)m.castShadow=true});
 const flash=[];g.traverse(m=>{if(m.isMesh&&m.material.emissive)flash.push(m.material)});
 return {g,body,shL,shR,flash,cape}}
const skyMat=(top,mid,hor)=>new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new THREE.Color(top)},mid:{value:new THREE.Color(mid)},hor:{value:new THREE.Color(hor)}},
 vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform vec3 top,mid,hor;varying vec3 p;void main(){float y=p.y;vec3 c=mix(hor,mid,smoothstep(0.,.18,y));c=mix(c,top,smoothstep(.18,.6,y));vec3 sd=normalize(vec3(-.6,.12,-.8));float s=max(dot(p,sd),0.);c+=vec3(1.,.7,.4)*pow(s,400.)*2.+vec3(1.,.5,.2)*pow(s,12.)*.35;if(y<0.)c=mix(vec3(.2,.14,.1),c,smoothstep(-.05,0.,y));gl_FragColor=vec4(c,1.);}`});
const glowT=tex(128,128,(g,w,h)=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,220,150,1)');r.addColorStop(.25,'rgba(255,150,60,.6)');r.addColorStop(1,'rgba(255,100,20,0)');g.fillStyle=r;g.fillRect(0,0,w,h)});
const tB=[banner('#8a1a12','#e8c060','H'),banner('#1e3a7a','#e8c060','P'),banner('#2a5a2a','#f2e6c8','K'),banner('#5a1a6a','#e8c060','R')];
const tRoof=tex(256,256,(g,w,h)=>{g.fillStyle='#8a3220';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=16)for(let x=(y/16)%2?0:16;x<w;x+=32){g.fillStyle=`rgba(${rnd(60,140)|0},${rnd(20,40)|0},${rnd(10,25)|0},.5)`;g.fillRect(x,y,30,14);g.fillStyle='rgba(0,0,0,.35)';g.fillRect(x,y+13,30,3)}},[3,3]);
const tWood=tex(256,256,(g,w,h)=>{g.fillStyle='#6a4a2a';g.fillRect(0,0,w,h);for(let x=0;x<w;x+=32){g.fillStyle='rgba(0,0,0,.35)';g.fillRect(x,0,3,h);for(let i=0;i<40;i++){g.fillStyle=`rgba(${rnd(30,90)|0},${rnd(20,50)|0},10,.25)`;g.fillRect(x+rnd(3,30),rnd(0,h),1,rnd(10,40))}}},[2,2]);
const tPlaster=tex(256,256,(g,w,h)=>{g.fillStyle='#d8c8a4';g.fillRect(0,0,w,h);for(let i=0;i<3000;i++){g.fillStyle=`rgba(120,90,50,${rnd(.03,.1)})`;g.fillRect(rnd(0,w),rnd(0,h),rnd(2,6),rnd(2,6))}g.strokeStyle='#4a3018';g.lineWidth=10;g.strokeRect(0,0,w,h);g.beginPath();g.moveTo(0,0);g.lineTo(w,h);g.moveTo(w,0);g.lineTo(0,h);g.stroke()},[1,1]);
const banners=[],fires=[],spinners=[],picks=[];
function addLights(S,sunInt){S.add(new THREE.HemisphereLight(0xffe0c0,0x4a3a38,.85));const sun=new THREE.DirectionalLight(0xffb070,sunInt);sun.position.set(-70,60,-60);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-90,right:90,top:90,bottom:-90,near:10,far:300});sun.shadow.bias=-.0004;S.add(sun);const key=new THREE.DirectionalLight(0xffd8b0,1.1);key.position.set(60,40,70);S.add(key)}
function flag(S,x,y,z,t,w=5,h=2.6){const geo=new THREE.PlaneGeometry(w,h,20,6);const fl=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map:t,side:THREE.DoubleSide,roughness:.8}));fl.position.set(x+w/2,y,z);fl.castShadow=true;S.add(fl);banners.push({m:fl,base:geo.attributes.position.array.slice(),k:rnd(0,9),w});
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,h+5),new THREE.MeshStandardMaterial({color:0x3a2a18}));pole.position.set(x,y-2,z);S.add(pole)}
function torch(S,x,y,z,light){const st=new THREE.Mesh(new THREE.CylinderGeometry(.15,.22,y),new THREE.MeshStandardMaterial({color:0x2a1e14}));st.position.set(x,y/2,z);st.castShadow=true;S.add(st);
 const bowl=new THREE.Mesh(new THREE.CylinderGeometry(.7,.35,.5,12),new THREE.MeshStandardMaterial({color:0x3a3028,metalness:.35,roughness:.5}));bowl.position.set(x,y+.2,z);S.add(bowl);
 const fl=new THREE.Mesh(new THREE.ConeGeometry(.5,1.4,10),new THREE.MeshBasicMaterial({color:0xff7a20,transparent:true,opacity:.9,blending:THREE.AdditiveBlending}));fl.position.set(x,y+1.1,z);S.add(fl);
 const gl=new THREE.Sprite(new THREE.SpriteMaterial({map:glowT,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));gl.position.set(x,y+1.1,z);gl.scale.set(4.5,4.5,1);S.add(gl);
 let L=null;if(light){L=new THREE.PointLight(0xff8a30,16,20,1.6);L.position.set(x,y+1.5,z);S.add(L)}fires.push({fl,gl,L,k:rnd(0,9)})}
const box=(w,h,d,mat)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.castShadow=m.receiveShadow=true;return m};
const mStone=new THREE.MeshStandardMaterial({map:tStone,roughness:.92});
function stoneMat(rx,ry){const t=tStone.clone();t.needsUpdate=true;t.repeat.set(rx,ry);return new THREE.MeshStandardMaterial({map:t,roughness:.92})}

/* ================= BORGEN ================= */
const S1=new THREE.Scene();S1.fog=new THREE.Fog(0x8a6a60,140,420);S1.add(new THREE.Mesh(new THREE.SphereGeometry(800,32,16),skyMat(0x1a2448,0x9a5048,0xffa050)));addLights(S1,2.3);
const gr=new THREE.Mesh(new THREE.CircleGeometry(500,64),new THREE.MeshStandardMaterial({map:tGrass,roughness:1}));gr.rotation.x=-Math.PI/2;gr.receiveShadow=true;S1.add(gr);
const court=new THREE.Mesh(new THREE.PlaneGeometry(150,150),new THREE.MeshStandardMaterial({map:(()=>{const t=tex(512,512,(g,w,h)=>{g.fillStyle='#9a8a70';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=24)for(let x=(y/24)%2?0:18;x<w;x+=36){const l=rnd(95,140)|0;g.fillStyle=`rgba(${l},${l-14},${l-34},.75)`;g.beginPath();g.roundRect(x+2,y+2,32,20,5);g.fill()}},[8,8]);return t})(),roughness:1}));court.rotation.x=-Math.PI/2;court.position.y=.04;court.receiveShadow=true;S1.add(court);
// ringmur
const WALL=74,wm=stoneMat(10,1.2);
for(const [x,z,ry] of[[0,-WALL,0],[0,WALL,0],[-WALL,0,Math.PI/2],[WALL,0,Math.PI/2]]){const seg=[[-40,60],[40,60]];
 for(const [o,len] of seg){const w=box(len,14,4,wm);w.position.set(x+(ry?0:o),7,z+(ry?o:0));w.rotation.y=ry;S1.add(w);
  for(let i=-len/2+1;i<len/2;i+=3){const m=box(1.5,1.8,4,mStone);m.position.set(x+(ry?0:o+i),14.9,z+(ry?o+i:0));m.rotation.y=ry;S1.add(m)}}}
for(const [x,z] of[[-WALL,-WALL],[WALL,-WALL],[-WALL,WALL],[WALL,WALL],[-10,-WALL],[10,-WALL]]){const big=Math.abs(x)===WALL;const r=big?7:4.5,h=big?28:22;
 const t=new THREE.Mesh(new THREE.CylinderGeometry(r,r+.5,h,24),stoneMat(3,2));t.position.set(x,h/2,z);t.castShadow=t.receiveShadow=true;S1.add(t);
 const rf=new THREE.Mesh(new THREE.ConeGeometry(r+1.4,r*1.9,24),new THREE.MeshStandardMaterial({map:tRoof,roughness:.8}));rf.position.set(x,h+r*.95,z);rf.castShadow=true;S1.add(rf);
 flag(S1,x,h+r*1.9+2.5,z,tB[(Math.abs(x+z)|0)%4],4,2)}
// porten
const gate=box(16,6,5,new THREE.MeshStandardMaterial({color:0x2a1a10}));gate.position.set(0,3,-WALL);S1.add(gate);
// arenan i mitten
const AR=22;const aw=new THREE.Mesh(new THREE.CylinderGeometry(AR,AR,13,96,1,true),new THREE.MeshStandardMaterial({map:tWall,roughness:.9,side:THREE.DoubleSide}));aw.position.y=6.5;aw.castShadow=aw.receiveShadow=true;S1.add(aw);
const aCap=new THREE.Mesh(new THREE.RingGeometry(AR-1,AR+.3,96),mStone);aCap.rotation.x=-Math.PI/2;aCap.position.y=13;S1.add(aCap);
for(let i=0;i<6;i++){const r0=10+i*2,h=1+i*1.9;const st=new THREE.Mesh(new THREE.RingGeometry(r0,r0+2,96),new THREE.MeshStandardMaterial({color:i%2?0x9a8c78:0x8a7e6c,side:THREE.DoubleSide}));st.rotation.x=-Math.PI/2;st.position.y=h;st.receiveShadow=true;S1.add(st);const ri=new THREE.Mesh(new THREE.CylinderGeometry(r0,r0,1.9,96,1,true),new THREE.MeshStandardMaterial({map:tStone,side:THREE.DoubleSide}));ri.position.y=h-.95;S1.add(ri)}
const sd=new THREE.Mesh(new THREE.CircleGeometry(10,64),new THREE.MeshStandardMaterial({map:tSand}));sd.rotation.x=-Math.PI/2;sd.position.y=.1;sd.receiveShadow=true;S1.add(sd);
for(let i=0;i<4;i++){const a=i/4*Math.PI*2;flag(S1,Math.cos(a)*(AR+.5),17,Math.sin(a)*(AR+.5),tB[i],3,1.6)}
const arenaPick=new THREE.Mesh(new THREE.CylinderGeometry(AR,AR,14,32),new THREE.MeshBasicMaterial({visible:false}));arenaPick.position.y=7;S1.add(arenaPick);picks.push({m:arenaPick,id:'arena',lbl:'Arenan',sub:'Slumpduell och utmaningar',pos:new THREE.Vector3(0,20,0)});
// byggnader
function house(x,z,w,d,h,ry,mat){const g=new THREE.Group();const b=box(w,h,d,mat||new THREE.MeshStandardMaterial({map:tPlaster,roughness:.95}));b.position.y=h/2;g.add(b);
 const roof=new THREE.Mesh(new THREE.CylinderGeometry(.01,w*.62,d+1,4,1),new THREE.MeshStandardMaterial({map:tRoof,roughness:.8}));roof.rotation.set(Math.PI/2,0,Math.PI/4);roof.scale.set(1,1,.55);roof.position.y=h+w*.22;roof.castShadow=true;g.add(roof);
 g.position.set(x,0,z);g.rotation.y=ry;S1.add(g);return g}
const tav=house(-54,-4,16,12,9,.3);picks.push({m:tav,id:'tav',lbl:'Värdshuset',sub:'Öl, tärning och rykten',pos:new THREE.Vector3(-54,22,-4)});
const smi=house(46,-36,14,12,7,-.35,new THREE.MeshStandardMaterial({map:tWood,roughness:.9}));const chim=box(2.5,10,2.5,stoneMat(1,2));chim.position.set(50,8,-40);S1.add(chim);torch(S1,50,13.2,-40,true);
picks.push({m:smi,id:'smedja',lbl:'Smedjan',sub:'Smid och förstärk',pos:new THREE.Vector3(46,20,-36)});
const keep=new THREE.Group();const kb=box(18,30,18,stoneMat(3,3));kb.position.y=15;keep.add(kb);for(let i=0;i<4;i++)for(let j=-8;j<=8;j+=4){const m=box(1.6,2,1.6,mStone);const a=i*Math.PI/2;m.position.set(Math.cos(a)*8.2+(i%2?0:0)+(i%2?0:j)*0,31,0);}
const kr=new THREE.Mesh(new THREE.ConeGeometry(14,12,4),new THREE.MeshStandardMaterial({map:tRoof}));kr.rotation.y=Math.PI/4;kr.position.y=36;kr.castShadow=true;keep.add(kr);keep.position.set(-44,0,-46);S1.add(keep);flag(S1,-44,48,-46,tB[3],6,3);
picks.push({m:keep,id:'klan',lbl:'Klanborgen',sub:'Korparna leder',pos:new THREE.Vector3(-44,48,-46)});
const mkt=new THREE.Group();[[0,0,'#c83a2a'],[8,4,'#2a4a9a'],[2,10,'#c83a2a'],[10,13,'#d8a030']].forEach(([x,z,c])=>{const t=tex(256,64,(g,w,h)=>{for(let i=0;i<8;i++){g.fillStyle=i%2?'#f2e6c8':c;g.fillRect(i*32,0,32,h)}});
 const tent=new THREE.Mesh(new THREE.ConeGeometry(4,4,8,1,true),new THREE.MeshStandardMaterial({map:t,side:THREE.DoubleSide,roughness:.9}));tent.position.set(x,5,z);tent.castShadow=true;mkt.add(tent);
 const post=new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,6),new THREE.MeshStandardMaterial({color:0x4a3018}));post.position.set(x,3,z);mkt.add(post);
 const tb=box(5,1.2,2.4,new THREE.MeshStandardMaterial({map:tWood}));tb.position.set(x,.8,z+1.5);mkt.add(tb)});
mkt.position.set(-36,0,38);S1.add(mkt);picks.push({m:mkt,id:'marknad',lbl:'Marknaden',sub:'Vapen, rustning och mixturer',pos:new THREE.Vector3(-31,14,44)});
// träd och facklor
for(let i=0;i<70;i++){const a=rnd(0,Math.PI*2),r=rnd(95,230);const tr=new THREE.Group();const tk=new THREE.Mesh(new THREE.CylinderGeometry(.4,.6,4),new THREE.MeshStandardMaterial({color:0x4a3018}));tk.position.y=2;tr.add(tk);
 const cr=new THREE.Mesh(new THREE.ConeGeometry(rnd(2.5,4),rnd(8,12),8),new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL(rnd(.24,.32),.45,rnd(.14,.24)),roughness:1}));cr.position.y=8;tr.add(cr);tr.traverse(o=>{o.castShadow=true});tr.position.set(Math.cos(a)*r,0,Math.sin(a)*r);S1.add(tr)}
[[-14,-60],[14,-60],[-26,-14],[26,14],[-26,14],[26,-14]].forEach(([x,z],i)=>torch(S1,x,3.4,z,i<2));
// folk som går runt
const ppl=[];const pg=new THREE.CapsuleGeometry(.35,.8,3,6);for(let i=0;i<40;i++){const m=new THREE.Mesh(pg,new THREE.MeshStandardMaterial({color:[0x8a2a1a,0x2a4a8a,0xc8a050,0x4a6a2a,0x6a4a2a,0x5a1a5a][i%6]}));m.castShadow=true;S1.add(m);ppl.push({m,r:rnd(26,60),a:rnd(0,7),s:rnd(.03,.08)*(Math.random()<.5?-1:1)})}

/* ---------- arenan ---------- */
const SA=new THREE.Scene();SA.fog=new THREE.Fog(0x7a5a5a,90,260);
SA.add(new THREE.Mesh(new THREE.SphereGeometry(600,32,16),skyMat(0x1a2148,0x9e5248,0xffa050)));
SA.add(new THREE.HemisphereLight(0xffe0c0,0x4a3a38,.9));{const k=new THREE.DirectionalLight(0xffd8b0,1.3);k.position.set(50,35,60);SA.add(k);const r=new THREE.DirectionalLight(0xff9a50,1.1);r.position.set(-40,20,40);SA.add(r);
 const sun=new THREE.DirectionalLight(0xffb070,2.4);sun.position.set(-70,40,-90);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-60,right:60,top:60,bottom:-60,near:10,far:260});sun.shadow.bias=-.0004;SA.add(sun)}
const afires=[];
/* ---------- mark ---------- */
const ground=new THREE.Mesh(new THREE.CircleGeometry(400,64),new THREE.MeshStandardMaterial({map:tGrass,roughness:1}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;SA.add(ground);
const sand=new THREE.Mesh(new THREE.CircleGeometry(24,96),new THREE.MeshStandardMaterial({map:tSand,roughness:.95}));sand.rotation.x=-Math.PI/2;sand.position.y=.05;sand.receiveShadow=true;SA.add(sand);

/* ---------- arenan ---------- */
const amStone=new THREE.MeshStandardMaterial({map:tStone,roughness:.92});
const mWall=new THREE.MeshStandardMaterial({map:tWall,roughness:.9,side:THREE.DoubleSide});
const RIN=25,ROUT=44;
// innermur runt sanden
const inner=new THREE.Mesh(new THREE.CylinderGeometry(RIN,RIN,3,96,1,true),new THREE.MeshStandardMaterial({map:tStone,roughness:.9,side:THREE.DoubleSide}));inner.position.y=1.5;inner.receiveShadow=inner.castShadow=true;SA.add(inner);
// läktare i trappsteg
for(let i=0;i<9;i++){const r0=RIN+i*1.9,h=3+i*1.25;
 const riser=new THREE.Mesh(new THREE.CylinderGeometry(r0,r0,1.25,128,1,true),new THREE.MeshStandardMaterial({map:tStone,roughness:.92,side:THREE.DoubleSide}));riser.position.y=h-.625;riser.receiveShadow=true;SA.add(riser);
 const step=new THREE.Mesh(new THREE.RingGeometry(r0,r0+1.9,128),new THREE.MeshStandardMaterial({color:i%2?0x9a8c78:0x8a7e6c,roughness:.95,side:THREE.DoubleSide}));step.rotation.x=-Math.PI/2;step.position.y=h;step.receiveShadow=true;SA.add(step)}
// yttermur med valv
const outer=new THREE.Mesh(new THREE.CylinderGeometry(ROUT,ROUT,18,128,1,true),mWall);outer.position.y=9;outer.castShadow=outer.receiveShadow=true;SA.add(outer);
const outer2=new THREE.Mesh(new THREE.CylinderGeometry(ROUT-1.4,ROUT-1.4,18,128,1,true),mWall);outer2.position.y=9;SA.add(outer2);
const cap=new THREE.Mesh(new THREE.RingGeometry(ROUT-1.4,ROUT+.2,128),amStone);cap.rotation.x=-Math.PI/2;cap.position.y=18;SA.add(cap);
// tinnar
const merl=new THREE.InstancedMesh(new THREE.BoxGeometry(1.4,1.6,1.6),amStone,90);const dm=new THREE.Object3D();
for(let i=0;i<90;i++){const a=i/90*Math.PI*2;dm.position.set(Math.cos(a)*(ROUT-.6),18.8,Math.sin(a)*(ROUT-.6));dm.rotation.y=-a;dm.updateMatrix();merl.setMatrixAt(i,dm.matrix)}merl.castShadow=true;SA.add(merl);
// torn med koniska tak och fanor

const tB2=[banner('#8a1a12','#e8c060','H'),banner('#1e3a7a','#e8c060','P'),banner('#2a5a2a','#f2e6c8','K'),banner('#5a1a6a','#e8c060','R')];
for(let i=0;i<6;i++){const a=i/6*Math.PI*2+.3,x=Math.cos(a)*(ROUT+1),z=Math.sin(a)*(ROUT+1);
 const tw=new THREE.Mesh(new THREE.CylinderGeometry(4.2,4.6,30,24),new THREE.MeshStandardMaterial({map:tStone,roughness:.9}));tw.position.set(x,15,z);tw.castShadow=tw.receiveShadow=true;SA.add(tw);
 const roof=new THREE.Mesh(new THREE.ConeGeometry(5.4,9,24),new THREE.MeshStandardMaterial({color:0x8a2a1a,roughness:.7}));roof.position.set(x,34.5,z);roof.castShadow=true;SA.add(roof);
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,7),new THREE.MeshStandardMaterial({color:0x3a2a18}));pole.position.set(x,42,z);SA.add(pole);
 const geo=new THREE.PlaneGeometry(5,2.6,24,6);const fl=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map:tB2[i%4],side:THREE.DoubleSide,roughness:.8}));fl.position.set(x+2.5,44,z);fl.rotation.y=rnd(0,6);fl.castShadow=true;SA.add(fl);
 banners.push({m:fl,base:geo.attributes.position.array.slice(),k:rnd(0,9),w:5})}
// hängande baner på innermuren
for(let i=0;i<10;i++){const a=i/10*Math.PI*2;const geo=new THREE.PlaneGeometry(2.2,5.5,6,16);geo.translate(0,-2.75,0);
 const b=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map:tB2[i%4],side:THREE.DoubleSide,roughness:.85}));b.position.set(Math.cos(a)*(RIN+.25),3.1+5.3,Math.sin(a)*(RIN+.25));b.lookAt(0,b.position.y,0);b.position.y=8.2;b.castShadow=true;SA.add(b);
 banners.push({m:b,base:geo.attributes.position.array.slice(),k:rnd(0,9),hang:true})}
// kejsarens loge
const loge=new THREE.Group();const lb=new THREE.Mesh(new THREE.BoxGeometry(10,6,5),new THREE.MeshStandardMaterial({map:tStone}));lb.position.y=3;loge.add(lb);
const can=new THREE.Mesh(new THREE.BoxGeometry(11,.5,6),new THREE.MeshStandardMaterial({color:0x5a1a6a,roughness:.6}));can.position.y=11;loge.add(can);
for(const sx of[-5,5])for(const sz of[-2.5,2.5]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,5),new THREE.MeshStandardMaterial({color:0xd8c8a0}));p.position.set(sx,8.5,sz);loge.add(p)}
loge.position.set(0,6,-(RIN+4));loge.traverse(o=>{o.castShadow=o.receiveShadow=true});SA.add(loge);

/* ---------- publik (instanser som hoppar) ---------- */
const crowdN=2600,cg=new THREE.CapsuleGeometry(.2,.42,3,6),crowd=new THREE.InstancedMesh(cg,new THREE.MeshStandardMaterial({roughness:.9}),crowdN);const cdat=[];
const cols=[0x8a2a1a,0x2a4a8a,0xc8a050,0x4a6a2a,0x6a4a2a,0xe0d0b0,0x5a1a5a,0x3a3a3a];
for(let i=0;i<crowdN;i++){const tier=Math.floor(rnd(0,8.99)),r=RIN+1.2+tier*1.9+rnd(-.3,.3),a=rnd(0,Math.PI*2);if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a))+Math.PI/2)<.22){i--;continue}
 cdat.push({x:Math.cos(a)*r,z:Math.sin(a)*r,y:3+tier*1.25+.42,ph:rnd(0,6),sp:rnd(2,5),a});crowd.setColorAt(i,new THREE.Color(cols[(Math.random()*cols.length)|0]))}
crowd.castShadow=true;SA.add(crowd);

/* ---------- facklor och glöd ---------- */
const glowT2=tex(128,128,(g,w,h)=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,220,150,1)');r.addColorStop(.25,'rgba(255,150,60,.6)');r.addColorStop(1,'rgba(255,100,20,0)');g.fillStyle=r;g.fillRect(0,0,w,h)});
const flameM=new THREE.MeshBasicMaterial({color:0xff7a20,transparent:true,opacity:.9,blending:THREE.AdditiveBlending});
for(let i=0;i<8;i++){const a=i/8*Math.PI*2+Math.PI/8,x=Math.cos(a)*(RIN-1.2),z=Math.sin(a)*(RIN-1.2);
 const st=new THREE.Mesh(new THREE.CylinderGeometry(.18,.25,3.4),new THREE.MeshStandardMaterial({color:0x2a1e14}));st.position.set(x,1.7,z);st.castShadow=true;SA.add(st);
 const bowl=new THREE.Mesh(new THREE.CylinderGeometry(.8,.4,.6,12),new THREE.MeshStandardMaterial({color:0x3a3028,metalness:.35,roughness:.5}));bowl.position.set(x,3.6,z);SA.add(bowl);
 const fl=new THREE.Mesh(new THREE.ConeGeometry(.55,1.6,10),flameM);fl.position.set(x,4.6,z);SA.add(fl);
 const fl2=new THREE.Mesh(new THREE.ConeGeometry(.3,1,8),new THREE.MeshBasicMaterial({color:0xfff0a0}));fl2.position.set(x,4.4,z);SA.add(fl2);
 const gl=new THREE.Sprite(new THREE.SpriteMaterial({map:glowT2,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));gl.position.set(x,4.6,z);gl.scale.set(5,5,1);SA.add(gl);
 let L=null;if(i%2===0){L=new THREE.PointLight(0xff8a30,18,22,1.6);L.position.set(x,5,z);SA.add(L)}
 afires.push({fl,fl2,L,gl,k:rnd(0,9)})}
// gnistor
const spN=260,spG=new THREE.BufferGeometry(),spP=new Float32Array(spN*3),spD=[];
for(let i=0;i<spN;i++){const f=afires[i%8];spD.push({f,t:rnd(0,1),vx:rnd(-.3,.3),vz:rnd(-.3,.3),s:rnd(.6,1.4)})}
spG.setAttribute('position',new THREE.BufferAttribute(spP,3));
const sparks=new THREE.Points(spG,new THREE.PointsMaterial({color:0xffc060,size:.18,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false}));SA.add(sparks);
// damm i ljuset
const duN=500,duG=new THREE.BufferGeometry(),duP=new Float32Array(duN*3);for(let i=0;i<duN;i++){const r=rnd(0,22),a=rnd(0,7);duP[i*3]=Math.cos(a)*r;duP[i*3+1]=rnd(.3,9);duP[i*3+2]=Math.sin(a)*r}
duG.setAttribute('position',new THREE.BufferAttribute(duP,3));const dust=new THREE.Points(duG,new THREE.PointsMaterial({color:0xffe0b0,size:.08,transparent:true,opacity:.55,depthWrite:false}));SA.add(dust);

for(const f of afires)fires.push(f);
let excite=0;
/* ---------- kämparna efter ras och vapen ---------- */
const RACE={man:{skin:0xd9a87a,s:1,helm:true},alv:{skin:0xead2b4,s:1.05,helm:false},dva:{skin:0xc9976c,s:.85,helm:true},gob:{skin:0x8aa152,s:.78,helm:false,tusks:false},ork:{skin:0x6f8f48,s:1.2,tusks:true},tro:{skin:0x8c9480,s:1.4,tusks:true},odl:{skin:0x5a8a6a,s:1.05}};
const BEASTC={cat:0xd08a32,boar:0x5e4434,bear:0x5a3a24,horn:0xece6da,drake:0x4a7a3a,bird:0x7a5a8a,spirit:0x9fd3ff,bug:0x3a3a52,troll:0x8c9480,gob:0x8aa152,man:0xd9a87a};
function beast(look,n){const g=new THREE.Group(),body=new THREE.Group();g.add(body);
 const col={rat:0x8a857a,dog:0x7a7a74,goose:0xf2efe6,cat:0xd08a32,boar:0x5e4434,bear:/silver/.test(n)?0xb8bcc0:0x5a3a24,horn:0xece6da,drake:/röd|eld/.test(n)?0xa83a22:0x4a7a3a,bird:0x7a5a8a,spirit:0x9fd3ff,bug:0x3a3a52}[look]||0x7a6a5a;
 const s={rat:.55,dog:.9,goose:.6,cat:1,boar:1.05,bear:1.4,horn:1.1,drake:1.6,bird:.9,spirit:1.1,bug:1.1}[look]||1;
 const m=new THREE.MeshStandardMaterial({color:col,roughness:.75,transparent:look==='spirit',opacity:look==='spirit'?.75:1}),dk=new THREE.MeshStandardMaterial({color:0x1a1410});
 const tor=new THREE.Mesh(new THREE.CapsuleGeometry(.75*s,1.7*s,6,12),m);tor.rotation.x=Math.PI/2;tor.position.y=1.5*s;body.add(tor);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.6*s,16,12),m);head.position.set(0,1.95*s,1.6*s);body.add(head);
 const snout=new THREE.Mesh(new THREE.ConeGeometry(.3*s,.6*s,10),look==='goose'?new THREE.MeshStandardMaterial({color:0xe0a030}):m);snout.rotation.x=Math.PI/2;snout.position.set(0,1.85*s,2.25*s);body.add(snout);
 for(const sx of[-.25,.25]){const e=new THREE.Mesh(new THREE.SphereGeometry(.08*s,8,6),dk);e.position.set(sx*s,2.15*s,2.08*s);body.add(e);if(look!=='goose'){const ear=new THREE.Mesh(new THREE.ConeGeometry(.18*s,.4*s,6),m);ear.position.set(sx*1.4*s,2.55*s,1.5*s);body.add(ear)}}
 if(look==='boar')for(const sx of[-.2,.2]){const t=new THREE.Mesh(new THREE.ConeGeometry(.07*s,.4*s,6),new THREE.MeshStandardMaterial({color:0xf2ead8}));t.position.set(sx*s,1.7*s,2.3*s);t.rotation.x=-.6;body.add(t)}
 if(look==='horn'||look==='drake'){const h=new THREE.Mesh(new THREE.ConeGeometry(.12*s,.9*s,8),new THREE.MeshStandardMaterial({color:0xe8d07a}));h.position.set(0,2.6*s,1.75*s);h.rotation.x=.5;body.add(h)}
 if(look==='drake'||look==='bird'){for(const sx of[-1,1]){const w=new THREE.Mesh(new THREE.PlaneGeometry(2.4*s,1.4*s),new THREE.MeshStandardMaterial({color:col,side:THREE.DoubleSide,roughness:.8}));w.position.set(sx*1.5*s,2.4*s,0);w.rotation.z=sx*.4;body.add(w)}}
 const legs=[];for(const [x,z] of[[-.45,.8],[.45,.8],[-.45,-.8],[.45,-.8]]){const l=new THREE.Mesh(new THREE.CapsuleGeometry(.18*s,.9*s,4,8),m);l.position.set(x*s,.6*s,z*s);body.add(l);legs.push(l)}
 const tail=new THREE.Mesh(new THREE.CylinderGeometry(.05*s,.12*s,1.4*s,6),look==='rat'?new THREE.MeshStandardMaterial({color:0xc9a08a}):m);tail.position.set(0,1.6*s,-1.9*s);tail.rotation.x=-1;body.add(tail);
 g.traverse(o=>{if(o.isMesh)o.castShadow=true});const flash=[];g.traverse(o=>{if(o.isMesh)flash.push(o.material)});
 const dummy=new THREE.Group();return {g,body,shL:new THREE.Group(),shR:dummy,flash,cape:new THREE.Group(),beast:true,legs}}
function mkFighter(f){const r=RACE[f.race];let o;
 const axe=/^w_(yxa|ham)_/.test(f.main||''),shield=/^(s_|L_s)/.test(f.off||'');
 if(r)o={s:r.s,skin:r.skin,armor:f.side?0x6a5a48:0xb8b4aa,cloth:f.side?0x6a2a1a:0x2a5a2a,cape:f.side?0x5a1a10:0x1e5a2a,helm:r.helm,tusks:r.tusks,axe,shield:shield?(f.side?0x3a3a3a:0x8a1a12):null};
 else{const b=(typeof BEASTS!=='undefined'&&BEASTS.find(x=>x.n===f.name))||{},n=String(f.name).toLowerCase();let look=b.look||'';
  if(/råtta/.test(n))look='rat';else if(/varg|hund/.test(n))look='dog';else if(/gås/.test(n))look='goose';else if(/bonde|veteran|desertör|präst|kättare|draug/.test(n))look='man';
  if(look==='man'||look==='troll'||look==='gob'){const r2=RACE[look==='troll'?'tro':look==='gob'?'gob':'man'];o={s:r2.s,skin:r2.skin,armor:0x6a5a48,cloth:0x5a4a3a,cape:0x3a2a1a,helm:false,tusks:r2.tusks,axe:look==='troll'}}
  else{const F=beast(look,n);F.side=f.side;F.f=f;return F}}
 const F=fighter(o);F.side=f.side;F.f=f;return F}
let FS=[],anims=[],pops=[];const centre=new THREE.Vector3();let fightT=0;
function sprite(txt,col,sz){const c=document.createElement('canvas');c.width=512;c.height=160;const g=c.getContext('2d');g.font=`900 ${sz}px Cinzel, Georgia, serif`;g.textAlign='center';g.textBaseline='middle';g.lineWidth=12;g.strokeStyle='rgba(20,10,0,.9)';g.strokeText(txt,256,80);g.fillStyle=col;g.fillText(txt,256,80);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false}));s.scale.set(6,1.9,1);s.renderOrder=9;return s}
function pop(txt,col,F,sz){const s=sprite(txt,col,sz||110);s.position.copy(F.g.position);s.position.y=5.6*(F.s||1);SA.add(s);pops.push({s,t:0})}
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
setupFight=function(F){for(const x of FS)SA.remove(x.g);FS=[];anims=[];for(const p of pops)SA.remove(p.s);pops=[];fightT=0;
 const sides=[F.filter(f=>f.side===0),F.filter(f=>f.side===1)];
 sides.forEach((L,s)=>L.forEach((f,k)=>{const X=mkFighter(f);X.s=(RACE[f.race]||{s:1}).s;const z=(k-(L.length-1)/2)*4.2;X.home=new THREE.Vector3(s?4.2:-4.2,0,z);X.g.position.copy(X.home);X.hp=f.hp;X.max=f.max;X.i=f.i;SA.add(X.g);FS.push(X)}));
 hud.innerHTML=sides.map((L,s)=>`<div class="t3s s${s}">${L.map(f=>`<div class="t3f"><div class="t3n"><b>${esc(f.name)}</b><span id="t3k${f.i}">${f.hp}/${f.max}</span></div><div class="t3b"><i id="t3h${f.i}" style="width:${Math.round(f.hp/f.max*100)}%"></i></div></div>`).join('')}</div>`).join('')+'<div id="t3big"></div>';
 hud.hidden=false};
const byI=i=>FS.find(x=>x.i===i);
function setHp(X,hp){X.hp=Math.max(0,hp);const b=document.getElementById('t3h'+X.i),k=document.getElementById('t3k'+X.i);if(b)b.style.width=Math.round(X.hp/X.max*100)+'%';if(k)k.textContent=Math.round(X.hp)+'/'+X.max;if(X.hp<=0)X.down=true}
doAnim=function(e){const A=byI(e.a),D=byI(e.d);if(!D)return;
 anims.push({A,D,e,t:0,done:false})};
doEnd=function(ev){if(!ev)return;FS.forEach(X=>{if(ev.hp&&ev.hp[X.i]!=null)setHp(X,ev.hp[X.i]);if((ev.out&&ev.out[X.i])||X.hp<=0)X.down=true})};
function hitFx(a){const {D,e}=a;
 if(e.t==='hit'||e.t==='pet'){if(e.hp!=null)setHp(D,e.hp);D.hurt=.35;pop('−'+e.dmg,e.crit?'#fff1b0':'#ffd34d',D,e.crit?140:110);excite=e.crit?1.6:.8;
  if(e.crit){shake=.45;const b=document.getElementById('t3big');if(b){b.textContent='Perfekt träff!';b.classList.remove('on');void b.offsetWidth;b.classList.add('on')}}}
 else if(e.t==='miss')pop('MISS','#e8e0d0',D,80);else if(e.t==='dodge'){pop('UNDVIKER','#e8e0d0',D,70);D.dodge=.5}
 else if(e.t==='block'){pop('BLOCK','#9fd3ff',D,80);D.block=.5}else if(e.t==='parry'){pop('PARERAR','#9fd3ff',D,70);D.block=.5}}
/* ---------- etiketter i borgen ---------- */
lab.innerHTML=picks.map((p,i)=>`<button class="t3lbl" data-pk="${i}"><b>${p.lbl}</b><span>${p.sub}</span></button>`).join('');
lab.querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>onPick(picks[+b.dataset.pk].id));
const ray=new THREE.Raycaster(),mouse=new THREE.Vector2(-9,-9);let hover=null;
addEventListener('pointermove',e=>{mouse.set(e.clientX/W()*2-1,-e.clientY/H()*2+1)});
R.domElement.addEventListener('click',()=>{if(mode==='borg'&&hover)onPick(hover.id)});
/* ---------- loop ---------- */
let shake=0;const clock=new THREE.Clock(),v3=new THREE.Vector3();
const loop=own(function(){requestAnimationFrame(loop);if(root.hidden||document.hidden)return;const dt=Math.min(clock.getDelta(),.05),T=clock.elapsedTime;
 const sc=mode==='arena'?SA:S1;
 for(const b of banners){if((b.m.parent!==sc))continue;const p=b.m.geometry.attributes.position,a=p.array,base=b.base;for(let i=0;i<a.length;i+=3){const x=base[i],y=base[i+1];if(b.hang)a[i+2]=base[i+2]+Math.sin(T*1.6+y*.9+b.k)*.12*(-y/5.5);else{const u=(x+(b.w||5)/2)/(b.w||5);a[i+2]=base[i+2]+Math.sin(T*4+x*1.4+b.k)*.4*u}}p.needsUpdate=true}
 for(const f of fires){const k=.85+Math.sin(T*13+f.k)*.1+Math.sin(T*23+f.k*2)*.07;f.fl.scale.set(1,k*1.15,1);if(f.fl2)f.fl2.scale.set(1,k,1);if(f.gl)f.gl.scale.setScalar(4+k*1.6);if(f.L)f.L.intensity=13+k*7}
 if(mode==='arena'){
  for(let i=0;i<cdat.length;i++){const c=cdat[i],j=Math.max(0,Math.sin(T*c.sp+c.ph))*.35*(excite+.4);dm.position.set(c.x,c.y+j,c.z);dm.rotation.set(0,-c.a,0);dm.updateMatrix();crowd.setMatrixAt(i,dm.matrix)}crowd.instanceMatrix.needsUpdate=true;
  for(let i=0;i<spN;i++){const s=spD[i];s.t+=dt*.35*s.s;if(s.t>1){s.t=0}const p=s.f.fl.position;spP[i*3]=p.x+s.vx*s.t*4;spP[i*3+1]=p.y+s.t*5;spP[i*3+2]=p.z+s.vz*s.t*4}spG.attributes.position.needsUpdate=true;
  excite=Math.max(0,excite-dt*.25);fightT+=dt;
  const sp=api.speed||1,a=anims[0];
  if(a){a.t+=dt*sp;if(a.t>.3&&!a.done){a.done=true;hitFx(a)}if(a.t>.85)anims.shift()}
  centre.set(0,0,0);FS.forEach(X=>centre.add(X.g.position));if(FS.length)centre.multiplyScalar(1/FS.length);
  for(const X of FS){const me=a&&a.A===X;let pos=X.home.clone();
   if(me&&a.D){const l=Math.sin(Math.min(a.t/.7,1)*Math.PI);const to=a.D.g.position.clone().sub(X.home);const d=to.length();pos.addScaledVector(to.normalize(),Math.max(0,d-2.6*(X.s||1))*l)}
   if(X.dodge>0){X.dodge-=dt;pos.z+=Math.sin(X.dodge*6)*1.2}
   X.g.position.lerp(pos,me?1:.25);
   const tgt=FS.find(Y=>Y.side!==X.side&&!Y.down)||FS.find(Y=>Y.side!==X.side);if(tgt&&!X.down)X.g.lookAt(tgt.g.position.x,0,tgt.g.position.z);
   X.body.position.y=Math.abs(Math.sin(T*3+X.i))*.06;
   X.shR.rotation.x=me?-1.2-Math.sin(Math.min(a.t/.7,1)*Math.PI)*1.6:-.5+Math.sin(T*2+X.i)*.1;X.shL.rotation.x=-.7-(X.block>0?.7:0);if(X.block>0)X.block-=dt;
   X.cape.rotation.x=.12+Math.sin(T*2.2+X.i)*.05;
   if(X.hurt>0){X.hurt-=dt;for(const m of X.flash)m.emissive.setRGB(Math.max(0,X.hurt)*2.5,0,0)}else for(const m of X.flash)m.emissive.setRGB(0,0,0);
   X.g.rotation.z=THREE.MathUtils.lerp(X.g.rotation.z,X.down?1.45*(X.side?-1:1):0,.08);X.g.position.y=X.down?.5:X.g.position.y}
  for(let i=pops.length-1;i>=0;i--){const p=pops[i];p.t+=dt;p.s.position.y+=dt*1.6;p.s.material.opacity=Math.min(1,2.2-p.t*1.1);if(p.t>2){SA.remove(p.s);pops.splice(i,1)}}
  const orbit=T*.06,rad=16+FS.length*1.2;C.position.set(Math.cos(orbit+1.2)*rad,6.5+(shake>0?(Math.random()-.5)*.6:0),Math.sin(orbit+1.2)*rad);shake=Math.max(0,shake-dt);C.lookAt(centre.x,2.6,centre.z);
  const ox=Math.round(W()*offset);if(ox)C.setViewOffset(W(),H(),ox,0,W(),H());else C.clearViewOffset();
 }else{
  for(const p of ppl){p.a+=p.s*dt*6;p.m.position.set(Math.cos(p.a)*p.r,.75+Math.abs(Math.sin(T*6+p.r))*.08,Math.sin(p.a)*p.r)}
  const ang=T*.04+.6,r=150;C.position.set(Math.cos(ang)*r,95,Math.sin(ang)*r);C.lookAt(0,4,0);C.clearViewOffset();
  if(!lab.hidden){ray.setFromCamera(mouse,C);const hit=ray.intersectObjects(picks.map(p=>p.m),true)[0];let h=null;if(hit)h=picks.find(p=>{let o=hit.object;while(o){if(o===p.m)return true;o=o.parent}return false});hover=h||null;R.domElement.style.cursor=h?'pointer':'';
   picks.forEach((p,i)=>{v3.copy(p.pos).project(C);const el=lab.children[i];el.style.left=(v3.x*.5+.5)*W()+'px';el.style.top=(-v3.y*.5+.5)*H()+'px';el.classList.toggle('hov',p===h)})}}
 R.render(sc,C)});
ready=true;api.mode(mode);if(api._F&&mode==='arena')setupFight(api._F);loop()}
api.setOffset=v=>{offset=v};
return api})();
