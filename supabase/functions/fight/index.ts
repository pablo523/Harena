// @ts-nocheck
// GENERERAD FIL – ändra inte här. Källor: data.js, engine.js, rules.js, spel.js, handling.js, server/strid.js, server/turnering.js, server/lagspel.js, server/klan.js, server/deno.js.
// Bygg om med: node tools/bygg-server.mjs
// ---- data.js ----
/* ===================== HARENA – speldata ===================== */
const CITY='Aurelia';
const START_PTS=150,PER_LVL=20;
/* Erfarenhet till nästa grad, grad 1–60 */
// Erfarenhet till nästa grad. Belöningen per vinst är densamma på alla grader (80–140 EP), så kravet är
// satt så att varje grad kostar lika många vinster som förut (december 2026).
const XPNEXT=[220,640,830,990,1130,1240,1350,1440,1530,1610,1690,1760,1830,1900,1970,2040,2110,2180,2250,2310,2380,2450,2520,2580,2650,3770,3920,4070,4230,4390,5310,5520,5750,5970,6200,7550,7860,8170,8490,8810,9140,9480,9830,10180,10530,10890,11260,11640,12020,12400,12800,13200,13600,14010,14430,14850,15280,15710,16150,16600];

/* ---------- egenskaper ---------- */
const STATS=[
 ['hal','Hälsa','Fler kroppspoäng (KP). Ger också en liten bonus till styrka och uthållighet (total fysik). Max 5,5 × styrka.'],
 ['str','Styrka','Ca 0,09 extra skada per poäng (0,1 med tvåhandsvapen) tills vapnets skadepotential nås, sedan mycket mindre. Minskar vikten: 49 styrka tar bort 1 kg, sedan ungefär 1 kg per 25 styrka.'],
 ['uth','Uthållighet','Fler rundor innan tröttheten tar över (ca 0,8 × uthållighet^0,7), och mer tid.'],
 ['ini','Initiativstyrka','Avgör vem som anfaller först varje runda. 10 mer än motståndaren ger nästan alltid första slaget. Offensiv och bärsärk taktik ökar initiativet.'],
 ['und','Undvika anfall','Chans att ducka undan attacker. Tung utrustning sänker chansen.'],
 ['inl','Inlärningsförmåga','Mer erfarenhet från strider.'],
 ['tur','Tur','Högre chans till perfekta träffar, som gör minst 50 % mer skada än ett vanligt maxslag.'],
 ['dis','Disciplin','Lägre risk att fumla och tappa fokus, mindre trötthet och formförlust.'],
 ['led','Ledarskap','Stärker laget i lagspel.'],
 ['pro','Provokation','Drar fiendens attacker till dig i lagspel.']];
const SKILLS=[['yxa','Yxor'],['sva','Svärd'],['ham','Hammare'],['sta','Stavar'],['sti','Stickvapen'],['kat','Kättingvapen'],['sko','Sköldar']];
const ALLK=[...STATS.map(s=>s[0]),...SKILLS.map(s=>s[0])];
const NAMES={};[...STATS,...SKILLS].forEach(s=>NAMES[s[0]]=s[1]);
const WTYPES=SKILLS.slice(0,6).map(s=>s[0]);

/* ---------- raser ---------- */
// m = procent per egenskap. age = [vuxen, medelålders, gammal, uråldrig] i dagar. am = åldersmodifierare (hal,str,uth,ini,und,skill,led,inl,pro)
const MID=[-5,-5,-5,-5,-5,0,10,0,0],OLD=[-8,-8,-8,-9,-9,-5,15,0,0],ANC=[-12,-12,-12,-12,-12,-10,20,0,-30];
const RX=(o)=>Object.assign({tur:0,inl:0,dis:0,led:0,pro:0},o);
const RACES=[
 {id:'man',n:'Människa',def:'Människan',w:5,pt:[4,4],off:.9,c:'#d6cec6',m:RX({hal:10,str:10,uth:10,ini:10,und:10,tur:10,inl:10,dis:10,yxa:15,sva:15,ham:10,sta:10,sti:15,kat:10,sko:20}),age:[16,29,39,50],am:[[7,7,7,6,6,0,10,10,10],MID,OLD,ANC],
  ab:['Skarpt öga','Börjar med högre lägsta och högsta chans till perfekt träff än andra raser.','Stridsrop','30 % chans i början av varje runda att ryta ett stridsrop som höjer ledarskap och initiativ med 15 % (minst 15 ledarskap och 10 initiativ).'],t:'Människor är som du och jag: allsidiga och lärvilliga.'},
 {id:'alv',n:'Alv',def:'Alven',w:0,pt:[1,3],off:.9,c:'#e6e2da',m:RX({hal:-10,str:-10,uth:30,ini:25,und:55,tur:10,inl:20,dis:0,yxa:5,sva:20,ham:5,sta:25,sti:25,kat:10,sko:25}),age:[18,35,50,null],am:[[7,8,8,5,5,0,10,10,10],MID,[-6,-6,-6,-8,-8,-5,15,0,0],null],
  ab:['Dansens självförtroende','När alven har undvikit 2 attacker (4 i dödsmatch) växer självförtroendet och styrkan ökar med 15 % av hennes totala undvika anfall resten av striden.'],t:'En uråldrig och ädel ras. Smidiga och skickliga med spjut, svärd, stavar och sköldar, men svagare än andra. Alver blir aldrig uråldriga.'},
 {id:'dva',n:'Dvärg',def:'Dvärgen',w:8,pt:[0,4],off:1,c:'#c99a72',m:RX({hal:30,str:15,uth:-15,ini:-15,und:-40,tur:0,inl:10,dis:20,yxa:20,sva:0,ham:20,sta:-15,sti:0,kat:0,sko:10}),age:[16,29,39,50],am:[[8,6,9,6,9,0,10,0,20],MID,OLD,ANC],
  ab:['Kompakt kropp','Naturlig absorption som tar bort 1 skada från varje träff, plus 1 för var tionde grad.','Vässa vapnet','50 % chans att vässa vapnet i första rundan, vilket gör nästa attack 75 % mer sannolik att bli en perfekt träff.'],t:'Korta, tåliga och ofta berusade.'},
 {id:'gob',n:'Goblin',def:'Goblinen',w:2,pt:[1,1],off:.95,c:'#aab08a',m:RX({hal:-15,str:20,uth:0,ini:10,und:30,tur:20,inl:0,dis:0,yxa:10,sva:0,ham:20,sta:20,sti:20,kat:10,sko:0}),age:[14,26,39,47],am:[[14,9,7,5,5,0,5,5,5],MID,OLD,ANC],
  ab:['Smidig byggnad','Får större bonus än andra raser från sin totala fysik.','Smutsiga trick','20 % chans varje gång den attackeras att kasta sand i ögonen på angriparen, som då får 5 % högre risk att missa nästa anfall.'],t:'Korta, girigt penningkära och aldrig rädda för ett fult knep.'},
 {id:'ork',n:'Ork',def:'Orken',w:7,pt:[1,2],off:1.1,c:'#9aa878',m:RX({hal:20,str:30,uth:0,ini:0,und:-30,tur:5,inl:-10,dis:15,yxa:10,sva:0,ham:10,sta:-5,sti:0,kat:15,sko:-5}),age:[15,28,39,47],am:[[6,8,6,9,6,0,10,5,10],MID,OLD,ANC],
  ab:['Rasande krigare','Perfekta träffar gör 7 % extra skada.','Blodrus','När KP faller under 90 % ökar styrkan med 10 % resten av striden (kan inte gå över skadepotentialen).'],t:'Orker är inte som du och jag. Starka, hårda och svåra att knäcka.'},
 {id:'tro',n:'Troll',def:'Trollet',w:14,pt:[0,0],off:.9,c:'#94a092',m:RX({hal:50,str:50,uth:-20,ini:-40,und:-60,tur:15,inl:-20,dis:5,yxa:-20,sva:-30,ham:-15,sta:-35,sti:-25,kat:-15,sko:-20}),age:[15,28,39,47],am:[[6,7,8,9,0,0,5,0,20],MID,OLD,ANC],
  ab:['Förlamande skräck','65 % chans att skrämma fienden vid anfall i första rundan, så att den stelnar och inte kan undvika.','Väldiga slag','Skadepotentialen är 15 % högre än för andra raser.'],t:'Troll är stora, starka och inte särskilt kloka.'},
 {id:'odl',n:'Ödleman',def:'Ödlemannen',w:3,pt:[-3,-3],off:1,c:'#8aa898',m:RX({hal:25,str:-10,uth:10,ini:20,und:10,tur:30,inl:-100,dis:0,yxa:0,sva:0,ham:10,sta:10,sti:10,kat:-10,sko:-10}),age:[14,26,39,47],am:[[7,12,7,3,2,0,5,0,5],MID,OLD,ANC],
  ab:['Eldandens gåva','20 % chans varje runda att åkalla eldanden (15 % efter första gången, sedan 10 %). Den skadar fienden, läker ödlemannen, höjer vapenfärdigheten 30 % eller bränner ödlemannen själv, en runda i taget.','Kallt blod','Kan aldrig få bonuserfarenhet. Inlärningsförmåga gör ingenting.'],t:'Snabba och uthålliga varelser från en avlägsen vulkanö.'},
 {id:'odo',n:'Odöd',def:'Den odöde',w:4,pt:[1,2],off:.9,c:'#a8aca8',m:RX({hal:10,str:0,uth:100,ini:-10,und:5,tur:-20,inl:-40,dis:30,yxa:5,sva:5,ham:5,sta:5,sti:5,kat:5,sko:5}),age:[null,null,null,null],am:[],undead:1,
  ab:['Livsdränering','10 % chans vid varje attack att stjäla 5 % av fiendens nuvarande KP (högst två gånger per runda).'],t:'Ingen väljer att bli odöd. Den som dör i arenan kan återuppstå som odöd i stället för att förlora allt. De odöda åldras aldrig.'}];
const PLAYABLE=RACES.filter(r=>!r.undead);
const race=id=>RACES.find(r=>r.id===id)||BEASTR;
const BEASTR={id:'best',n:'Best',def:'Besten',w:0,pt:[2,6],off:1,c:'#8a8278',m:RX({}),age:[null,null,null,null],am:[],ab:[]};
const AGES=['Ung','Vuxen','Medelålders','Gammal','Uråldrig'];

/* ---------- vapen ---------- */
const WLV=[1,1,1,10,10,15,20,26,33,40];
const WD=[[3,7],[4,9],[5,11],[5,11],[7,13],[8,16],[10,19],[12,22],[14,26],[17,30]];
const WSTR=[0,8,16,26,36,48,60,74,88,104],WSK=[0,10,20,30,42,55,70,85,100,118],WWT=[2,2,3,3,4,4,4,5,5,5],WBRK=[6,8,10,12,14,17,20,24,28,33],WPR=[10,40,110,240,420,700,1100,1700,2500,3600];
const WN={
 sva:[['Rostigt kortsvärd','Gladius','Bredsvärd','Spatha','Långsvärd','Runsvärd','Alvsilverklinga','Mästarklinga','Drakklinga','Kejsarens gladius'],['Tungt tvåhandssvärd','Slaktarsvärd','Flamberg','Bödelssvärd','Claymore','Runbrand','Alvsilverbrand','Mästarbrand','Drakbrand','Kejsarens brand']],
 yxa:[['Vedyxa','Handyxa','Skäggyxa','Bredyxa','Stridsyxa','Runyxa','Alvsilveryxa','Mästaryxa','Drakyxa','Kejsarens yxa'],['Tung vedyxa','Daneyxa','Tveeggad yxa','Bödelsyxa','Krigsyxa','Runklyv','Alvsilverklyv','Mästarklyv','Drakklyv','Kejsarens klyv']],
 ham:[['Knölpåk','Klubba','Hjälmkrossare','Stridshammare','Morgonstjärna','Runhammare','Alvsilverhammare','Mästarhammare','Drakhammare','Kejsarens hammare'],['Slägga','Krigsklubba','Krigshammare','Jättemaul','Bergkrossare','Runslägga','Alvsilverslägga','Mästarslägga','Drakslägga','Kejsarens slägga']],
 sta:[null,['Vandringsstav','Ekstav','Stridsstav','Järnskodd stav','Kampstav','Runstav','Alvsilverstav','Mästarstav','Drakstav','Kejsarens stav']],
 sti:[['Kastspjut','Jaktspjut','Hasta','Pilum','Krigsspjut','Runspjut','Alvsilverspjut','Mästarspjut','Drakspjut','Kejsarens spjut'],['Höggaffel','Fältspjut','Pik','Lans','Hillebard','Runpik','Alvsilverpik','Mästarhillebard','Draklans','Kejsarens lans']],
 kat:[['Piska','Kedjepiska','Gissel','Flagellum','Spikgissel','Rungissel','Alvsilvergissel','Mästargissel','Drakgissel','Kejsarens gissel'],['Tung kedja','Kedjeklubba','Stridsslaga','Krigsslaga','Stjärnslaga','Runslaga','Alvsilverslaga','Mästarslaga','Drakslaga','Kejsarens slaga']]};
const BRKN=['mycket låg','låg','ganska låg','medel','ganska hög','hög','mycket hög','extrem','legendarisk','legendarisk'];
const ITEMS={};
function addItem(o){ITEMS[o.id]=o;return o}
WTYPES.forEach(t=>{[0,1].forEach(two=>{const names=WN[t][two];if(!names)return;names.forEach((n,i)=>{
 const m=two?(t==='sta'?.76:t==='sva'?1.35:1.7):1;let d=[Math.round(WD[i][0]*m),Math.round(WD[i][1]*m)];
 const o={id:`w_${t}_${two}_${i}`,cat:'weapon',type:t,n,two:!!two,offOk:!two,act:t==='sta'?2:1,defx:(t==='sva'&&two)?1:0,d,
  pot:Math.round(d[1]*2.1+WLV[i]*1.3)*(t==='yxa'?1.1:1),wt:WWT[i]+(two?3:0)+(t==='ham'?1:0)-(t==='sti'&&!two?1:0),brk:Math.round(WBRK[i]*5*(t==='ham'?1.3:1)*(two?1.2:1)),
  req:{lv:WLV[i],str:Math.round(WSTR[i]*(two?1.25:1)*(t==='sta'?.6:1)),sk:WSK[i]},crit:{ch:t==='sva'?.5:0,max:t==='sva'?.5:0,dmg:t==='yxa'?.12:t==='sti'?.06:.03},
  bon:t==='sti'?{ini:1+Math.floor(i/2)}:t==='sta'?{und:1+i}:{},kat:t==='kat'?1:0,price:Math.round(WPR[i]*(two?1.3:1)),slots:two?2:1,gems:t==='ham'?['onyx','topas','opal']:t==='yxa'?['onyx','safir','rubin']:t==='sva'?['rubin','smaragd','safir']:t==='sti'?['smaragd','topas','rubin']:t==='kat'?['safir','opal','smaragd']:['topas','onyx','smaragd'],tier:i};
 o.pot=Math.round(o.pot);addItem(o)})})});
/* ---------- unika vapen: beskrivning och egna modifikationer ---------- */
const WDESC={
 'Rostigt kortsvärd':'Ett gammalt kortsvärd med rostfläckar längs eggen. Billigt, men det biter fortfarande.','Gladius':'Arenans klassiska kortsvärd. Kort, spetsigt och gjort för att sticka i närstrid.','Bredsvärd':'Ett brett och stadigt svärd som tål både hugg och parader.','Spatha':'Ett långt ryttarsvärd som ger bra räckvidd utan att bli otympligt.','Långsvärd':'Välbalanserat och mångsidigt. Många mästare har börjat med ett sådant.',
 'Tungt tvåhandssvärd':'Ett grovt smitt tvåhandssvärd. Tungt i handen men hårt i slaget.','Slaktarsvärd':'Brett som en köttyxa och nästan lika ohyfsat.','Flamberg':'Den vågiga klingan river upp sår som är svåra att stoppa.','Bödelssvärd':'Ett svärd med trubbig spets, gjort för ett enda rent hugg.','Claymore':'Ett långt tvåhandssvärd med breda parerstänger. Fruktat i arenan.',
 'Vedyxa':'En vanlig vedyxa som någon har slipat lite extra.','Handyxa':'Liten och snabb. Lätt att få med sig mellan skölden och hjälmen.','Skäggyxa':'Det långa yxbladet kan haka tag i sköldar och dra undan dem.','Bredyxa':'Ett brett blad som delar ut breda och djupa sår.','Stridsyxa':'Byggd för krig, med förstärkt skaft och härdat blad.',
 'Tung vedyxa':'En klumpig yxa för två händer. Den klyver ved, och huvuden.','Daneyxa':'Ett långskaftat yxblad från nordliga krigare.','Tveeggad yxa':'Två blad, två chanser. Svängen får aldrig vara förgäves.','Bödelsyxa':'Tung och obarmhärtig. Publiken tystnar när den lyfts.','Krigsyxa':'En tung krigsyxa som kan klyva rustningar.',
 'Knölpåk':'En knotig trädpåk. Enkel, men den gör ont.','Klubba':'En järnbeslagen klubba som ger blåmärken genom rustningen.','Hjälmkrossare':'Ett trubbigt huvud gjort för att få hjälmar att ge vika.','Stridshammare':'Hammarhuvud på ena sidan och en spik på den andra.','Morgonstjärna':'Ett klot med piggar som slår igenom både sköld och rustning.',
 'Slägga':'En smedslägga som har fått nytt jobb i arenan.','Krigsklubba':'En lång klubba med blyfyllt huvud.','Krigshammare':'Tung och långskaftad. Varje träff skakar om motståndaren.','Jättemaul':'En hammare så stor att den sägs ha tillhört en jätte.','Bergkrossare':'Gjord för att krossa sten. Ben är inget problem.',
 'Vandringsstav':'En enkel stav av ask, lika bra för vandring som för slagsmål.','Ekstav':'Hård ek som tål många slag.','Stridsstav':'Järnbeslagen i båda ändar. Snabb och svår att komma förbi.','Järnskodd stav':'Tunga järnskor gör varje slag kännbart.','Kampstav':'En lång kampstav för den som vill hålla fienden på avstånd.',
 'Kastspjut':'Lätt och snabbt. Lika bra att sticka med som att kasta.','Jaktspjut':'Ett spjut med tvärstång som hindrar bytet från att komma för nära.','Hasta':'Legionärens spjut. Pålitligt och snabbt.','Pilum':'Det tunna järnskaftet böjs inte förrän det redan har träffat.','Krigsspjut':'Ett långt spjut med brett blad.',
 'Höggaffel':'En höggaffel från en bondgård. Den som håller i den får lära sig snabbt.','Fältspjut':'Ett långt spjut för två händer.','Pik':'En lång pik som håller fienden på avstånd.','Lans':'Gjord för att genomborra, även till fots.','Hillebard':'Yxa, spjut och krok i ett och samma vapen.',
 'Piska':'En läderpiska som snärtar fram innan fienden hinner reagera.','Kedjepiska':'Kedjelänkar ger piskan extra tyngd.','Gissel':'Ett klot på kedja. Det svänger runt sköldar som inget annat.','Flagellum':'Flera kedjor med små vikter i ändarna.','Spikgissel':'Ett piggklot på kedja som river upp sår.',
 'Tung kedja':'En tung kedja som svingas med båda händerna.','Kedjeklubba':'En klubba med kedjeled som är svår att parera.','Stridsslaga':'Ett tvåhands slagvapen med ett tungt huvud på kedja.','Krigsslaga':'Lång kedja, tungt huvud. Svår att stoppa med en sköld.','Stjärnslaga':'Ett piggklot på lång kedja, fruktat av sköldbärare.'};
const WTIER=['','','','','','Runorna längs metallen glöder svagt och sägs styra handen rätt.','Smidd av alvsilver, lätt som en fjäder men hårdare än stål.','Ett mästarverk från stadens främsta smedja, balanserat in i minsta detalj.','Förstärkt med drakben. Värmen från draken sägs aldrig lämna metallen.','Buret av kejsarens livgarde. Bara de största gladiatorerna får hålla ett sådant.'];
const WKIND={sva:['Ett enhandssvärd.','Ett tvåhandssvärd.'],yxa:['En enhandsyxa.','En tvåhandsyxa.'],ham:['En enhandshammare.','En tvåhandshammare.'],sta:[null,'En stav för två händer.'],sti:['Ett stickvapen för en hand.','Ett stickvapen för två händer.'],kat:['Ett kättingvapen för en hand.','Ett kättingvapen för två händer.']};
const WSPEC={sva:'Svärd har lite högre chans till perfekt träff.',yxa:'Yxans perfekta träffar gör 12 % extra skada.',ham:'Hammaren går igenom 35 % av rustningen.',sta:'Staven slår två gånger per runda och ger bättre undvika.',sti:'Stickvapen ger högre initiativ och 6 % extra skada vid perfekt träff.',kat:'Kättingvapen är 25 % svårare att blockera med sköld.'};
const WPOOL={sva:[['sva',1],['hal',1],['und',1],['critCh',.5]],yxa:[['yxa',1],['str',1],['critDmg',3],['hal',1]],ham:[['ham',1],['str',1],['hal',1],['uth',1]],sta:[['sta',1],['und',1],['uth',1],['ini',1]],sti:[['sti',1],['ini',1],['critCh',.5],['und',1]],kat:[['kat',1],['ini',1],['tur',1],['str',1]]};
Object.values(ITEMS).filter(o=>o.cat==='weapon'&&o.tier!=null&&WPOOL[o.type]).forEach(o=>{const i=o.tier;
 o.desc=(WDESC[o.n]||`${WKIND[o.type][o.two?1:0]} ${WTIER[i]}`)+(o.two&&o.type==='sva'?' Den långa klingan ger en extra parering varje runda.':'');
 let h=0;for(const ch of o.id+o.n)h=(h*31+ch.charCodeAt(0))%9973;const pool=WPOOL[o.type],n=1+(i>=4?1:0)+(i>=8?1:0);o.bon={...(o.bon||{})};
 for(let j=0;j<n;j++){const [k,base]=pool[(h+j*3)%pool.length];const v=base<1?+(base*(1+Math.floor(i/3))).toFixed(1):k==='critDmg'?base*(1+Math.floor(i/3)):base*(1+Math.floor(i/2));o.bon[k]=+((o.bon[k]||0)+v).toFixed(1)}});

addItem({id:'w_knuck',cat:'weapon',type:'none',n:'knytnäven',two:false,offOk:false,act:1,defx:0,d:[1,2],pot:4,wt:0,brk:999,req:{lv:1,str:0,sk:0},crit:{ch:0,max:0,dmg:0},bon:{},price:0,slots:0,gems:[],tier:-1});
addItem({id:'w_fist',cat:'weapon',type:'none',n:'Nävarna',two:false,offOk:false,act:1,defx:0,d:[1,3],pot:6,wt:0,brk:999,req:{lv:1,str:0,sk:0},crit:{ch:0,max:0,dmg:0},bon:{},price:0,slots:0,gems:[],tier:-1});

/* ---------- sköldar ---------- */
const SHN=['Träsköld','Buckler','Rundsköld','Scutum','Tornsköld','Runsköld','Alvsilversköld','Mästarsköld','Draksköld','Kejsarens sköld'];
SHN.forEach((n,i)=>addItem({id:`s_${i}`,cat:'shield',n,abs:[2,3,4,5,6,8,9,11,13,15][i],brk:[20,28,36,46,56,70,84,100,118,140][i],wt:[3,3,4,5,6,6,7,7,8,8][i],req:{lv:WLV[i],str:[0,6,14,24,34,46,58,72,86,100][i],sk:[0,8,16,26,36,48,60,74,88,104][i]},bon:{},price:Math.round(WPR[i]*.9),slots:1,gems:['onyx','rubin','topas'],tier:i}));

/* ---------- rustning ---------- */
const SLOTS=[['huv','Huvud',15,1,1,1],['axl','Axlar',15,.7,.6,.6],['bro','Bröst',30,1.3,2,1.4],['han','Händer',10,.6,.5,.5],['ben','Ben',20,1.1,1.5,1.1],['fot','Fötter',10,.7,.6,.6]];
const AMAT=[['Tyg',1,0],['Läder',1,0],['Ringbrynje',10,1],['Fjäll',10,1],['Plåt',15,1],['Svartståls',20,1],['Drakskinns',26,0],['Drakfjälls',33,1]];
const AW={soft:{huv:'mössa',axl:'vaddar',bro:'jacka',han:'handskar',ben:'byxor',fot:'skor'},hard:{huv:'hjälm',axl:'axelskydd',bro:'harnesk',han:'handskar',ben:'benskydd',fot:'stövlar'}};
const ABLK=[1,2,4,5,6,8,10,13],AWT=[0,1,2,2,3,3,2,3],ASTR=[0,5,15,28,42,58,75,95],APR=[5,25,70,160,320,560,900,1400];
AMAT.forEach(([p,lv,hard],i)=>SLOTS.forEach(([s,,,bm,wm,pm])=>addItem({id:`a_${s}_${i}`,cat:'armor',slot:s,n:p+AW[hard?'hard':'soft'][s],blk:Math.max(1,Math.round(ABLK[i]*bm)),wt:Math.round(AWT[i]*wm),req:{lv,str:ASTR[i]},bon:{},price:Math.round(APR[i]*pm),tier:i})));

/* ---------- accessoarer ---------- */
const ACCS=[['man','Mantel'],['hal','Halsband'],['rin','Ring'],['arm','Armband'],['amu','Amulett'],['orn','Ornament']];
[['man','Felsydd pälsmantel',1,{hal:1},1,20],['man','Pälsmantel',4,{hal:3},1,90],['man','Ylleburnus',8,{uth:4,hal:2},1,240],['man','Krigarmantel',14,{str:4,hal:3},2,600],['man','Purpurmantel',22,{strP:5,halP:3},2,1500],['man','Drakskinnsmantel',30,{hal:7,str:5,und:3},2,3200],
 ['hal','Benhalsband',1,{tur:2},0,25],['hal','Silverhalsband',5,{ini:3},0,140],['hal','Marschtrumma',10,{led:10,ini:2},0,380],['hal','Drakpendant',15,{und:4,ini:3},0,800],['hal','Guldkedja',25,{undP:4,iniP:3},0,2200],
 ['rin','Träring',1,{str:1},0,25],['rin','Silverring',6,{str:3},0,180],['rin','Virtuosring',14,{skP:3},0,700],['rin','Drakring',24,{critCh:1,str:4},0,2000],['rin','Kejsarring',34,{critMax:2,str:6},0,4500],
 ['arm','Läderband',2,{und:2},0,40],['arm','Silverkedja',10,{und:4},0,400],['arm','Väpnarhandske',16,{sk:4,str:2},0,900],['arm','Guldarmring',28,{iniP:4,undP:2},0,2600],
 ['amu','Björklöv',4,{inlP:5},0,120],['amu','Trollamulett',12,{hal:5,str:2},0,600],['amu','Silvermynt',18,{tur:5,dis:5},0,1100],['amu','Dräparens amulett',26,{critDmg:5,strP:4},0,2800],['amu','Ädelstensamulett',36,{allP:4},0,6000],
 ['orn','Kaninfot',3,{tur:3},0,70],['orn','Hajtand',9,{str:3,critCh:.5},0,320],['orn','Guldkrona',16,{led:12,pro:6},0,900],['orn','Silverruna',22,{undP:5},0,1800],['orn','Gyllene fågel',30,{strP:5,halP:5},0,3800]
].forEach(([s,n,lv,bon,wt,price],i)=>addItem({id:`x_${i}`,cat:'acc',slot:s,n,req:{lv},bon,wt,price}));

/* ---------- mixturer ---------- */
[['Styrkedryck',1,{str:5},30,40],['Tålamodets dryck',1,{undP:5},30,40],['Blodsdryck',1,{halP:8},30,45],['Upplysande brygd',2,{xpP:20},60,90],['Kvicksilver',3,{ini:8},30,80],['Bärsärkardryck',6,{strP:10,undP:-10},30,150],['Kaptensgrog',8,{led:15},45,120],['Narrens dryck',8,{pro:15},45,120],['Marathonessens',10,{uthP:20},30,200],['Cyklopstyrka',14,{strP:10},30,320],['Gyllene dryck',18,{critCh:2},30,450],['Drakens vishet',22,{skP:6},30,700],['Svart drakessens',30,{allP:5},30,1400]
].forEach(([n,lv,bon,min,price],i)=>addItem({id:`m_${i}`,cat:'mix',n,req:{lv},bon,dur:min,price}));

/* ---------- material ---------- */
const MATS=[['granatra','Granträ','Trä',40],['ektra','Ekträ','Trä',150],['valnot','Svart valnöt','Trä',500],['jarn','Järn','Metall',40],['stal','Stål','Metall',150],['alvsilver','Alvsilver','Metall',500],['pals','Päls','Textil',40],['lader','Läder','Textil',150],['siden','Siden','Textil',500],['blodort','Blodört','Vätska',40],['eldsav','Eldsav','Vätska',150],['guld','Flytande guld','Vätska',500],
 ['drakfjall','Drakfjäll','Drakar',0],['drakben','Drakben','Drakar',0],['drakklo','Drakklo','Drakar',0],['draktand','Draktand','Drakar',0],['drakoga','Draköga','Drakar',0],
 ['adamant','Adamantium','Exotiskt',1000],['mammut','Mammutpäls','Exotiskt',1000],['entra','Entträ','Exotiskt',1050],['ros','Förstenad ros','Exotiskt',950],['pegasus','Pegasusfjäder','Exotiskt',1025],['okenlader','Ökenläder','Exotiskt',1010],
 ['minne','Minnesfragment','Unikt',0],['cyklop','Cyklopöga','Unikt',0],['njure','Okänd njure','Unikt',0],['andestoft','Andestoft','Unikt',0],
 ['g_rubin','Rubin','Ädelsten',0],['g_opal','Opal','Ädelsten',0],['g_onyx','Onyx','Ädelsten',0],['g_smaragd','Smaragd','Ädelsten',0],['g_topas','Topas','Ädelsten',0],['g_safir','Safir','Ädelsten',0],
 ['e_rubin','Excellent rubin','Ädelsten',0],['e_opal','Excellent opal','Ädelsten',0],['e_onyx','Excellent onyx','Ädelsten',0],['e_smaragd','Excellent smaragd','Ädelsten',0],['e_topas','Excellent topas','Ädelsten',0],['e_safir','Excellent safir','Ädelsten',0]];
const MAT=Object.fromEntries(MATS.map(([id,n,t,p])=>[id,{id,n,t,p}]));

/* ---------- besvärjelser ---------- */
const GEMS={rubin:'Rubin',safir:'Safir',topas:'Topas',smaragd:'Smaragd',opal:'Opal',onyx:'Onyx'};
const TIERS=[['fragment',1,'fragment'],['opak',10,'Opak'],['normal',20,''],['excellent',35,'Excellent']];
// [gem, tier, variant, bonus]
const ENCH_T=[
 ['onyx',0,'Elegant',{uth:3}],['onyx',0,'Kraftfull',{abs:1}],['onyx',1,'Balanserad',{uth:3,maxd:1}],['onyx',1,'Kraftfull',{uth:3,abs:1}],['onyx',1,'Elegant',{uth:5}],['onyx',2,'Balanserad',{uth:5,maxd:1}],['onyx',2,'Kraftfull',{abs:2}],['onyx',2,'Elegant',{uth:7}],['onyx',3,'Balanserad',{maxd:2}],['onyx',3,'Kraftfull',{abs:3}],['onyx',3,'Elegant',{uth:10}],
 ['rubin',0,'Kraftfull',{parP:-5,critMax:1}],['rubin',0,'Elegant',{critCh:1}],['rubin',1,'Balanserad',{uthP:-5,critCh:1,critMax:1}],['rubin',1,'Kraftfull',{parP:-5,critMax:1}],['rubin',1,'Elegant',{critCh:2}],['rubin',2,'Balanserad',{critCh:1,critMax:1}],['rubin',2,'Kraftfull',{parP:-5,critMax:2}],['rubin',2,'Elegant',{critCh:3}],['rubin',3,'Balanserad',{critCh:2,critMax:2}],['rubin',3,'Kraftfull',{parP:-5,critCh:1,critMax:3}],['rubin',3,'Elegant',{critCh:3,critMax:1}],
 ['opal',0,'Kraftfull',{wt:-1}],['opal',0,'Elegant',{str:3}],['opal',1,'Kraftfull',{und:1,wt:-1}],['opal',1,'Balanserad',{str:3,wt:-1}],['opal',1,'Elegant',{str:5}],['opal',2,'Balanserad',{str:5,wt:-1}],['opal',2,'Kraftfull',{und:2,wt:-1}],['opal',2,'Elegant',{str:7}],['opal',3,'Balanserad',{str:7,wt:-1}],['opal',3,'Kraftfull',{wt:-2}],['opal',3,'Elegant',{str:10}],
 ['smaragd',0,'Kraftfull',{ini:2}],['smaragd',0,'Elegant',{fum:-1}],['smaragd',1,'Balanserad',{mind:1}],['smaragd',1,'Elegant',{fum:-2}],['smaragd',1,'Kraftfull',{ini:3}],['smaragd',2,'Balanserad',{mind:2}],['smaragd',2,'Kraftfull',{ini:5}],['smaragd',2,'Elegant',{fum:-3}],['smaragd',3,'Balanserad',{mind:3}],['smaragd',3,'Kraftfull',{ini:9}],['smaragd',3,'Elegant',{fum:-4}],
 ['topas',0,'Kraftfull',{brk:4}],['topas',0,'Elegant',{und:2}],['topas',1,'Kraftfull',{brk:6}],['topas',1,'Elegant',{und:3}],['topas',1,'Balanserad',{und:2,brk:4}],['topas',2,'Balanserad',{und:3,brk:6}],['topas',2,'Kraftfull',{brk:8}],['topas',2,'Elegant',{und:5}],['topas',3,'Balanserad',{und:5,brk:8}],['topas',3,'Kraftfull',{brk:12}],['topas',3,'Elegant',{und:9}],
 ['safir',0,'Elegant',{hal:3}],['safir',0,'Kraftfull',{critDmg:3}],['safir',1,'Kraftfull',{critDmg:5}],['safir',1,'Elegant',{hal:5}],['safir',1,'Balanserad',{hal:3,critDmg:3}],['safir',2,'Balanserad',{hal:4,critDmg:4}],['safir',2,'Kraftfull',{critDmg:7}],['safir',2,'Elegant',{hal:7}],['safir',3,'Balanserad',{hal:7,critDmg:7}],['safir',3,'Kraftfull',{critDmg:10}],['safir',3,'Elegant',{hal:10}]];
const ENCH=ENCH_T.map(([g,t,v,bon],i)=>{const tn=TIERS[t];const n=t===0?`${v==='Kraftfull'?'Kraftfullt':v==='Elegant'?'Elegant':'Balanserat'} ${GEMS[g].toLowerCase()}fragment`:`${v} ${tn[2]?tn[2].toLowerCase()+' ':''}${GEMS[g].toLowerCase()}`;
 return addItem({id:`e_${i}`,cat:'ench',gem:g,tier:t,n:n[0].toUpperCase()+n.slice(1),req:{lv:tn[1]},bon,price:t===0?60:t===1?220:0})});

/* ---------- recept (verkstad) ---------- */
const JOBS=[['alk','Alkemi'],['for','Föremålssmide'],['rus','Rustningssmide'],['vap','Vapensmide']];
const JOBXP=[0,300,900,2000,4000,7000,11000,16000,23000];
const RECIPES=[];
const rec=(job,lv,out,rounds,mats,extra={})=>RECIPES.push({job,lv,out,rounds,mats,...extra});
// alkemi
[['m_0',1,40,{blodort:3}],['m_1',1,40,{blodort:3}],['m_2',1,40,{blodort:3}],['m_3',1,75,{eldsav:1}],['m_4',2,100,{blodort:1,eldsav:1}],['m_5',2,125,{eldsav:1}],['m_6',3,75,{eldsav:1}],['m_7',3,75,{eldsav:1}],['m_8',3,75,{blodort:3}],['m_9',5,200,{cyklop:1,lader:1}],['m_10',5,150,{guld:1}],['m_11',6,200,{drakklo:2,drakfjall:2}],['m_12',8,325,{drakoga:1,draktand:1}]].forEach(([o,lv,r,m])=>rec('alk',lv,o,r,m));
// material-uppgradering (rustningssmide)
[['ektra','granatra'],['stal','jarn'],['lader','pals'],['eldsav','blodort']].forEach(([o,i])=>rec('rus',2,'mat:'+o,15,{[i]:3}));
[['valnot','ektra'],['alvsilver','stal'],['siden','lader'],['guld','eldsav']].forEach(([o,i])=>rec('rus',4,'mat:'+o,25,{[i]:3}));
rec('rus',2,'mat:minne',125,{minne:10});
// rustning
AMAT.forEach(([p,lv],i)=>{const jl=Math.min(9,1+i);const m=i<2?{pals:1+i}:i<4?{jarn:2,lader:1}:i<6?{stal:2,alvsilver:1}:{drakfjall:2,drakben:1};SLOTS.forEach(([s])=>rec('rus',jl,`a_${s}_${i}`,Math.round(20+i*40),m))});
// föremål
Object.values(ITEMS).filter(x=>x.cat==='acc').forEach(x=>{const jl=Math.min(8,1+Math.floor(x.req.lv/4));const m=x.req.lv<8?{pals:1,granatra:1}:x.req.lv<16?{lader:2,eldsav:1}:x.req.lv<26?{siden:1,guld:1}:{drakfjall:2,drakklo:1};rec('for',jl,x.id,Math.round(25+x.req.lv*18),m)});
// vapen
Object.values(ITEMS).filter(x=>x.cat==='weapon'&&x.tier>=1&&x.tier<=8).forEach(x=>{const i=x.tier;const jl=Math.min(9,i+1);const m=i<3?{jarn:2,granatra:1}:i<5?{stal:2,ektra:1}:i<7?{alvsilver:1,valnot:1}:{drakben:2,drakklo:1};rec('vap',jl,x.id,Math.round(30+i*50),m)});
Object.values(ITEMS).filter(x=>x.cat==='shield'&&x.tier<=8).forEach(x=>{const i=x.tier;rec('vap',Math.min(9,i+1),x.id,Math.round(30+i*45),i<3?{granatra:2,jarn:1}:i<6?{ektra:2,stal:1}:{valnot:1,alvsilver:1,drakfjall:1})});
// besvärjelser av ädelstenar
ENCH.filter(e=>e.tier>=2).forEach(e=>rec('vap',e.tier===2?5:8,e.id,e.tier===2?100:175,{[(e.tier===3?'e_':'g_')+e.gem]:1}));

/* ---------- köpmän ---------- */
const MERCHANTS=[
 {id:'torv',n:'Torvald Städhammare',t:'Torvald har marknadens största utbud av vapen, rustningar, föremål och mixturer. Han säljer till alla raser och grader, så länge mynten klingar.',races:null,rep:null,stock:x=>x.cat!=='ench'&&(x.tier==null||x.tier<=5)&&!(x.cat==='acc'&&x.req.lv>18)&&!(x.cat==='mix'&&x.req.lv>14)||x.cat==='ench'&&x.tier<=1},
 {id:'eler',n:'Elerin Lövsång',t:'En skogsalv som säljer alvsmidda vapen och rustningar av hög kvalitet. Hon litar bara på alver, människor och dvärgar.',races:['alv','man','dva'],rep:null,stock:x=>(x.cat==='weapon'&&['sva','sti','sta'].includes(x.type)&&x.tier>=4&&x.tier<=8)||(x.cat==='shield'&&x.tier>=4&&x.tier<=8)||(x.cat==='armor'&&x.tier>=4&&x.tier<=6)},
 {id:'grus',n:'Grusk Benbrytare',t:'En ork med ett förflutet i slavhandeln. Han gör bara affärer med svartblod: gobliner, orker och troll.',races:['gob','ork','tro'],rep:null,stock:x=>(x.cat==='weapon'&&['yxa','ham','kat'].includes(x.type)&&x.tier>=4&&x.tier<=8)||(x.cat==='armor'&&x.tier>=4&&x.tier<=6)},
 {id:'ssar',n:'Ssarik Glödtunga',t:'Ssarik säljer exotiska vapen och rustningar till ödlemän och odöda.',races:['odl','odo'],rep:null,stock:x=>(x.cat==='weapon'&&x.tier>=4&&x.tier<=8&&x.two)||(x.cat==='armor'&&x.tier>=4&&x.tier<=7)},
 {id:'mast',n:'Mästersmeden Kvirr',t:'En goblin som fått titeln mästersmed av kejsaren själv. Här finns stadens finaste vapen och rustningar, för den som har råd.',races:null,rep:null,stock:x=>(x.cat==='weapon'||x.cat==='shield')&&x.tier>=7||(x.cat==='armor'&&x.tier>=6)},
 {id:'livi',n:'Adelsdamen Livia',t:'Livia handlar bara med gladiatorer som har gott rykte. Hennes smycken är eftertraktade.',races:null,rep:'pos',need:'kopman',stock:x=>x.cat==='acc'&&x.req.lv>=14},
 {id:'mort',n:'Gravgrävaren Morte',t:'Morte dyker upp när mörkret faller och handlar bara med gladiatorer som har dåligt rykte.',races:null,rep:'neg',need:'kopman',night:1,stock:x=>(x.cat==='mix'&&x.req.lv>=8)||(x.cat==='acc'&&x.req.lv>=10&&x.req.lv<=26)},
 {id:'ylva',n:'Ylva Vägfarare',t:'En resande köpkvinna som kommer till staden med jämna mellanrum. Hon säljer exotiska material och sällsynta mixturer, och varje gladiator får bara köpa ett fåtal varor per besök.',races:null,rep:null,travel:1,stock:x=>x.cat==='mix'&&x.req.lv>=10}];

/* ---------- bestar ---------- */
// [namn, grad, mynt, ep, loot, utseende]
const BEASTS=[['Ung tiger',4,3,30,['pals','blodort'],'cat'],['Brådmogen goblin',5,3,30,['jarn'],'gob'],['Desertör',5,3,30,['blodort'],'man'],['Vildhund',6,3,30,['pals','granatra'],'cat'],['Goblin',7,3,30,['jarn','granatra'],'gob'],['Enhörningsföl',7,3,30,['jarn'],'horn'],['Vildsvin',8,3,40,['pals','blodort'],'boar'],['Skogstroll',9,3,30,['jarn','ektra','granatra'],'troll'],['Sandvirvel',10,3,30,['eldsav'],'spirit'],['Drakorm',10,6,50,['drakfjall'],'drake'],
 ['Grottbjörn',11,5,30,['lader','pals'],'bear'],['Tiger',12,5,40,['pals','blodort'],'cat'],['Erfaren goblin',13,5,40,['stal','jarn','blodort'],'gob'],['Harpya',14,5,40,['ektra','eldsav','granatra'],'bird'],['Rasande svartalv',15,5,40,['alvsilver'],'man'],['Drakyngling',15,8,60,['drakfjall'],'drake'],['Ond ande',15,2,15,['andestoft'],'spirit'],['Skogsrå',16,5,40,['valnot'],'spirit'],['Drakpräst',16,5,40,['guld','drakfjall'],'man'],['Stridselefant',17,5,35,[],'boar'],
 ['Sabeltandad tiger',18,6,50,['pals','lader'],'cat'],['Liten trehörning',18,5,45,['stal','ektra'],'horn'],['Goblinsk jägare',19,6,50,['jarn','blodort'],'gob'],['Smådjävul',20,6,50,['siden','blodort'],'spirit'],['Lindorm',20,9,65,['drakfjall'],'drake'],['Cyklop',22,6,40,['jarn','cyklop'],'troll'],['Röd drake',23,8,60,['drakfjall','drakklo','drakben'],'drake'],['Totemtroll',23,6,50,['ektra','valnot'],'troll'],['Silverbjörn',25,6,55,['siden','valnot','alvsilver'],'bear'],['Kättare',26,8,60,['blodort','alvsilver'],'man'],
 ['Blå drake',28,8,70,['drakben','drakklo','drakfjall','njure'],'drake'],['Trehövdad hydra',28,8,60,['njure','granatra','eldsav'],'drake'],['Monstruös noshörning',30,8,65,['lader','njure','stal'],'horn'],['Jätteskalbagge',31,9,70,['valnot','eldsav','njure'],'bug'],['Havsjätte',32,8,65,['jarn','njure','blodort'],'troll'],['Gul drake',33,9,75,['draktand','drakben','drakklo','drakfjall','njure'],'drake'],['Helvetesspindel',34,8,70,['blodort','njure','siden','guld'],'bug'],['Ent',35,9,75,['granatra','njure','valnot','entra'],'troll'],['Drakfanatiker',36,8,75,['njure','draktand','okenlader'],'man'],['Grön drake',38,9,80,['njure','drakoga','draktand','drakben'],'drake'],
 ['Svart drake',43,9,80,['drakoga','drakben','drakklo','drakfjall','njure'],'drake'],['Banshee',45,10,80,['njure','minne'],'spirit'],['Nattvandrare',45,10,80,['njure','minne'],'spirit'],['Draug',45,10,80,['njure','minne'],'man'],['Dödsmal',45,10,80,['njure','minne'],'bug']
].map(([n,lv,g,xp,loot,look],i)=>({id:'b'+i,n,lv,g,xp,loot,look}));
const SCHOOL=[['Halvsvulten råtta',1],['Ilsken gås',1],['Vilsen bonde',1],['Hungrig varg',2],['Ung tiger',2],['Brådmogen goblin',2],['Desertör',3],['Vildhund',3],['Goblin',3],['Gammal arenaveteran',3]];

/* ---------- äventyr ---------- */
const BOTS=[['Sköldbäraren','tank','Bär stor sköld, provocerar och tål mycket.'],['Bärsärken','dps','Tvåhandsyxa och mycket styrka.'],['Fältskären','heal','Läker laget lite varje runda.'],['Spjutkastaren','dps2','Snabb, högt initiativ och spjut.'],['Härföraren','lead','Högt ledarskap som stärker laget.'],['Dueller','duel','Två svärd och god parering.']];
const ADVENTURES=[
 {id:'jakt',n:'Tränarens monsterjakt',lo:10,hi:25,bots:2,t:'Tränaren Brutus tar gärna med sig nya gladiatorer på jakt i stadens utmarker. Du väljer två legosoldater som följer med dig.',lv:[['Desertörskara',12,3,'man','Lärlingskista'],['Enhörningsflock',14,3,'horn','Föremålskista'],['Fullvuxen drakorm',17,1,'drake','Vapenkista'],['Skadad trehörning',20,1,'horn','Rustningskista'],['Nykläckt dödsmal',22,2,'bug','Smaragd'],['Svartalvsjägare',25,3,'man','Svartalvspergament']]},
 {id:'berg',n:'Bergspasset',lo:20,hi:25,bots:2,t:'Kejsaren söker kämpar som rensar bergspassen norr om staden. Allt du hittar får du behålla.',lv:[['Vita stormörnar',21,3,'bird','Vit fjäder'],['Vild hästflock',22,3,'horn','Hästhov'],['Blodtörstig vargflock',23,4,'cat','Vargkranium'],['Bergshäxa',24,1,'spirit','Häxbrygd'],['Odöd skara',25,4,'man','Andeessens']]},
 {id:'isv',n:'Frostdalen',lo:26,hi:45,bots:2,t:'En frusen vildmark där bitande kyla och livsfarliga odjur väntar bakom varje driva. Här prövas både kämpen och naturen.',lv:[['Mammutflock',28,2,'horn','Mammutpäls'],['Ridande ogrer',31,3,'troll','Ryttarens lyckobringare'],['Isbjörnar',34,2,'bear','Björnöra'],['Wendigo',37,1,'spirit','Trolskt gagat'],['Yetis',40,2,'troll','Yetipäls'],['Snöjättar',43,2,'troll','Vinteryxa'],['Isdrake',46,1,'drake','Isdrakens essens']]}];

/* ---------- stadsbyggnader ---------- */
// rundor är nedskalade 1/20 jämfört med en full spelarbas
const BUILD=[
 {id:'auk',n:'Auktionshuset',t:'Innan stadens auktioner kan börja måste auktionshuset byggas klart.',lv:[null,{r:1250,m:{jarn:25,granatra:15,pals:30,blodort:30},e:'Auktionerna öppnar.'}]},
 {id:'tra',n:'Träningslokalen',t:'Under ledning av tränaren Brutus kan gladiatorer träna för erfarenhet, med en nedkylning efter varje pass.',lv:[{e:'50 EP var 12:e timme',xp:50},{r:750,m:{jarn:40,granatra:24,pals:16},e:'100 EP',xp:100},{r:1250,m:{jarn:45,granatra:27,pals:18,stal:5,ektra:3},e:'200 EP',xp:200},{r:2000,m:{jarn:50,granatra:30,pals:20,stal:10,ektra:6,lader:4},e:'300 EP',xp:300}]},
 {id:'bib',n:'Biblioteket',t:'I biblioteket kan gladiatorer studera och få statiska egenskapspoäng.',lv:[{e:'1 poäng var 144:e timme',p:1,cd:144},{r:500,m:{granatra:20,pals:20,jarn:10},e:'1 poäng var 72:a timme',p:1,cd:72},{r:750,m:{granatra:20,pals:20,jarn:20,ektra:2,lader:2,stal:2},e:'2 poäng',p:2,cd:72},{r:1250,m:{granatra:20,pals:20,jarn:20,ektra:4,lader:3,stal:3},e:'3 poäng',p:3,cd:72}]},
 {id:'hal',n:'Läkekonstens sal',t:'Läkaren Selma hjälper gladiatorer att återfå hälsan, så att de slipper sjukstugan.',lv:[{e:'25 % hälsa, 1 timmes nedkylning',pct:25,cd:60},{r:500,m:{blodort:32,granatra:16,jarn:16,pals:16},e:'50 % hälsa',pct:50,cd:60},{r:2500,m:{blodort:40,granatra:20,jarn:20,pals:20,eldsav:20,ektra:10,stal:10,lader:10},e:'50 % hälsa, 30 minuter',pct:50,cd:30}]},
 {id:'kop',n:'Två nya köpmän',t:'Bygg nya marknadsstånd så att Adelsdamen Livia och Gravgrävaren Morte kommer till staden. Krävs också för att kunna återuppstå som odöd.',lv:[null,{r:2000,m:{blodort:20,jarn:60,granatra:30,pals:20,eldsav:10,stal:15,ektra:15,lader:20},e:'Livia och Morte öppnar sina stånd.'}]},
 {id:'vag',n:'Ylvas nya vagn',t:'En ny vagn låter Ylva Vägfarare komma oftare och sälja fler varor till varje gladiator.',lv:[null,{r:2500,g:5000,m:{granatra:40,jarn:30,pals:30,ektra:20,stal:20,eldsav:10},e:'Ylva kommer 25 % oftare och säljer 3 varor i stället för 2.'}]}];

/* ---------- bedrifter ---------- */
const ACH=[
 ['first','Gladiatornovis','Deltog i sin första strid'],['firstwin','Vinnande gladiatornovis','Vann sin första strid'],['team','Lagspelsdeltagare','Deltog i sitt första lagspel'],['teamwin','Vinnande lagspelsdeltagare','Vann sitt första lagspel'],['mvp','Stridens gladiator','Utsågs till matchens gladiator'],
 ['hit35','En respektabel träff','Gjorde 35 skada eller mer i ett slag'],['hit90','Ett skräckinjagande slag','Gjorde 90 skada eller mer i ett slag'],['dodge4','Undvikande novis','Undvek mer än 4 attacker i en strid'],['dodge12','Undvikande mästare','Undvek mer än 12 attacker i en strid'],
 ['kill','Dödsängel','Skickade en annan gladiator till efterlivet'],['sick','Sjuklig närvaro','Skickade en motståndare till sjukstugan'],['sickself','Sjukling','Hamnade själv på sjukstugan'],
 ['par4','Parerande lärling','Parerade mer än 4 attacker i en strid'],['par12','Parerande mästare','Parerade mer än 12 attacker i en strid'],['blk6','Sköldlärling','Blockerade mer än 6 attacker i en strid'],['blk16','Sköldmästare','Blockerade mer än 16 attacker i en strid'],
 ['kneg5k','Knegare','Knegade mer än 5 000 rundor'],['kneg15k','Knegarkung','Knegade mer än 15 000 rundor'],['beast500','Odjursdräpare','Besegrade mer än 500 bestar'],['tour','Turneringsdeltagare','Deltog i en turnering'],['tourwin','Turneringsvinnare','Vann en turnering'],
 ['build','Byggarbetare','Bidrog till en stadsbyggnad'],['legend','Legend','Överlevde och vann en legendturnering'],['clan20','Klantrogen','Var trogen sin klan i minst 20 dagar'],
 ['gamble','Spelberoende','Vann 40 gånger i värdshusets tärningsspel'],['gambloss','Spelmissbrukare','Förlorade över 2 000 silvermynt på tärningsspel'],['haggis','Haggisfantast','Åt över 75 grythaggis på värdshuset'],['crowd','Publikfriare','Fick publiken extatisk under en strid'],['untouch','Oantastlig','Vann en strid utan att ta någon skada'],['bio','Författare','Skrev en välskriven biografi'],
 ['work1k','Verkstadsnovis','Spenderade minst 1 000 rundor i verkstaden'],['work10k','Verkstadsmästare','Spenderade minst 10 000 rundor i verkstaden'],['team50','Lagspelsnovis','Deltog i minst 50 lagspel'],['team150','Lagspelslärling','Deltog i minst 150 lagspel'],
 ['g4','Lärling','Nådde grad 4'],['g10','Gladiator','Nådde grad 10'],['g15','Mästare','Nådde grad 15'],['g20','Gladiatormästare','Nådde grad 20'],['g26','Ärelös','Nådde grad 26'],['g35','Erfaren ärelös','Nådde grad 35'],['g45','Veteran','Nådde grad 45'],
 ['prov25','Narr','Var provokatör i minst 25 strider (+1 hälsa)',{hal:1}],['prov75','Gycklare','Var provokatör i minst 75 strider (+2 hälsa)',{hal:2}],['dmg25','Skadenovis','Var skadegörare i minst 25 strider (+1 styrka)',{str:1}],['dmg75','Skadelärling','Var skadegörare i minst 75 strider (+2 styrka)',{str:2}],['lead25','Ledarnovis','Var ledare i minst 25 strider (+1 initiativ)',{ini:1}],['lead75','Ledarlärling','Var ledare i minst 75 strider (+2 initiativ)',{ini:2}]
].map(([id,n,t,bon])=>({id,n,t,bon}));

const NPCN=['Grimbold','Sigrun','Vax','Odda','Kael','Brann','Ysolde','Torva','Mårk','Ilse','Garr','Fenna','Drask','Halvar','Nyx','Rudo','Esk','Velka','Borg','Ivra','Tjodolf','Ragna','Skrymer','Lute','Hrodna','Vigge','Torgil','Sabra','Kaelix','Zoran','Ulva','Brisk'];
const NPCE=['den Grymme','Järnhand','Skallkrossaren','från Kärret','den Tyste','Blodtand','Ärrögat','den Snabbe','Stenhud','Askvandraren','Benbrytaren','Korpvän','Svärdsdansaren','Sandbiten'];
// Klanvidunder (klanens sida Vidunder och server/klan.js).
const CMON=[{n:'Skogstroll',lo:4,hi:20,tries:20,m:5,ret:'Dagligen'},{n:'Grottbjörn',lo:8,hi:25,tries:20,m:6,ret:'Dagligen'},{n:'Trehövdad hydra',lo:15,hi:40,tries:15,m:7,ret:'Varannan dag'},{n:'Havsjätte',lo:20,hi:45,tries:12,m:8,ret:'Varannan dag'},{n:'Ent',lo:25,hi:60,tries:10,m:9,ret:'Varannan dag'},{n:'Svart drake',lo:35,hi:60,tries:5,m:11,ret:'Veckovis'}];
const CLANS=[{id:'jarn',n:'Järnbrödraskapet',m:'Ingen faller ensam.'},{id:'korp',n:'Korpens skugga',m:'Vi ser allt.'},{id:'blod',n:'Blodsanden',m:'Sanden törstar.'},{id:'guld',n:'Guldtandsgillet',m:'Allt har ett pris.'},{id:'ask',n:'Askans barn',m:'Ur askan, till sanden.'}];
const TITLES=[[1,'Novis'],[4,'Lärling'],[10,'Gladiator'],[15,'Mästare'],[20,'Gladiatormästare'],[26,'Ärelös'],[35,'Erfaren ärelös'],[45,'Veteran']];
const PRIM=[['nor','Normal'],['off','Offensiv'],['def','Defensiv'],['ber','Bärsärk']],SEC=[['nor','Normala attacker'],['tun','Tunga attacker'],['lat','Lätta attacker']];
const ROLES=[['','Ingen roll'],['prov','Provokatör'],['lead','Ledare'],['dmg','Skadegörare']];

/* ---------- följeslagare ---------- */
// hp, skada, handlingschans, chans att ta slag åt ägaren, specialförmåga
const PETS=[
 {id:'korp',n:'Korp',lv:1,price:80,hp:14,d:[1,3],act:.75,taunt:.08,sp:'Hackar mot ögonen: fienden missar 8 % oftare.',ab:'eyes'},
 {id:'varg',n:'Varg',lv:4,price:260,hp:30,d:[2,6],act:.7,taunt:.18,sp:'Snabb och lojal. Biter ofta.',ab:'bite'},
 {id:'bjorn',n:'Grottbjörn',lv:10,price:900,hp:50,d:[4,10],act:.45,taunt:.2,sp:'Kastar sig emellan och tar slag åt dig.',ab:'tank'},
 {id:'sala',n:'Eldsalamander',lv:15,price:1600,hp:45,d:[3,8],act:.6,taunt:.15,sp:'Bränner fienden 3 skada per runda i två rundor.',ab:'burn'},
 {id:'gryf',n:'Gripunge',lv:22,price:3200,hp:60,d:[6,12],act:.65,taunt:.15,sp:'Störtdyker och kan anfalla två gånger.',ab:'dive'},
 {id:'drake',n:'Ung drake',lv:30,price:6500,hp:90,d:[8,16],act:.5,taunt:.25,sp:'Andas eld över fienden var tredje runda.',ab:'fire'}];
const petStats=p=>{const d=PETS.find(x=>x.id===p.kind),m=1+.1*(p.lvl-1);return{...d,max:Math.round(d.hp*(1+.12*(p.lvl-1))),d:[Math.round(d.d[0]*m),Math.round(d.d[1]*m)],name:p.name||d.n}};

/* ---------- Kejsarens förråd: legendföremål ----------
   Tas ut med poletter som legendens vinnare får (server/turnering.js). Bundna till
   gladiatorn: de kan inte säljas, auktioneras eller läggas i klanens förråd.
   Ungefär som de näst bästa vanliga föremålen i spelet, men redan från grad 20. */
const LEGEND_TOK={a:6,x:1,w:2}; // per vunnen legendturnering: hel rustning, ett föremål, två enhandsvapen (eller ett tvåhandsvapen)
const LEGN={sva:['Solklingan','Solbranden'],yxa:['Blodyxan','Blodklyven'],ham:['Åskhammaren','Åsksläggan'],sta:[null,'Vindstaven'],sti:['Ödesspjutet','Ödeslansen'],kat:['Ormgisslet','Ormslagan']};
const LEGB={sva:{sva:6,und:4,critCh:1},yxa:{yxa:6,str:5,critDmg:6},ham:{ham:6,str:5,hal:4},sta:{sta:6,und:6,ini:4},sti:{sti:6,ini:6,critCh:1},kat:{kat:6,ini:4,tur:4}};
WTYPES.forEach(t=>[0,1].forEach(two=>{const n=(LEGN[t]||[])[two];if(!n)return;const base=ITEMS[`w_${t}_${two}_8`];if(!base)return;
 const d=[Math.round(base.d[0]*1.15),Math.round(base.d[1]*1.15)];
 addItem({...base,id:`L_w_${t}_${two}`,n,d,pot:Math.round(base.pot*1.15),brk:Math.round(base.brk*1.3),req:{lv:20,str:Math.round(WSTR[7]*(two?1.25:1)*(t==='sta'?.6:1)),sk:WSK[7]},
  bon:{...LEGB[t],...(base.bon&&base.bon.und&&t==='sta'?{und:(LEGB.sta.und)+base.bon.und}:{})},price:0,tier:null,legend:true,
  desc:`Ett legendvapen ur Kejsarens förråd. ${(WKIND[t]||[])[two]||''} Bundet till den som tog ut det.`}),0}));
addItem({id:'L_s',cat:'shield',n:'Kejsarinnans sköld',abs:18,brk:170,wt:7,req:{lv:20,str:72,sk:74},bon:{und:4,hal:4},price:0,slots:1,gems:['onyx','rubin','topas'],tier:null,legend:true,desc:'En legendsköld ur Kejsarens förråd. Bunden till den som tog ut den.'});
SLOTS.forEach(([s,,,bm,wm])=>addItem({id:`L_a_${s}`,cat:'armor',slot:s,n:'Gyllene '+AW.hard[s],blk:Math.max(1,Math.round(15*bm)),wt:Math.round(2*wm),req:{lv:20,str:58},bon:{hal:2},price:0,tier:null,legend:true,desc:'Legendrustning ur Kejsarens förråd. Bunden till den som tog ut den.'}));
[['man','Kejsarens purpur',{strP:6,halP:6,und:3}],['hal','Segerkransen',{undP:6,iniP:5}],['rin','Legendens ring',{critCh:2,critMax:2,str:6}],['arm','Gladiatorns armring',{iniP:6,undP:4,sk:4}],['amu','Ödets amulett',{allP:5}],['orn','Gyllene lagerkrans',{strP:6,halP:6}]]
 .forEach(([s,n,bon])=>addItem({id:`L_x_${s}`,cat:'acc',slot:s,n,req:{lv:20},bon,wt:0,price:0,legend:true,desc:'Ett legendföremål ur Kejsarens förråd. Bundet till den som tog ut det.'}));
// Kostnad i poletter: rustning a, föremål x, vapen och sköld w (tvåhandsvapen kostar två).
const legendCost=t=>t.cat==='armor'?{a:1}:t.cat==='acc'?{x:1}:t.cat==='weapon'&&t.two?{w:2}:{w:1};

// ---- engine.js ----
/* ===================== HARENA – regler och stridsmotor ===================== */
/* ---------- slump och tid ----------
   All slump i motorn går via rand(). Normalt är det Math.random, men en strid kan
   köras med en seedad generator (mulberry32) så att samma seed alltid ger samma
   strid. Klockan kan också låsas, så att ålder och mixturer räknas likadant. */
let RNG=Math.random,CLOCK=null;
const rand=()=>RNG(),now=()=>CLOCK==null?Date.now():CLOCK;
function mulberry32(seed){let a=seed>>>0;return function(){a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
// Kör fn med en viss slumpgenerator (och eventuellt fast klocka). Återställer efteråt.
function withRng(rng,fn,at){const r0=RNG,c0=CLOCK;if(rng)RNG=typeof rng==='number'?mulberry32(rng):rng;if(at!=null)CLOCK=at;try{return fn()}finally{RNG=r0;CLOCK=c0}}
const rnd=(a,b)=>a+Math.floor(rand()*(b-a+1)),pick=a=>a[Math.floor(rand()*a.length)],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tpl=inst=>inst?ITEMS[inst.id]:null;

/* ---------- ålder ---------- */
function ageStage(c){const r=race(c.race);if(!c.born||!r.age)return 0;const d=(now()-c.born)/864e5;let s=0;r.age.forEach((t,i)=>{if(t!=null&&d>=t)s=i+1});return s}
function ageMods(c){const r=race(c.race),s=ageStage(c),o={hal:0,str:0,uth:0,ini:0,und:0,sk:0,led:0,inl:0,pro:0};for(let i=0;i<s;i++){const a=r.am[i];if(!a)continue;['hal','str','uth','ini','und','sk','led','inl','pro'].forEach((k,j)=>o[k]+=a[j])}return o}

/* ---------- utrustning ---------- */
const EQS=['main','off','huv','axl','bro','han','ben','fot','man','hal','rin','arm','amu','orn'];
function getEq(c,slot){const v=c.eq&&c.eq[slot];if(v==null)return null;if(typeof v==='object')return v;return (c.inv||[]).find(i=>i.u===v)||null}
function bonuses(c){const b={};const add=o=>{for(const k in o)b[k]=(b[k]||0)+o[k]};
 EQS.forEach(s=>{const i=getEq(c,s);if(!i)return;const t=tpl(i);if(!t)return;add(t.bon||{});(i.ench||[]).forEach(e=>add(ITEMS[e].bon))});
 (c.mix||[]).forEach(m=>{if(m.until>now())add(ITEMS[m.id].bon)});
 (c.ach||[]).forEach(a=>{const d=ACH.find(x=>x.id===a);if(d&&d.bon)add(d.bon)});
 if(c.static)add(c.static);
 return b}
const WRED=[49,76,102,127,151,175,198,222,245,269,294,319,345,372,401,432,466,503,546,597,660,746,888];
function wRed(str){let n=0;while(n<WRED.length&&str>=WRED[n])n++;return n}
function totBonus(c,r){const o={},b=c.base||{},rm=k=>1+(r.m[k]||0)/100,grp=(ks,rate)=>{ks.forEach(k=>{let src=0;ks.forEach(j=>{if(j!==k)src+=(b[j]||0)*rm(j)});const cap=(b[k]||0)*Math.min(1,rm(k));o[k]=Math.min(cap,src*rate)})};
 grp(['hal','str','uth'],r.id==='gob'?.0425:.02);grp(['ini','und',...SKILLS.map(x=>x[0])],.04);return o}
function brkOf(k,t){if(!t||!t.brk)return t?t.brk||0:0;const sk=t.cat==='shield'?k.e.sko:k.e[t.type]||0,req=(t.req&&t.req.sk)||0;if(!req)return t.brk;return Math.round(t.brk*(1+clamp(.15*(sk/req-1),0,1)))}
function calc(c){
 const r=race(c.race),b=bonuses(c),ag=ageMods(c),form=c.form==null?100:c.form,fm=.75+.25*form/100,e={};
 const TB=totBonus(c,r);
 ALLK.forEach(k=>{const isSk=SKILLS.some(s=>s[0]===k);let v=(c.base[k]||0)*(1+(r.m[k]||0)/100)+(TB[k]||0);
  v*=1+((isSk?ag.sk:(ag[k]||0)))/100;if(['hal','str','uth','ini','und'].includes(k)||isSk)v*=fm;
  v+=(b[k]||0)+(isSk&&k!=='sko'?(b.sk||0):0)+(k==='sko'?(b.sk||0):0);
  v*=1+((b[k+'P']||0)+(isSk?(b.skP||0):0)+(b.allP||0))/100;e[k]=Math.max(0,Math.round(v))});
 if(r.id==='odl')e.inl=0;
 const main=tpl(getEq(c,'main'))||ITEMS.w_fist,offI=getEq(c,'off'),off=main.two?null:tpl(offI);
 let wt=r.w;EQS.forEach(s=>{const t=tpl(getEq(c,s));if(t&&t.wt)wt+=t.wt});wt+=(b.wt||0);wt=Math.max(0,wt-wRed(e.str));
 const armor={};SLOTS.forEach(([s])=>{const t=tpl(getEq(c,s));armor[s]=t?t.blk:0});
 const kpRaw=Math.round(e.hal);/* KP = hälsan efter rasens bonus (december 2026) */const kpCap=Math.round(5.5*Math.max(e.str,6));
 return{e,b,r,main,off,wt,wpen:Math.max(0,wt-18)/100,armor,kp:Math.min(kpRaw,kpCap),kpRaw,kpCap,
  rounds:Math.max(2,Math.round(.8*Math.pow(e.uth,.7))),tidMax:100+Math.round(e.uth*.5),
  critCh:Math.max(0,Math.min(r.pt[1]+18,r.pt[0]+e.tur*.16/(1+e.tur/250))+(b.critCh||0)+(main.crit?main.crit.ch:0)),
  critMax:Math.max(0,r.pt[1]+(b.critMax||0)+(main.crit?main.crit.max:0)+18),critDmg:(main.crit?main.crit.dmg:0)*100+(b.critDmg||0)+(r.id==='ork'?7:0),
  fum:clamp(5-e.dis*.05+(b.fum||0),.3,7),abs:(r.id==='dva'?1+Math.floor(c.lvl/10):0),ini:e.ini*(1-Math.max(0,wt-18)/100*.8),xpP:(b.xpP||0)}}

/* ---------- strid ---------- */
const PARTS={huv:['huvud','bakhuvud','panna','käke'],axl:['axel','skuldra'],bro:['bröstkorg','mage','revben','sida'],han:['handled','hand','underarm'],ben:['lår','knä','smalben','höft'],fot:['fot','vrist']};
const LOCW=SLOTS.map(s=>[s[0],s[2]]);
function hitLoc(){let x=rand()*100;for(const [s,w] of LOCW){if((x-=w)<0)return s}return 'bro'}
const SEVW=q=>q<.08?'skadas lätt':q<.16?'skadas':q<.28?'skadas allvarligt':'skadas svårt';
function mkF(c,side,opt={}){
 const k=calc(c),tac=opt.tac||c.tac||{p:'nor',s:'nor'};const ft={name:c.name,side,isP:!!opt.isP,race:c.race,lvl:c.lvl,k,
  hp:opt.hp!=null?Math.min(opt.hp,k.kp):k.kp,max:k.kp,tac,give:opt.give!=null?opt.give:.15,maxR:opt.maxR||k.rounds,role:opt.role||'',heal:opt.heal||0,
  main:{t:k.main,brk:brkOf(k,k.main)+(k.b.brk||0),dead:false},off:k.off?{t:k.off,brk:brkOf(k,k.off)+(k.off.cat==='shield'?(k.b.brk||0):0),dead:false}:null,
  st:{dodge:0,par:0,blk:0,dd:0,dt:0,maxhit:0,hits:0},out:null,fav:20,pet:opt.pet?(()=>{const ps=petStats(opt.pet);return{...ps,hp:ps.max,kind:opt.pet.kind,acted:0,burn:0}})():null,buff:{},sharp:0,drain:0,sand:0,fire:0,alvUp:false,eld:.2,eldN:0};
 if(opt.natural){ft.main.t=opt.natural;ft.off=null}
 return ft}
const TAC={nor:{ini:1,def:1,hit:0,pro:1},off:{ini:1.25,def:.85,hit:0,pro:1.3},def:{ini:.85,def:1.1,hit:0,pro:.7},ber:{ini:1.375,def:.7,hit:.06,pro:1.6}};
const TAC2={nor:{dmg:1,hit:0,ini:1,crit:1},tun:{dmg:1.15,hit:.07,ini:.95,crit:.75},lat:{dmg:.88,hit:-.05,ini:1.05,crit:1.15}};

function battle(A,B,opt={}){if(opt.rng||opt.now!=null)return withRng(opt.rng,()=>battleCore(A,B,opt),opt.now);return battleCore(A,B,opt)}
function battleCore(A,B,opt={}){
 const all=[...A,...B],out=[],dm=!!opt.death,watch=opt.watch||all.find(f=>f.isP)||null;let round=0;
 // Strukturerade händelser: samma fakta som rapporten, utan text. Kämpar anges med index i all.
 const evs=[],fi=f=>all.indexOf(f),ev=o=>{evs.push(o)};
 evs.push({t:'start',f:all.map((f,i)=>({i,side:f.side,name:f.name,race:f.race,lvl:f.lvl,hp:f.hp,max:f.max,main:f.main&&f.main.t?f.main.t.id:null,off:f.off&&f.off.t?f.off.t.id:null}))});
 const nm=f=>`<span class="${f.side===0?'p':'e'}">${esc(f.name)}</span>`,gen=f=>`<span class="${f.side===0?'p':'e'}">${esc(f.name)}${/[sxz]$/i.test(f.name)?'':'s'}</span>`;
 const wn=w=>`<i>${w.n.toLowerCase()}</i>`,wc=w=>`<i>${w.n[0].toUpperCase()+w.n.slice(1).toLowerCase()}</i>`;
 let buf=[],pa=null;const say=s=>buf.push(s);const flush=()=>{if(buf.length)out.push(`<p${pa!==null?` class="a${pa}"`:''}>${buf.join(' ')}</p>`);buf=[];pa=null};
 const alive=t=>t.filter(f=>!f.out);
 const fat=f=>Math.pow(clamp(round/f.maxR,0,1),1.5)*.25*(1-f.k.e.dis/(f.k.e.dis+120));
 const favL=v=>v<10?'iskall':v<30?'ljum':v<55?'varm':v<80?'het':'extatisk';
 function fav(f,n){if(f.race==='best'||f.out)return;const o=f.fav;f.fav=clamp(f.fav+n,0,100);
  if(o<55&&f.fav>=55&&!f.cheer){f.cheer=1;f.buff.dmg=1.06;say(`Publiken börjar skandera ${gen(f)} namn! ${nm(f)} växer av jublet.`)}
  if(o<85&&f.fav>=85&&!f.rose){f.rose=1;const h=Math.max(2,Math.round(f.max*.06));const h0=f.hp;f.hp=Math.min(f.max,f.hp+h);ev({t:'effect',k:'rose',f:fi(f),v:f.hp-h0,r:round});say(`En ros kastas ner på sanden till ${nm(f)}. Publikens kärlek läker ${h} KP.`)}
  if(o>=8&&f.fav<8&&!f.boo){f.boo=1;say(`Publiken buar ut ${nm(f)}.`)}}
 const petAlive=f=>f.pet&&f.pet.hp>0;
 function petAct(f){const p=f.pet;if(!petAlive(f)||p.acted||f.out)return;p.acted=1;if(rand()>p.act)return;const n2=p.ab==='dive'&&rand()<.35?2:1;
  for(let i=0;i<n2;i++){const T=target(f);if(!T)return;const pn=`<span class="${f.side===0?'p':'e'}"><i>${esc(p.name)}</i></span>`;
   const dc=clamp(T.k.e.und/(T.k.e.und+60+f.lvl*4),0,.5);if(rand()<dc){say(`${gen(f)} ${p.n.toLowerCase()} ${pn} kastar sig mot ${nm(T)}, som undviker.`);continue}
   const loc=hitLoc(),dmg=Math.max(1,rnd(...p.d)-Math.floor((T.k.armor[loc]||0)/2));T.hp=Math.max(0,T.hp-dmg);T.st.dt+=dmg;f.st.dd+=dmg;fav(f,2);
   say(`${pn} ${pick({eyes:['hackar','dyker ner mot','klöser'],bite:['biter','sliter i','hugger tänderna i'],tank:['drämmer ramen i','river'],burn:['sprutar glöd över','biter'],dive:['störtdyker mot','river med klorna i'],fire:['biter','slår svansen mot']}[p.ab])} ${nm(T)} (${dmg}).`);
   if(p.ab==='burn')T.burn=2;check(T)}}
 function petTakes(A0,T,w,hand){const p=T.pet,pn=`<span class="${T.side===0?'p':'e'}"><i>${esc(p.name)}</i></span>`;if(rand()<.2){say(`${pn} kastar sig emellan, men ${nm(A0)} missar ${p.n.toLowerCase()}.`);return}
  const dmg=Math.max(1,Math.round(dmgRoll(A0,w,false,hand)*.8));p.hp=Math.max(0,p.hp-dmg);say(`${pn} kastar sig emellan och tar smällen åt ${nm(T)} (${dmg}).${p.hp<=0?` ${pn} haltar skadad ut ur striden.`:''}`)}
 all.forEach(f=>{Object.assign(f.st,{dd:0,dt:0,maxhit:0,dodge:0,dodgeP:0,par:0,blk:0,blkP:0,miss:0,missP:0,crit:0,att:0,abs:0,hits:0});f.rs={dd:0,dt:0,max:0,dodge:0,par:0,blk:0,miss:0};
  if(!f.off&&!f.main.t.two&&f.main.t.cat==='weapon'&&f.race!=='best')f.off={t:ITEMS.w_knuck,brk:999,dead:false}});
 const lead=team=>{const ls=alive(team).map(f=>({f,l:f.k.e.led*(f.role==='lead'?1.4:1)*(f.buff.led||1)})).sort((a,b)=>b.l-a.l);team.forEach(f=>f.lb=0);if(team.length<2||!ls[0])return;const top=Math.min(20,ls[0].l/12);team.forEach(f=>{if(f!==ls[0].f)f.lb=top});if(ls[1])ls[0].f.lb=Math.min(20,ls[1].l/12)};
 const skillOf=(f,w)=>{if(!w||w.type==='none')return 8;const s=f.k.e[w.type]||0;return s*(1-f.k.wpen*.5)*(1+(f.lb||0)/100)*(f.buff.sk||1)};
 function target(f){const en=alive(f.side===0?B:A);if(!en.length)return null;if(en.length===1)return en[0];
  const w=en.map(x=>10+x.k.e.pro*TAC[x.tac.p].pro*(x.role==='prov'?1.6:1)+(opt.focus&&x.role===opt.focus[x.side]?40:0));let s=w.reduce((a,b)=>a+b,0),r=rand()*s;for(let i=0;i<en.length;i++){if((r-=w[i])<0)return en[i]}return en[0]}
 function finish(T,how){T.out=how;ev({t:'out',f:fi(T),how:how==='tired'&&dm?'down':how,r:round});
  if(how==='down'){const L=lastHit&&lastHit.A!==T?lastHit:null;say(`<span class="finb">${L?pick([`Det avgörande slaget! ${wc(L.w)} i ${gen(L.A)} hand träffar en sista gång.`,`${nm(L.A)} samlar sina sista krafter till ett förödande slag.`,`Ett sista, tungt slag från ${nm(L.A)} avgör striden.`])+' ':''}${dm?`${nm(T)} segnar ner i sanden och rör sig inte mer.`:`${nm(T)} segnar ner i sanden och orkar inte resa sig.`}</span>`)}
  if(how==='give')say(pick([`${nm(T)} kastar vapnet i sanden och ger upp.`,`${nm(T)} höjer handen och ger upp striden.`]));
  if(how==='tired'){say(dm?`${nm(T)} tappar andan helt och faller ihop. Motståndaren ger det sista slaget.`:`${nm(T)} tappar andan helt och faller ner på alla fyra. Orken är slut och striden är över.`);if(dm)T.out='down'}}
 const SEV=q=>q<.155?'mycket lätt':q<.355?'lätt':q<.455?'relativt svårt':q<.655?'svårt':q<1?'mycket svårt':'dödligt';const nat=w=>w.type==='nat'||w.type==='none';
 const PART={huv:[['huvudet','mot huvudet'],['tinningen','mot tinningen'],['käken','över käken'],['pannan','i pannan']],axl:[['axeln','i axeln'],['nyckelbenet','över nyckelbenet']],bro:[['bröstkorgen','över bröstkorgen'],['magen','i magen'],['revbenen','mellan revbenen'],['sidan','i sidan']],han:[['armen','i armen'],['handen','över handen'],['underarmen','över underarmen']],ben:[['låret','i låret'],['knät','mot knät'],['vaden','över vaden']],fot:[['foten','över foten'],['vristen','mot vristen']]};
 const VERB={yxa:['klyver','hugger i','biter sig in i'],sva:['hugger','skär','snittar'],ham:['krossar','dundrar in i','mosar'],sta:['dundrar in i','slår','drämmer till'],sti:['spetsar','genomborrar','sticker'],kat:['piskar','slår','river'],none:['slår','drämmer till','klipper till'],nat:['river','biter','klöser']};
 const verb=w=>pick(VERB[w.type]||VERB.none);
 const dh=(n,T,crit)=>`(<b class="dmg">${n}</b>)`;
 const bar=f=>{const q=Math.max(0,f.hp)/f.max,n=Math.round(q*10);return `<span class="hpb">${nm(f)} <span class="bar ${q<.25?'b1':q<.5?'b2':'b3'}">${'▰'.repeat(n)}<i>${'▱'.repeat(10-n)}</i></span> ${Math.max(0,f.hp)}/${f.max}</span>`};
 const CROWD=['Publiken vrålar!','Ett dån går genom läktarna.','Åskådarna reser sig ur bänkarna.','Någon på läktaren tappar sin vinbägare av förtjusning.','”Mer blod!” skriker publiken.','Läktarna skakar av jubel.'];
 const HURT2=[f=>`${nm(f)} vacklar till och blodet rinner fritt.`,f=>`${nm(f)} andas tungt och blod droppar ner i sanden.`,f=>`Det syns att ${nm(f)} har ont. Rörelserna blir stela.`],HURT4=[f=>`${nm(f)} står på darrande ben, blodig från topp till tå.`,f=>`${nm(f)} spottar blod och knappt orkar lyfta vapnet.`,f=>`${nm(f)} vinglar och ser ut att kunna falla när som helst.`];
 let lastHit=null,big={n:0};const ADJ={'mycket lätt':'mycket lätt','lätt':'lätt','relativt svårt':'relativt svår','svårt':'svår','mycket svårt':'mycket svår','dödligt':'dödlig'};
 const OPEN=[a=>`${a} sätter igång en attack mot`,a=>`Med ett vrål kastar sig ${a} över`,a=>`${a} väntar ut rätt ögonblick och gör sedan ett utfall mot`,a=>`Sanden sprutar när ${a} tar sats mot`,a=>`${a} rusar fram och anfaller`,a=>`Med full kraft går ${a} till angrepp mot`,a=>`${a} ser en öppning och slår mot`];
 function attack(A0,T,hand){
  const w=hand.t,S=skillOf(A0,w),req=w.req?w.req.sk:0,loc=hitLoc(),pt=pick(PART[loc]),part=pt[0],pp=pt[1];lastHit={A:A0,w};pa=A0.side;A0.st.att++;T.attd=(T.attd||0)+1;
  const intro=(A0.cont?pick([a=>`Utan att tveka fortsätter ${a} anfallet mot`,a=>`${a} kontrar direkt mot`,a=>`Med förnyad kraft attackerar ${a} igen och siktar på`]):pick(OPEN))(nm(A0))+' '+nm(T)+(w.id==='w_knuck'?' med knytnäven':w.id==='w_fist'?' med bara nävarna':'')+'.';A0.cont=1;
  const fumP=A0.k.fum+(w.id==='w_knuck'?15:0);
  if(petAlive(T)&&rand()<T.pet.taunt){say(intro);petTakes(A0,T,w,hand);return}
  if(rand()*100<fumP){A0.st.miss++;A0.rs.miss++;fav(A0,-6);ev({t:'fumble',a:fi(A0),d:fi(T),r:round});say(intro+' '+pick([`Svetten gör greppet halt och ${nm(A0)} fumlar med ${w.id==='w_knuck'?'sin knytnäve':wn(w)} mitt i hugget.`,`Publiken skrattar högt när ${nm(A0)} fumlar och nästan tappar balansen.`]));return}
  let miss=fat(A0)+(hand===A0.off&&w.id!=='w_knuck'?.12:0)+.07+.6*Math.max(0,1-S/(req*1.5+15))+A0.k.wpen*.25+TAC2[A0.tac.s].hit+TAC[A0.tac.p].hit+(A0.sand?.05:0)+(petAlive(T)&&T.pet.ab==='eyes'?.08:0);A0.sand=0;miss=clamp(miss,.02,.92);
  let mult=1,partial='';
  if(rand()<miss){A0.st.miss++;A0.rs.miss++;if(rand()<.4*clamp(S/(S+40)+A0.k.e.tur/150,.1,1)){mult=.4;partial='del';A0.st.missP++}else{fav(A0,-2);ev({t:'miss',a:fi(A0),d:fi(T),r:round});say(intro+' '+pick([`Slaget viner långt förbi ${nm(T)}.`,`${nm(A0)} missar med bred marginal.`,`Attacken träffar bara luft.`]));return}}
  let crit=!partial&&rand()*100<Math.min(A0.k.critMax,A0.k.critCh*TAC2[A0.tac.s].crit+(A0.sharp?75:0));if(A0.sharp&&!partial)A0.sharp=0;
  const scared=round===1&&A0.race==='tro'&&rand()<.65;
  if(!scared){const D=T.k.e.und*(1-fat(T)*1.5)*(1-T.k.wpen*1.6)*(1+(T.lb||0)/100)*TAC[T.tac.p].def;const dc=clamp(D/(D+S*1.8+15),0,.7);
   if(rand()<dc){T.st.dodge++;T.rs.dodge++;fav(T,4);ev({t:'dodge',a:fi(A0),d:fi(T),r:round});say(intro+' '+pick([`${nm(T)} vrider sig undan i sista stund.`,`${nm(T)} duckar smidigt och attacken går i tomma luften.`,`${nm(T)} tar ett snabbt kliv åt sidan och undviker.`])+(rand()<.2?' '+pick(['Publiken applåderar.','Ett imponerat sus går genom läktarna.']):''));
    if(T.race==='alv'&&!T.alvUp&&T.st.dodge>=(dm?4:2)){T.alvUp=true;T.buff.str=(T.buff.str||0)+Math.round(T.k.e.und*.15);say(`${nm(T)} fylls av självförtroende och slår nu hårdare!`)}
    if(T.race==='gob'&&rand()<.2){A0.sand=1;say(`${nm(T)} kastar sand i ögonen på ${nm(A0)}.`)}return}
   if(rand()<.06*dc*3){mult*=.5;partial=partial||'dodge';T.st.dodgeP++;T.st.dodge++;T.rs.dodge++}}
  else say(`${nm(T)} stelnar av skräck inför trollets väldiga gestalt och kan inte undvika.`);
  if(T.race==='gob'&&rand()<.2)A0.sand=1;
  const sh=T.off&&T.off.t.cat==='shield'&&!T.off.dead&&T.shAct>0?T.off:null;let defTxt='';
  if(sh){T.shAct--;const sk=T.k.e.sko,q=sk/Math.max(5,sh.t.req.sk||5),bq=q<1?.79*q*q*q:Math.min(.99,1-.21*Math.pow(q,-1.2)),am=1-.5*S/(S+sk+20),bw=1-Math.max(0,T.k.wt-20)*.012;
   const bc=clamp(bq*am*bw*(1-fat(T))+(T.tac.p==='def'?.12:T.tac.p==='off'?-.06:T.tac.p==='ber'?-.12:0),0,.95)*(w.kat?.75:1)*(1+(T.k.b.parP||0)/100);const raw=Math.round(dmgRoll(A0,w,crit,hand)*mult);
   if(rand()<bc){const abs=sh.t.abs*(1+.2*clamp(T.k.e.str/Math.max(1,sh.t.req.str||1)-1,0,1))+(T.k.b.abs||0),wear=Math.max(0,raw-abs);sh.brk-=wear;T.st.blk++;T.rs.blk++;A0.st.abs+=raw;fav(T,2);ev({t:'block',a:fi(A0),d:fi(T),r:round,raw,wear:Math.round(wear),broke:sh.brk<=0,crit:!!crit});
    say(intro+' '+`${nm(T)} tar emot slaget med ${wn(sh.t)}${crit?' trots en perfekt träff':''}. ${wear?`Skölden tar ${wear} i skada.`:'Skölden absorberar hela smällen.'}`);if(sh.brk<=0){sh.dead=true;say(`<b>${gen(T)} ${sh.t.n.toLowerCase()} spricker och faller i bitar!</b>`)}return}
   if(rand()<.06){mult*=.5;sh.brk-=Math.round(raw*.5);T.st.blkP++;defTxt=` ${nm(T)} får bara delvis upp skölden.`;if(sh.brk<=0)sh.dead=true}}
  else if(!crit){const offOk=T.off&&T.off.t.cat==='weapon'&&T.off.t.id!=='w_knuck'&&!T.off.dead&&T.offAct>0;const ph=offOk?'off':(!T.main.dead&&T.mainAct>0&&T.main.t.id!=='w_fist'?'main':(T.defx>0?'defx':null));
   if(ph){const hw=ph==='off'?T.off:T.main;const use=()=>{if(ph==='off')T.offAct--;else if(ph==='main')T.mainAct--;else T.defx--};
    const Sd=skillOf(T,hw.t)*(ph==='off'?.5:1);const pc=clamp(Sd/(Sd+S*1.8+10)*(1-T.k.wpen*1.2-fat(T))*TAC[T.tac.p].def,0,.6)*(1+(T.k.b.parP||0)/100);
    if(rand()<pc){use();T.st.par++;T.rs.par++;fav(T,3);const raw=Math.round(dmgRoll(A0,w,false,hand)*mult);hw.brk-=raw;A0.st.abs+=raw;ev({t:'parry',a:fi(A0),d:fi(T),r:round,raw,broke:hw.brk<=0&&hw.t.id!=='w_fist',off:ph==='off'});say(intro+' '+(nat(hw.t)?`${nm(T)} slår undan anfallet med ${wn(hw.t)}.`:pick([`${nm(T)} vrider ${wn(hw.t)} i rätt vinkel och parerar.`,`${nm(T)} möter anfallet och lyckas parera med ${wn(hw.t)}.`])+(nat(w)?'':' Stål gnistrar mot stål')+(nat(hw.t)?'':` och ${wn(hw.t)} tar ${raw} i skada.`)));
     if(hw.brk<=0&&hw.t.id!=='w_fist'){hw.dead=true;say(`<b>${gen(T)} ${hw.t.n.toLowerCase()} går sönder!</b>`);if(hw===T.main)T.main={t:ITEMS.w_fist,brk:999,dead:false}}return}
    defTxt=` ${nm(T)} försöker parera med ${wn(hw.t)} men misslyckas.`}}
  let d=dmgRoll(A0,w,crit,hand)*mult;if(A0.role==='dmg')d=d*1.07+A0.lvl/10;d*=A0.buff.dmg||1;if(T.tac.p==='ber')d*=1.05;
  d=Math.round(d);const blk=Math.floor((T.k.armor[loc]||0)*(w.type==="ham"?.65:1)),abs=T.k.abs;const dealt=Math.max(0,d-blk-abs);
  T.hp=Math.max(0,T.hp-dealt);T.st.dt+=dealt;T.rs.dt+=dealt;A0.st.dd+=dealt;A0.rs.dd+=dealt;A0.st.abs+=d-dealt;A0.st.maxhit=Math.max(A0.st.maxhit,dealt);A0.rs.max=Math.max(A0.rs.max,dealt);if(crit)A0.st.crit++;
  const sev=SEV(dealt/T.max),D=dh(dealt,T,crit),ab=d-dealt>0&&dealt?` <span class="arm">(rustningen tar ${d-dealt})</span>`:'';let res;if(dealt){A0.st.hits++;if(dealt>big.n)big={n:dealt,f:A0,w}}ev({t:'hit',a:fi(A0),d:fi(T),r:round,w:w.id,loc,dmg:dealt,raw:d,crit:!!crit,partial:partial||null,hp:Math.max(0,T.hp)});
  if(!dealt)res=`Slaget träffar ${part}, men rustningen tar hela smällen <span class="arm">(${d})</span>.`;
  else if(defTxt&&!crit&&!partial)res=`${wc(w)} ${verb(w)} ${nm(T)} ${pp}, som skadas ${sev} ${D}.${ab}`;
  else if(crit)res=`<br><span class="crit">PERFEKT TRÄFF!</span> ${nm(A0)} hittar en lucka i försvaret och ${wn(w)} ${verb(w)} ${nm(T)} ${pp}. ${nm(T)} skadas ${sev} ${D}.${ab}`;
  else if(partial==='del')res=`${nm(A0)} får bara in ett snett slag, men det träffar ${nm(T)} ${pp}, som skadas ${sev} ${D}.${ab}`;
  else if(partial==='dodge')res=`${nm(T)} hinner nästan undan men snuddas vid ${part} och skadas ${sev} ${D}.${ab}`;
  else res=pick([`${nm(T)} hinner varken undvika eller parera, och ${wn(w)} ${verb(w)} ${nm(T)} ${pp}. ${nm(T)} skadas ${sev} ${D}.${ab}`,`${nm(T)} försöker vika undan men är för långsam. ${wc(w)} ${verb(w)} ${nm(T)} ${pp}, som skadas ${sev} ${D}.${ab}`,`${wc(w)} ${verb(w)} ${nm(T)} ${pp}. Ett skrik av smärta hörs över arenan, och skadan är ${ADJ[sev]} ${D}.${ab}`,`Innan försvaret hinner upp ${verb(w)} ${gen(A0)} ${w.n.toLowerCase()} ${nm(T)} ${pp}. Skadan är ${ADJ[sev]} ${D}.${ab}`]);
  if(dealt>=T.max*.15&&rand()<.5)res+=' '+pick(CROWD);
  say(intro+defTxt+' '+res);if(crit)fav(A0,12);else if(dealt>=T.max*.15)fav(A0,6);else if(dealt>0)fav(A0,1);if(dealt>=T.max*.15)fav(T,-2);
  if(A0.race==='odo'&&A0.drain<2&&rand()<.1&&T.hp>0){const s=Math.max(1,Math.round(T.hp*.05));const a0=A0.hp;T.hp-=s;A0.hp=Math.min(A0.max,A0.hp+s);A0.drain++;ev({t:'effect',k:'drain',f:fi(A0),d:fi(T),v:s,g:A0.hp-a0,r:round});say(`${nm(A0)} dränerar livskraft ur ${nm(T)} (${s}).`)}
  check(T)}
 function dmgRoll(A0,w,crit,hand){const b=A0.k.b;let str=A0.k.e.str+(A0.buff.str||0);if(A0.race==='ork'&&A0.hp<A0.max*.9)str*=1.1;
  const kk=w.act>1?.055:w.two?.1:.088,P=(w.pot||10)*(A0.race==='tro'?1.15:1),cap=x=>x<=P?x:P+(x-P)*.3;
  const lo=cap(w.d[0]+(b.mind||0)+str*kk),hi=cap(Math.max(w.d[0],w.d[1]+(b.maxd||0))+str*kk);
  let raw=crit?hi*(1.5+A0.k.critDmg/100):lo+rand()*(hi-lo);
  raw*=TAC2[A0.tac.s].dmg;if(hand===A0.off)raw*=race(A0.race).off*.6;return raw}
 function check(T){if(T.out)return;if(T.hp<=0){alive(T.side===0?B:A).forEach(x=>fav(x,15));return finish(T,'down')}if(T.hp<T.max*.25&&!T.h4){T.h4=T.h2=1;say(pick(HURT4)(T))}else if(T.hp<T.max*.5&&!T.h2){T.h2=1;say(pick(HURT2)(T))}if(!dm&&T.hp<=T.max*T.give){fav(T,-25);finish(T,'give')}}
 const INI=[(a,b)=>`${a} öppnar den blodiga bataljen.`,(a,b)=>`Med ett blixtsnabbt ryck tar ${a} kontroll över situationen.`,(a,b)=>`Ett ögonblick av distraktion hos ${b} räcker för att ${a} ska hinna före.`,(a,b)=>`Publiken vrålar när ${a} är först att röra sig.`,(a,b)=>`En vindpust virvlar upp sand och ${a} tar chansen att anfalla först.`,(a,b)=>`${a} läser motståndarens rörelser och slår till först.`,(a,b)=>`${b} verkar ofokuserad och ${a} tar genast initiativet.`];
 {const gear=f=>{const a=[f.main.t,f.off&&f.off.t.id!=='w_knuck'?f.off.t:null].filter(x=>x&&x.id!=='w_fist').map(x=>x.n.toLowerCase());return a.length?(a.length===2&&a[0]===a[1]?`en ${a[0]} i varje hand`:a.join(' och ')):(f.race==='best'?'klor och tänder':'bara nävarna')};
  const who=f=>`${nm(f)}${f.race==='best'?'':`, ${(RACES.find(r=>r.id===f.race)||{n:''}).n.toLowerCase()} av grad ${f.lvl}`}, beväpnad med ${gear(f)}`;
  out.push(`<p class="ropen">${A.length===1&&B.length===1?`I det östra hörnet står ${who(A[0])}. Mittemot, i det västra hörnet, väntar ${who(B[0])}.`:`Lag 1: ${A.map(who).join('; ')}.<br>Lag 2: ${B.map(who).join('; ')}.`} ${pick(['Domaren höjer armen. Striden kan börja!','Ett horn ljuder över arenan.','Publiken håller andan när portarna slår igen.','Trummorna tystnar. Nu gäller det.'])}</p>`)}
 while(alive(A).length&&alive(B).length&&round<200){round++;if(round>1)out.push('</div>');out.push(`<div class="rcard"><p class="rd">Runda ${round}</p>`);ev({t:'round',r:round});lead(A);lead(B);
  for(const f of alive(all)){f.drain=0;f.buff.sk=1;f.buff.led=1;f.rs={dd:0,dt:0,max:0,dodge:0,par:0,blk:0,miss:0};if(f.pet)f.pet.acted=0;if(f.burn>0&&f.hp>0){f.burn--;f.hp=Math.max(0,f.hp-3);ev({t:'effect',k:'burn',f:fi(f),v:-3,r:round});say(`${nm(f)} brinner (3).`);check(f)}
   if(petAlive(f)&&f.pet.ab==='fire'&&round%3===0){const pn=esc(f.pet.name);for(const T of alive(f.side===0?B:A)){const v=rnd(2,5)+Math.floor(f.lvl/5);T.hp=Math.max(0,T.hp-v);say(`<i>${pn}</i> andas eld över ${nm(T)} (${v}).`);check(T)}}}
  for(const f of alive(all)){if(round>f.maxR&&!f.out){finish(f,'tired');continue}
   if(f.race==='man'&&rand()<.3){fav(f,3);f.buff.led=1.15;f.iniB=Math.max(10,f.k.e.ini*.15);say(`${nm(f)} känner sig inspirerad av stämningen på arenan och ger ifrån sig ett högt stridsrop.`)}else f.iniB=0;
   if(round===1&&f.race==='dva'&&rand()<.5){f.sharp=1;say(`${nm(f)} drar en bryne längs eggen på ${wn(f.main.t)}.`)}
   if(f.race==='odl'&&rand()<f.eld){f.eldN++;f.eld=f.eldN===1?.15:.1;const g=f.lvl<10?0:f.lvl<20?1:f.lvl<30?2:f.lvl<40?3:4,dmgR=[[1,3],[2,6],[5,9],[8,12],[11,15]][g],heR=[[3,5],[4,9],[8,11],[11,14],[13,17]][g];const x=rnd(0,3);
    if(x===0){const en=target(f);if(en){const v=rnd(...dmgR);en.hp=Math.max(0,en.hp-v);ev({t:'effect',k:'eld',f:fi(f),d:fi(en),v:-v,r:round});say(`Eldanden slår ner i ${nm(en)} (${v}).`);check(en)}}else if(x===1){const v=rnd(...heR);const h0=f.hp;f.hp=Math.min(f.max,f.hp+v);ev({t:'effect',k:'eld',f:fi(f),d:fi(f),v:f.hp-h0,r:round});say(`Eldanden läker ${nm(f)} (+${v}).`)}else if(x===2){f.buff.sk=1.3;say(`Eldanden leder ${gen(f)} hand.`)}else{const v=rnd(...heR);f.hp=Math.max(0,f.hp-v);ev({t:'effect',k:'eld',f:fi(f),d:fi(f),v:-v,r:round});say(`Eldanden bränner ${nm(f)} själv (${v}).`);check(f)}}
   if(f.heal&&!f.out){const mate=alive(f.side===0?A:B).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];if(mate&&mate.hp<mate.max){const v=Math.round(f.heal);const m0=mate.hp;mate.hp=Math.min(mate.max,mate.hp+v);ev({t:'effect',k:'heal',f:fi(f),d:fi(mate),v:mate.hp-m0,r:round});say(`${nm(f)} förbinder ${gen(mate)} sår (+${v}).`)}}}
  flush();
  const gs=()=>{let u=0;for(let q=0;q<6;q++)u+=rand();return (u-3)*1.414};const act=alive(all).map(f=>({f,i:(f.k.ini+(f.iniB||0))*(1+(f.lb||0)/100)*TAC[f.tac.p].ini*TAC2[f.tac.s].ini*(f.iniD||1)+gs()*4.3})).sort((a,b)=>b.i-a.i).map(x=>x.f);if(act[0])act[0].iniD=(act[0].iniD||1)*.97;
  ev({t:'ini',r:round,order:act.map(fi)});act.forEach(f=>{f.mainAct=f.main.dead?0:f.main.t.act;f.offAct=f.off&&f.off.t.cat==='weapon'&&!f.off.dead?f.off.t.act:0;f.shAct=f.off&&f.off.t.cat==='shield'&&!f.off.dead?1:0;f.defx=0;f.attacked=false;f.cont=0});
  if(act[0]){const other=act.find(x=>x.side!==act[0].side);if(other)say(pick(INI)(nm(act[0]),nm(other)));flush()}
  {const f=act.find(x=>x.race!=='best'&&rand()<.05*40/(40+x.k.e.dis));if(f){say(pick([`En irriterande humla? Något fångar ${gen(f)} uppmärksamhet.`,`Sand yr upp i ${gen(f)} ögon.`]));f.mainAct=0;flush()}}
  let guard=0,moved=true;
  while(moved&&guard++<40){moved=false;for(const f of act){if(f.out)continue;const T=target(f);if(!T)break;
    let hand=null;if(f.mainAct>0){f.mainAct--;hand=f.main;if(f.main.t.defx&&!f.attacked)f.defx=1}else if(f.offAct>0){f.offAct--;hand=f.off}
    if(!hand)continue;moved=true;f.attacked=true;attack(f,T,hand);flush();petAct(f);flush();if(!alive(A).length||!alive(B).length)break}
   if(!alive(A).length||!alive(B).length)break}
  flush();
  if(watch){const r=watch.rs;out.push(`<div class="rs"><div class="rs1">KP vid rundans slut: ${Math.max(0,watch.hp)}/${watch.max}${watch.pet?` · ${esc(watch.pet.name)}: ${watch.pet.hp}/${watch.pet.max} KP`:''}</div><div class="rs2">Delade ut totalt ${r.dd} i skada, tog emot ${r.dt} skada, hade en högsta skada på ${r.max}, undvek ${r.dodge} attacker, parerade ${r.par} attacker, blockerade ${r.blk} attacker och missade ${r.miss} attacker. Publikens gunst: ${favL(watch.fav)}.</div></div>`)}
 }
 const winA=alive(A).length>0&&!alive(B).length?true:alive(B).length>0&&!alive(A).length?false:(()=>{const h=t=>t.reduce((s,f)=>s+Math.max(0,f.hp)/f.max,0)/t.length,a=h(A),b=h(B);return a===b?rand()<.5:a>b})();
 const mvp=[...(winA?A:B)].sort((a,b)=>b.st.dd-a.st.dd)[0];
 const sum=[`<table class="rtab"><thead><tr><th>Gladiator</th><th>Skada ut</th><th>Tog emot</th><th>Träffar</th><th>Perfekta</th><th>Största</th><th>Undvek</th><th>Parerade</th><th>Blockerade</th></tr></thead><tbody>${all.map(f=>{const s=f.st;return `<tr><td>${nm(f)}</td><td><b>${s.dd}</b></td><td>${s.dt}</td><td>${s.hits}/${s.att}</td><td>${s.crit}</td><td>${s.maxhit}</td><td>${s.dodge}</td><td>${s.par}</td><td>${s.blk}</td></tr>`}).join('')}</tbody></table>${big.n?`<p class="sum">Matchens största slag: <b>${big.n}</b> av ${nm(big.f)} med ${wn(big.w)}.</p>`:''}${all.filter(f=>f.race!=='best').map(f=>`<span class="small">Publikens gunst för ${nm(f)}: ${favL(f.fav)}.</span>`).join(' ')}`];
 if(round)out.push('</div>');evs.push({t:'end',winA,rounds:round,hp:all.map(f=>Math.max(0,f.hp)),out:all.map(f=>f.out||null)});globalThis.LASTEV=evs;/* senaste striden, för uppspelningen i webbläsaren */return{winA,out,rounds:round,mvp,A,B,sum,events:evs}}


/* ---------- datorstyrda gladiatorer och bestar ---------- */
function bestOf(list,ok){let best=null;list.forEach(x=>{if(ok(x)&&(!best||x.tier>best.tier))best=x});return best}
function genGlad(lv,o={}){
 const r=o.race||pick(PLAYABLE).id,style=o.style||pick(['sh','sh','two','dual','sta']),wt=o.wt||(style==='sta'?'sta':pick(['sva','yxa','ham','sti','kat'])),b=Object.fromEntries(ALLK.map(k=>[k,0]));
 const pts=Math.round((START_PTS+(lv-1)*PER_LVL)*(o.mult||.95));const w={hal:.24,str:.22,uth:.19,ini:.06,und:.06,[wt]:.2,sko:style==='sh'?.07:0};
 let s=0;for(const k in w)s+=w[k];for(const k in w)b[k]+=Math.round(pts*w[k]/s*(.85+rand()*.3));
 const c={name:o.n||`${pick(NPCN)} ${pick(NPCE)}`,race:r,lvl:lv,base:b,eq:{},tac:{p:pick(['nor','nor','off','def']),s:pick(['nor','nor','tun','lat'])},born:now()-rnd(0,40)*864e5,form:100};
 const k0=calc(c),W=Object.values(ITEMS).filter(x=>x.cat==='weapon'&&!x.legend);
 const two=style==='two'||style==='sta';
 const mw=bestOf(W,x=>x.type===wt&&x.two===two&&x.req.lv<=lv&&x.req.str<=k0.e.str+5)||bestOf(W,x=>x.type===wt&&x.tier===0)||W[0];
 c.eq.main={id:mw.id,ench:[]};
 if(style==='sh'){const s2=bestOf(Object.values(ITEMS).filter(x=>x.cat==='shield'&&!x.legend),x=>x.req.lv<=lv&&x.req.str<=k0.e.str+5);if(s2)c.eq.off={id:s2.id,ench:[]}}
 if(style==='dual'&&!mw.two){const ow=bestOf(W,x=>x.type===wt&&!x.two&&x.offOk&&x.req.lv<=lv&&x.req.str*2<=k0.e.str+10);if(ow)c.eq.off={id:ow.id,ench:[]}}
 const at=clamp(Math.floor(lv/5),0,7);SLOTS.forEach(([sl])=>{if(rand()<.95)c.eq[sl]={id:`a_${sl}_${Math.max(0,at-(rand()<.3?1:0))}`,ench:[]}});
 return c}
const LOOKW={cat:['klor och tänder',1.05],gob:['rostig kniv',.9],man:['svärd',1],horn:['horn',1.1],boar:['betar',1.1],troll:['klubba',1.25],spirit:['spöklik beröring',.9],drake:['klor och eld',1.2],bear:['ramar',1.15],bird:['klor',.95],bug:['käkar',1.05]};
function genBeast(b,lv,mult=1.2){lv=lv||b.lv;const pts=(START_PTS+(lv-1)*PER_LVL)*.9*mult;const base=Object.fromEntries(ALLK.map(k=>[k,0]));
 Object.assign(base,{hal:Math.round(pts*.34),str:Math.round(pts*.27),uth:Math.round(pts*.1),ini:Math.round(pts*.08),und:Math.round(pts*.08)});
 const [wn,m]=LOOKW[b.look]||LOOKW.cat;const t=Math.min(9,Math.floor(lv/4.5));const nat={id:'nat_'+b.id,cat:'weapon',type:'nat',n:wn,two:false,act:1,defx:0,d:[Math.round(WD[t][0]*1.05*m),Math.round(WD[t][1]*1.05*m)],pot:Math.round(WD[t][1]*2.6*m+lv),wt:0,brk:999,req:{sk:0},crit:{ch:1,max:3,dmg:.05},bon:{}};
 base.nat=Math.round(pts*.13+lv*2);
 const c={name:b.n,race:'best',lvl:lv,base,eq:{},tac:{p:'off',s:'nor'},born:0,form:100,beast:b};
 return{c,nat}}
function beastFighter(b,lv,side,mult){const {c,nat}=genBeast(b,lv,mult);const f=mkF(c,side,{give:0,natural:nat});f.k.e.nat=c.base.nat;f.k.critCh=2;f.k.critMax=5;SLOTS.forEach(([s])=>f.k.armor[s]=Math.floor(lv*.35));return f}

// ---- rules.js ----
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

// ---- spel.js ----
/* ===================== HARENA – spellogik efter strid =====================
   Delas mellan webbläsaren (game.js) och servern (Edge Function "fight").
   SPEL.ctx(S, env) ger funktioner som arbetar på gladiatorn S.
   env: toast(text), clock(tid), bLv(byggnad), world() – det som skiljer
   webbläsaren från servern. Slump och tid går via rand() och now() i
   engine.js, så att servern kan köra med seed och serverns klocka. */
const SPEL={
  MIN:60000,
  fix(v){v.stats??={};v.mats??={};v.mix??=[];v.ach??=[];v.hist??=[];v.inv??=[];v.eq??={};v.nu??=1;v.cd??={};v.static??={};v.travel??={};v.job??=null;v.proj??=null;v.tac??={p:'nor',s:'nor'};v.give??=30;v.school??=1;v.bank??=0;v.form??=100;v.rep??=null;v.bio??='';v.pets??=[];v.pop??=0;v.look??=0;return v},
  histCat(kind,t){if(kind!=='pvp')return kind;if(/^Slumpduell/i.test(t))return 'slump';if(/^Utmaning/i.test(t))return 'utm';if(/batalj/i.test(t))return 'bat';return 'tur'},
  SCM:lv=>.8+lv*.08,
  ctx(S,env){
    const MIN=SPEL.MIN,fix=SPEL.fix,histCat=SPEL.histCat;
    const K=()=>calc(S),invOf=u=>S.inv.find(i=>i.u===u),addMat=(id,n=1)=>{S.mats[id]=(S.mats[id]||0)+n};
    const st=(k,n=1)=>{S.stats[k]=(S.stats[k]||0)+n};
    const curPet=()=>null,exam=()=>S.lvl>=4;
    // env.tac = {p, s, give}: taktik för just den här striden. Annars standardtaktiken.
    const tacOpt=()=>({tac:env.tac?{p:env.tac.p,s:env.tac.s}:S.tac,give:(env.tac?env.tac.give:S.give)/100,isP:true,hp:S.hp,maxR:K().rounds,pet:curPet()});
    function msg(t){env.toast(t);{S.news??=[];S.news.unshift({t,at:now()});S.news=S.news.slice(0,30)}}
    function ach(id){if(S.ach.includes(id))return;S.ach.push(id);const a=ACH.find(x=>x.id===id);if(a)msg(`Ny bedrift: ${a.n}!`)}
    function xpGain(x){const k=K();return RULES.xpBonus(x,S.race,k.e.inl,k.xpP)}
    function gainXp(x){const l0=S.lvl,r=RULES.levelUp(S.lvl,S.xp,S.pts,x);S.lvl=r.lvl;S.xp=r.xp;S.pts=r.pts;if(r.up){S.hp=K().kp;
  [4,10,15,20,26,35,45].forEach(g=>{if(S.lvl>=g)ach('g'+g)});if(l0<4&&S.lvl>=4)msg('Du har tagit gladiatorexamen och lämnar gladiatorskolan! Nu väntar arenan: slumpdueller, utmaningar, lagspel och bestar.')}return r.up}
    function die(lines){if(RULES.deathResult(S.race,env.bLv('kop')>=2)==='undead'){S.race='odo';S.hp=1;S.sick=now()+RULES.UNDEAD_SICK_MS;lines.push(`<b class="e">${esc(S.name)} dör i sanden ... men reser sig igen som odöd!</b>`);msg('Din gladiator har dött och återuppstått som odöd.')}
 else{S.dead=now();lines.push(`<b class="e">${esc(S.name)} har dött. Vila i frid.</b>`);const w=env.world();if(w){w.grave??=[];w.grave.unshift({n:S.name,r:S.race,lv:S.lvl,at:now()})}msg('Din gladiator har dött.')}}
    function trackFight(cat,won,res,P,opp,now,real){S.flog=S.flog||[];S.flog.push({t:now,c:cat,w:won?1:0,rl:real?1:0,mh:P.st.maxhit||0,dd:P.st.dd||0,h:P.st.hits||0,d:P.st.dodge||0,b:P.st.blk||0});if(S.flog.length>3000)S.flog=S.flog.slice(-3000);S.kst=S.kst||{};const k=S.kst[cat]=S.kst[cat]||{f:0,w:0,dd:0,dt:0,r:0};k.f++;if(won)k.w++;k.dd+=P.st.dd;k.dt+=P.st.dt;k.r+=res.rounds;
 S.streak=won?Math.max(1,(S.streak||0)+1):Math.min(-1,(S.streak||0)-1);S.bestStreak=Math.max(S.bestStreak||0,S.streak);S.worstStreak=Math.min(S.worstStreak||0,S.streak);
 S.rec=S.rec||{};const up=(key,v,lower)=>{if(v==null||(!v&&!lower))return;const o=S.rec[key];if(!o||(lower?v<o.v:v>o.v))S.rec[key]={v,t:now,n:opp.name}};
 up('hit',P.st.maxhit);up('dmg',P.st.dd);up('hits',P.st.hits);up('dodge',P.st.dodge);up('blk',P.st.blk);up('par',P.st.par);up('long',res.rounds);if(won)up('fast',res.rounds,true);if(won&&P.st.dt===0)up('clean',(S.rec.clean?.v||0)+1);
 const rk=opp.race||'best';S.vsr=S.vsr||{};const v=S.vsr[rk]=S.vsr[rk]||{w:0,l:0};won?v.w++:v.l++;
 const wt=(tpl(invOf(S.eq.main))||{}).type||'none';S.vsw=S.vsw||{};const x=S.vsw[wt]=S.vsw[wt]||{w:0,l:0};won?x.w++:x.l++}
    function after(res,P,kind,opp,extra={}){ // P = spelarens fighter
 const won=res.winA,lvO=opp.lvl||1;let g=0,xp=0,lines=[];
 const cost=RULES.fightCost(S.tid,res.rounds);S.tid-=cost;
 st('fights');ach('first');if(kind==='team'||kind==='adv'||extra.team){st('team');ach('team');if(won)ach('teamwin');if(S.stats.team>=50)ach('team50');if(S.stats.team>=150)ach('team150')}
 if(won){st('wins');ach('firstwin')}else st('loss');
 if(P.st.maxhit>=35)ach('hit35');if(P.st.maxhit>=90)ach('hit90');if(P.st.dodge>4)ach('dodge4');if(P.st.dodge>12)ach('dodge12');if(P.st.par>4)ach('par4');if(P.st.par>12)ach('par12');if(P.st.blk>6)ach('blk6');if(P.st.blk>16)ach('blk16');if(won&&P.st.dt===0)ach('untouch');
 if(res.mvp===P&&extra.team){ach('mvp');st('mvp')}
 if(P.role){st('role_'+P.role);const n=S.stats['role_'+P.role];if(P.role==='prov'){if(n>=25)ach('prov25');if(n>=75)ach('prov75')}if(P.role==='dmg'){if(n>=25)ach('dmg25');if(n>=75)ach('dmg75')}if(P.role==='lead'){if(n>=25)ach('lead25');if(n>=75)ach('lead75')}}
 st('dd',P.st.dd);st('dt',P.st.dt);
 ({xp,g}=RULES.baseReward(kind,won,lvO,S.lvl,{school:S.school,beast:extra.beast,team:extra.team,xpMult:extra.xpMult,gMult:extra.gMult,noGold:extra.noGold}));
 if(kind==='beast'&&won){const b=extra.beast;st('beasts');if(S.stats.beasts>500)ach('beast500');const l=b.loot.length&&rand()<.45?pick(b.loot):null;if(l){addMat(l);lines.push(`Du hittar ${MAT[l].n.toLowerCase()} bland resterna.`)}}
 xp=kind==='school'?xp:xpGain(xp);S.gold+=g; // skolan: exakt 12 vinster till examen, utan bonusar
 S.hp=Math.max(0,P.hp);
 if(!extra.noForm){S.form=RULES.formAfter(S.form,won,K().e.dis)}
 // fallen?
 if(P.out==='down'){const inj=kind==='school'?'school':extra.death?'die':RULES.injury(kind,false,rand());
  if(inj==='die')die(lines);
  else if(inj==='sick'){S.sick=now()+RULES.SICK_MS;S.hp=1;st('sick');ach('sickself');lines.push(`<b class="e">${esc(S.name)} bärs ut på en bår och skickas till sjukstugan i 20 minuter.</b>`)}
  else S.hp=Math.max(1,Math.round(K().kp*.1))}
 // fiender som föll
 (extra.real?[]:(extra.foes||[])).forEach(f=>{if(f.out==='down'&&f.race!=='best'&&kind!=='school'){if(RULES.foeDown(extra.death,extra.death?1:rand())==='kill'){ach('kill');st('kills');lines.push(`${esc(f.name)} andas inte längre.`)}else{ach('sick');st('sent');lines.push(`${esc(f.name)} bärs ut till sjukstugan.`)}}});
 if(P.fav!=null&&!S.dead){const cw=RULES.crowd(P.fav,S.lvl),fl=cw.word,gift=cw.gift;S.gold+=gift;S.pop+=cw.pop;if(P.fav>=85)ach('crowd');lines.push(`Publiken var ${fl} (${P.fav})${gift?` och kastade ${gift} silvermynt ner på sanden`:''}. Popularitet +${Math.round(P.fav/10)}.`)}
 if(P.pet){const pp=S.pets.find(x=>x.u===S.petOn);if(pp){pp.xp=(pp.xp||0)+(won?2:1);if(pp.lvl<20&&pp.xp>=pp.lvl*5){pp.xp=0;pp.lvl++;lines.push(`<b>${esc(petStats(pp).name)} når grad ${pp.lvl}!</b>`);if(pp.lvl>=10)ach('petlv')}if(P.pet.hp<=0){pp.inj=now()+15*MIN;lines.push(`${esc(petStats(pp).name)} är skadad och måste vila i 15 minuter.`)}}}
 if(S.clan)xp=RULES.clanXp(xp,S.clanLar);const up=S.dead?0:gainXp(xp);
 if(!S.dead)lines.unshift(won?`<b class="p">${esc(S.name)}</b> får ${xp} erfarenhetspoäng och ${g} silvermynt för bragden.`:`<b class="p">${esc(S.name)}</b> får ${xp} erfarenhetspoäng och 0 silvermynt som ersättning för mödan trots förlusten.`);
 if(!S.dead)lines.push(`Striden varade i ${res.rounds} rundor och kostade ${cost} rundor tid.`);
 if(up)lines.push(`<b class="p">${esc(S.name)} stiger till grad ${S.lvl}!</b>`);
 const KT={school:'gladiatorskola',beast:'best',team:'lagspel',adv:'äventyr',pvp:'duell'};const n=res.A.length+res.B.length,who=f=>`<span class="${f.side===0?'p':'e'}">${esc(f.name)}</span> ( ${f.race==='best'?'':race(f.race).n.toLowerCase()+', '}grad ${f.lvl} )`;
 const winT=won?res.A:res.B,losT=won?res.B:res.A,nms=t=>t.map(f=>`<span class="${f.side===0?'p':'e'}">${esc(f.name)}</span>`).join(' och ');
 const FTc=env.tac?env.tac:{p:S.tac.p,s:S.tac.s,give:S.give};
 const me0=res.A.find(f=>f.isP)||res.A[0],head=`<p class="hd"><b>typ:</b> ${extra.type||KT[kind]||'strid'}${extra.title?` – ${esc(extra.title)}`:''}<br><b>info:</b> En match mellan ${n} deltagare som beskådades av ${rnd(40,120)+S.lvl*rnd(8,20)} åskådare. Utspelades idag ${env.clock(now())}.<br><br>Din taktik i striden: ${PRIM.find(x=>x[0]===FTc.p)[1]}${FTc.s!=='nor'?', '+SEC.find(x=>x[0]===FTc.s)[1].toLowerCase():''} – gav upp vid ${extra.death?0:FTc.give}% – ${P.max0||P.max} KP vid start.${extra.death?' <b class="e">DÖDSMATCH</b>':''}</p><p class="hd"><b>Lag 1</b><br>${res.A.map(who).join('<br>')}</p><p class="hd"><b>Lag 2</b><br>${res.B.map(who).join('<br>')}</p>`;
 const fin=`<p class="fin"><b>Lag ${won?1:2} går segrande ur striden!</b></p><p>${nms(winT)} ${pick(['lyfter armarna mot publiken och lämnar arenan med livet i behåll.','tar emot publikens jubel och lämnar sanden som segrare.','nickar stumt åt publiken och lämnar arenan.'])}<br>${nms(losT)} ${pick(['släpar sig ur arenan med hängande huvud och trasiga drömmar om seger.','lämnar sanden under publikens burop.','bärs ut genom portarna medan publiken vänder sig bort.'])}</p>`;
 const rep=head+res.out.join('')+`<div class="rcard rend">${fin}<div class="fin">${lines.map(l=>`<p>${l}</p>`).join('')}</div>${res.sum.join('')}</div>`;
 const nowT=now(),cat=histCat(kind,extra.title||'');trackFight(cat,won,res,P,opp,nowT,!!extra.real);
 S.hist.unshift({t:nowT,n:extra.title||opp.name,w:won,rep,c:cat,r:res.rounds,dd:P.st.dd,dt:P.st.dt,mx:P.st.maxhit,xp:S.dead?0:xp,g,ol:opp.lvl||null,or:opp.race||null,up:up||0});S.hist=S.hist.slice(0,50);return rep}
    function fightBlock(cost=10){if(S.dead){return 'Din gladiator är död.'}if(S.sick&&S.sick>now()){return 'Du ligger på sjukstugan.'}
 if(S.hp<K().kp*.2){return 'Du har för lite KP. Vänta på nästa ladd eller besök Läkekonstens sal.'}if(S.tid<cost){return `Du har för lite tid (${S.tid} rundor).`}return null}
    // Gladiatorskolan: samma flöde i webbläsaren och på servern.
    function schoolFight(){const lv=S.school,sc=SCHOOL[Math.min(lv,SCHOOL.length)-1];
      const b={n:sc[0],look:/goblin/i.test(sc[0])?'gob':/varg|tiger|hund|råtta/i.test(sc[0])?'cat':/gås/.test(sc[0])?'bird':'man',id:'sc'+lv};const f=beastFighter(b,sc[1],1,SPEL.SCM(lv));const Pf=mkF(S,0,tacOpt());const res=battle([Pf],[f]);
      const won=res.winA;if(won&&S.school<SCHOOL.length)S.school++;else if(!won&&S.school>1)S.school--;
      return {won,res,rep:after(res,Pf,'school',{name:sc[0],lvl:sc[1]},{title:'Gladiatorskolan: '+sc[0],noForm:true})}}
    const give=id=>{const o={u:S.nu++,id,ench:[]};S.inv.push(o);return o};
    // En vanlig strid mot en motståndare (som duel() i game.js).
    function duelFight(opp,kind,extra={}){const Pf=mkF(S,0,tacOpt());const E=extra.fighter||mkF(opp,1,{give:extra.death?0:.15,tac:opp.tac});
      const res=battle([Pf],[E],{death:extra.death});return {won:res.winA,res,rep:after(res,Pf,kind,opp,{...extra,foes:[E]})}}
    // Slumpduell: motståndaren slumpas av den som kör striden (servern).
    function slumpFight(max){const opp=genGlad(clamp(rnd(S.lvl-1,max),1,60));return {...duelFight(opp,'pvp',{title:'Slumpduell mot '+opp.name}),opp}}
    // Legosoldater i äventyr (som botF i game.js).
    function botF(i,lv){const [n,kind]=BOTS[i];const st0={tank:{style:'sh',wt:'sva'},dps:{style:'two',wt:'yxa'},heal:{style:'sta'},dps2:{style:'sh',wt:'sti'},lead:{style:'sh',wt:'sva'},duel:{style:'dual',wt:'sva'}}[kind];
      const c=genGlad(lv,{...st0,n,race:'man',mult:.85});if(kind==='tank')c.base.pro=30;if(kind==='lead')c.base.led=40;return mkF(c,0,{role:kind==='tank'?'prov':kind==='lead'?'lead':'',heal:kind==='heal'?3+lv*.6:0})}
    // Byte från äventyr (som loot i game.js).
    function loot(name){const r=rand();if(/kista/i.test(name)){const pool=Object.values(ITEMS).filter(x=>(/Vapen/.test(name)?x.cat==='weapon':/Rustning/.test(name)?x.cat==='armor':/Föremål/.test(name)?x.cat==='acc':['weapon','armor','acc'].includes(x.cat))&&x.req.lv<=S.lvl+3&&x.price>0);const it=pick(pool);give(it.id);msg(`Du öppnar en ${name.toLowerCase()} och hittar ${it.n}!`)}
      else if(/Smaragd/.test(name)){addMat('g_smaragd');msg('Du hittar en smaragd!')}else{const m=pick(['drakfjall','drakben','minne','njure','cyklop','eldsav','guld']);addMat(m,1+rnd(0,1));msg(`Du hittar ${name.toLowerCase()} och lite ${MAT[m].n.toLowerCase()}.`);S.gold+=rnd(40,120)}}
    // En nivå i ett äventyr. a = {id, stage, bots}. Ändrar a.stage.
    function advFight(a){const ad=ADVENTURES.find(x=>x.id===a.id),lvl=ad.lv[a.stage];const A=[mkF(S,0,tacOpt()),...a.bots.map(b=>botF(b,S.lvl))];
      const B=Array.from({length:lvl[2]},(_,i)=>beastFighter({n:lvl[2]>1?`${lvl[0].replace(/(ar|or|er|skara|flock)$/,'')} ${i+1}`:lvl[0],look:lvl[3],id:'adv'+i},lvl[1],1,lvl[2]>1?.5:1.6));
      const res=battle(A,B);const rep=after(res,A[0],'adv',{name:lvl[0],lvl:lvl[1]},{team:true,title:`${ad.n}: ${lvl[0]}`,foes:B,xpMult:1.6,gMult:1.5});
      if(res.winA){a.stage++;if(rand()<.6)loot(lvl[4])}else msg('Äventyret är över. Ditt följe bar dig tillbaka till staden.');
      return {won:res.winA,res,rep,opponent:{n:lvl[0],lvl:lvl[1],adv:ad.id,stage:a.stage}}}
    // Daglig batalj (som runDaily i game.js). ev = {n, team}.
    function dailyFight(ev){const lv=S.lvl;let res,P0,title=ev.n,rep;
      if(ev.team){const A=[mkF(S,0,tacOpt()),mkF(genGlad(lv),0),mkF(genGlad(lv),0)],B=[0,1,2].map(()=>mkF(genGlad(clamp(lv+rnd(-2,2),1,60)),1));res=battle(A,B);P0=A[0];rep=after(res,P0,'team',{name:'motståndarlaget',lvl:lv},{team:true,title,foes:B,noForm:true})}
      else{const o=genGlad(clamp(lv+rnd(-2,2),1,60));P0=mkF(S,0,tacOpt());const E=mkF(o,1);res=battle([P0],[E]);rep=after(res,P0,'pvp',o,{title,foes:[E],noForm:true})}
      if(res.winA&&rand()<.35){const g=pick(['rubin','opal','onyx','smaragd','topas','safir']);addMat('g_'+g);msg(`Du vann ${title.toLowerCase()} och fick en ${g}!`)}else msg(`${title}: ${res.winA?'vinst':'förlust'}. Se Historia.`);
      return {won:res.winA,res,rep}}
    // Bestar: samma flöde som duel() i game.js.
    function beastFight(i){const b=BEASTS[i];const Pf=mkF(S,0,tacOpt());const f=beastFighter(b,b.lv,1);const res=battle([Pf],[f],{death:undefined});
      return {won:res.winA,res,rep:after(res,Pf,'beast',{name:b.n,lvl:b.lv},{fighter:f,beast:b,title:'Best: '+b.n,foes:[f]})}}
    return {duelFight,slumpFight,botF,loot,advFight,dailyFight,give,beastFight,st,msg,ach,xpGain,gainXp,die,trackFight,after,fightBlock,schoolFight,tacOpt,exam,addMat,K};
  }
};

// ---- handling.js ----
/* ===================== HARENA – handlingar i staden (fas 4) =====================
   Köp, försäljning, bank, kneg, värdshus och läkare. Samma kod körs i webbläsaren
   och på servern (Edge Function "fight", kind act). En handling ändrar gladiatorn S
   och svarar {toast} eller {error}. Beror på data.js, engine.js, rules.js och spel.js.
   ctx: {now, bLv(id), hour (klockslag i Sverige 0–23), g (SPEL.ctx)} */
const HANDL={
  ylvaPer:ctx=>(ctx.bLv('vag')>=2?4.5:6)*3600e3,
  ylvaHere:ctx=>ctx.now%HANDL.ylvaPer(ctx)<3600e3,
  // Varför köpmannen inte handlar med gladiatorn, eller '' om han gör det.
  merchOpen(S,m,ctx){
    if(m.races&&!m.races.includes(S.race))return 'handlar inte med din ras';
    if(m.rep&&S.rep!==m.rep)return m.rep==='pos'?'kräver positivt rykte':'kräver negativt rykte';
    if(m.need&&ctx.bLv(m.need)<2)return 'stadsbyggnaden Två nya köpmän är inte byggd';
    if(m.night&&ctx.hour>=6&&ctx.hour<20)return 'kommer först när mörkret faller (20–06)';
    if(m.travel&&!HANDL.ylvaHere(ctx))return 'är på resande fot';
    return '';
  },
  // Ylva säljer bara några varor per besök.
  travelOk(S,m,ctx){if(!m.travel)return true;const lim=ctx.bLv('vag')>=2?3:2,key=Math.floor(ctx.now/HANDL.ylvaPer(ctx));
    if((S.travel[key]||0)>=lim)return false;S.travel[key]=(S.travel[key]||0)+1;return true},
  merch(S,id,ctx){const m=MERCHANTS.find(x=>x.id===id);if(!m||m.pets)return {error:'Okänd köpman.'};const why=HANDL.merchOpen(S,m,ctx);return why?{error:'Köpmannen '+why+'.'}:{m}},

  A:{
    buy(S,a,ctx){const r=HANDL.merch(S,a.merch,ctx);if(r.error)return r;const x=ITEMS[a.item];
      if(!x||!(x.price>0)||!r.m.stock(x))return {error:'Köpmannen säljer inte det.'};
      if(S.gold<x.price)return {error:'Du har inte råd.'};
      if(!HANDL.travelOk(S,r.m,ctx))return {error:'Ylva säljer inte fler varor till dig detta besök.'};
      S.gold-=x.price;S.inv.push({u:S.nu++,id:x.id,ench:[]});
      return {toast:`Du köpte ${x.n}. Den ligger nu i din arsenal under Utrustning.`}},
    buymat(S,a,ctx){const r=HANDL.merch(S,a.merch,ctx);if(r.error)return r;
      const row=MATS.find(x=>x[0]===a.mat&&(r.m.id==='ylva'?x[2]==='Exotiskt':r.m.id==='torv'&&x[3]>0&&x[2]!=='Exotiskt'));
      if(!row)return {error:'Köpmannen säljer inte det.'};const x=MAT[row[0]];
      if(S.gold<x.p)return {error:'Du har inte råd.'};
      if(!HANDL.travelOk(S,r.m,ctx))return {error:'Ylva säljer inte fler varor till dig detta besök.'};
      S.gold-=x.p;S.mats[x.id]=(S.mats[x.id]||0)+1;return {toast:`Du köpte ${x.n.toLowerCase()}.`}},
    sell(S,a){const i=S.inv.find(x=>x.u===a.u);if(!i||!ITEMS[i.id])return {error:'Föremålet finns inte.'};
      if(Object.values(S.eq).includes(i.u))return {error:'Du bär föremålet. Ta av det först.'};
      if(ITEMS[i.id].legend)return {error:'Legendföremål är bundna och kan inte säljas.'};
      const t=ITEMS[i.id],p=Math.round(t.price*.4);S.gold+=p;S.inv=S.inv.filter(x=>x!==i);return {toast:`Du sålde ${t.n} för ${p} sm.`}},
    bank(S,a){const n=Math.floor(+a.amount||0);if(!(n>0))return {error:'Ange ett belopp.'};
      if(a.dir==='in'){const v=Math.min(n,S.gold);S.gold-=v;S.bank+=v;return {toast:`Du satte in ${v} sm.`}}
      if(a.dir==='out'){const v=Math.min(n,S.bank);S.bank-=v;S.gold+=v;return {toast:`Du tog ut ${v} sm.`}}
      return {error:'Okänd bankhandling.'}},
    kneg(S,a,ctx){const n=clamp(Math.floor(+a.rounds||0),0,S.tid);if(!n)return {error:'Du har ingen tid att kneg.'};
      const rate=.7;S.tid-=n; // rate: samma på alla grader (december 2026)
     const g=Math.round(n*rate);S.gold+=g;ctx.g.st('kneg',n);if(S.stats.kneg>5000)ctx.g.ach('kneg5k');if(S.stats.kneg>15000)ctx.g.ach('kneg15k');
      return {toast:`Du knegade i ${n} rundor och tjänade ${g} silvermynt.`}},
    haggis(S,a,ctx){if(S.gold<10)return {error:'Du har inte råd.'};if(S.form>=100)return {error:'Din form är redan full.'};
      S.gold-=10;S.form=Math.min(100,S.form+5);ctx.g.st('haggis');if(S.stats.haggis>75)ctx.g.ach('haggis');return {toast:'Du äter en rykande grythaggis.'}},
    heal(S,a,ctx){const b=BUILD.find(x=>x.id==='hal'),d=b.lv[ctx.bLv('hal')-1],k=calc(S);
      if((S.cd.hal||0)>ctx.now)return {error:'Läkaren är upptagen. Försök senare.'};if(S.hp>=k.kp)return {error:'Du är redan frisk.'};
      S.hp=Math.min(k.kp,S.hp+Math.round(k.kp*d.pct/100));S.cd.hal=ctx.now+d.cd*60000;return {toast:'Du blev behandlad.'}},
    sickout(S,a,ctx){if(!(S.sick>ctx.now))return {error:'Du ligger inte på sjukstugan.'};const p=S.lvl*15;if(S.gold<p)return {error:'Du har inte råd.'};
      S.gold-=p;S.sick=0;return {toast:'Du är utskriven från sjukstugan.'}},
    // Utrustning
    equip(S,a,ctx){const i=S.inv.find(x=>x.u===a.u),t=i&&ITEMS[i.id];if(!t)return {error:'Föremålet finns inte.'};
      const slot=a.slot,okSlot=t.cat==='weapon'?(slot==='main'||(slot==='off'&&!t.two)):t.cat==='shield'?slot==='off':(t.slot&&slot===t.slot);
      if(!okSlot)return {error:'Föremålet passar inte där.'};
      const why=HANDL.canWear(S,t,slot);if(why)return {error:'Kräver '+why+'.'};
      if(slot==='off'){const m=S.eq.main&&S.inv.find(x=>x.u===S.eq.main),mt=m&&ITEMS[m.id];if(mt&&mt.two)return {error:'Du bär ett tvåhandsvapen och har ingen hand ledig.'}}
      for(const x in S.eq)if(S.eq[x]===i.u)delete S.eq[x];S.eq[slot]=i.u;if(slot==='main'&&t.two)delete S.eq.off;
      S.hp=Math.min(S.hp,calc(S).kp);return {toast:`${t.n} bärs nu.`}},
    unequip(S,a){if(!(a.slot in S.eq))return {error:'Där bär du inget.'};delete S.eq[a.slot];S.hp=Math.min(S.hp,calc(S).kp);return {toast:'Du tog av föremålet.'}},
    // Mixturer och besvärjelser
    // Verkstaden: yrke, ritningar och arbete.
    job(S,a){if(S.job)return {error:'Du har redan ett yrke.'};if(!JOBS.some(x=>x[0]===a.id))return {error:'Okänt yrke.'};S.job={id:a.id,lv:1,xp:0};return {}},
    quitjob(S){S.job=null;S.proj=null;return {}},
    craft(S,a){const j=S.job,r=RECIPES[a.r];if(!j)return {error:'Du har inget yrke.'};if(S.proj)return {error:'Du har redan ett projekt.'};
      if(!Number.isInteger(a.r)||!r||r.job!==j.id||r.lv>j.lv)return {error:'Du kan inte tillverka det.'};
      if(!Object.entries(r.mats).every(([k,n])=>(S.mats[k]||0)>=n))return {error:'Du har inte materialen.'};
      Object.entries(r.mats).forEach(([k,n])=>S.mats[k]-=n);S.proj={r:a.r,done:0};return {}},
    work(S,a,ctx){const j=S.job,pr=S.proj,r=pr&&RECIPES[pr.r];if(!j||!r)return {error:'Du har inget projekt.'};const g=ctx.g;
      const n=Math.min(S.tid,r.rounds-pr.done);if(n<1)return {error:'Du har ingen tid kvar.'};
      const jn=JOBS.find(x=>x[0]===j.id)[1];S.tid-=n;pr.done+=n;j.xp+=n;g.st('work',n);if(S.stats.work>=1000)g.ach('work1k');if(S.stats.work>=10000)g.ach('work10k');
      while(JOBXP[j.lv]&&j.xp>=JOBXP[j.lv]){j.lv++;g.msg(`Ditt yrke ${jn.toLowerCase()} har nått nivå ${j.lv}!`)}
      if(pr.done>=r.rounds){const out=r.out.startsWith('mat:')?MAT[r.out.slice(4)].n:ITEMS[r.out].n;if(r.out.startsWith('mat:'))g.addMat(r.out.slice(4));else g.give(r.out);g.msg(`Du har tillverkat ${out}!`);S.proj=null}
      return {}},
    abort(S){if(!S.proj)return {error:'Du har inget projekt.'};S.proj=null;return {toast:'Projektet är avbrutet. Materialen är förbrukade.'}},
    // Klanens träningslokal: erfarenhet var 12:e timme. ctx.clan kommer från databasen (migrering 013).
    ctrain(S,a,ctx){if(!ctx.clan)return {error:'Du är inte med i någon klan.'};if(S.ctrainT&&ctx.now-S.ctrainT<12*3600e3)return {error:'Du har redan tränat. Vänta tills tiden har gått.'};
      const lv=ctx.clan.tra||1;S.ctrainT=ctx.now;const up=ctx.g.gainXp(60*lv);return {toast:`Du tränade och fick ${60*lv} erfarenhet${up?' och steg i grad!':'.'}`}},
    // Avbryt eller avsluta ett äventyr (läget sparas på servern).
    advquit(S){S.adv=null;return {}},
    // Fördela egenskapspoäng. a.alloc = {egenskap: poäng}.
    alloc(S,a,ctx){const al=a.alloc;if(!al||typeof al!=='object')return {error:'Inga poäng.'};let n=0;
      for(const k in al){const v=al[k];if(!ALLK.includes(k)||!Number.isInteger(v)||v<0)return {error:'Ogiltiga poäng.'};n+=v}
      if(n<1)return {error:'Inga poäng.'};if(n>S.pts)return {error:'Du har inte så många poäng.'};
      const k0=calc(S).kp;for(const k in al)S.base[k]=(S.base[k]||0)+al[k];S.pts-=n;S.hp+=Math.max(0,calc(S).kp-k0);return {toast:`${n} poäng placerade.`,info:{n}}},
    // Avböj en utmaning: publiken muttrar.
    decline(S,a){S.inc=S.inc||[];if(!Number.isInteger(a.i)||!S.inc[a.i])return {error:'Utmaningen finns inte längre.'};S.inc.splice(a.i,1);S.pop=Math.max(0,(S.pop||0)-1);return {toast:'Du avböjde utmaningen. Publiken muttrar.'}},
    // Kejsarens förråd: ta ut ett legendföremål med poletter.
    kejsar(S,a,ctx){const t=ITEMS[a.id];if(!t||!t.legend)return {error:'Föremålet finns inte i förrådet.'};
      const tok=S.legTok||{},c=legendCost(t);for(const k in c)if((tok[k]||0)<c[k])return {error:'Du har inte tillräckligt med poletter.'};
      S.legTok={a:tok.a||0,x:tok.x||0,w:tok.w||0};for(const k in c)S.legTok[k]-=c[k];ctx.g.give(t.id);return {toast:`Du tar ut ${t.n} ur Kejsarens förråd.`}},
    // Biografin. Minst 400 tecken ger bedriften Författare.
    bio(S,a,ctx){const t=String(a.bio??'').slice(0,4000);S.bio=t;if(t.length>=400)ctx.g.ach('bio');return {toast:'Biografin är sparad.'}},
    usemix(S,a,ctx){const i=S.inv.find(x=>x.u===a.u),t=i&&ITEMS[i.id];if(!t||t.cat!=='mix')return {error:'Mixturen finns inte.'};
      if(t.req.lv>S.lvl)return {error:'För låg grad.'};S.mix=S.mix.filter(m=>m.id!==t.id);if(S.mix.length>=3)return {error:'Du kan ha högst tre mixturer aktiva samtidigt.'};
      S.mix.push({id:t.id,until:ctx.now+t.dur*60000});S.inv=S.inv.filter(x=>x!==i);return {toast:`Du dricker ${t.n.toLowerCase()}.`}},
    enchant(S,a){const e=S.inv.find(x=>x.u===a.e),t=e&&ITEMS[e.id],tgt=S.inv.find(x=>x.u===a.tgt),tt=tgt&&ITEMS[tgt.id];
      if(!t||t.cat!=='ench'||!tt)return {error:'Föremålet finns inte.'};if(t.req.lv>S.lvl)return {error:'För låg grad för besvärjelsen.'};
      tgt.ench??=[];if(!((tt.cat==='weapon'||tt.cat==='shield')&&tt.gems&&tt.gems.includes(t.gem)&&tgt.ench.length<(tt.slots||1)&&!tgt.ench.includes(t.id)))return {error:'Besvärjelsen passar inte på föremålet.'};
      tgt.ench.push(t.id);S.inv=S.inv.filter(x=>x!==e);return {toast:`${tt.n} är nu besvärjd med ${t.n.toLowerCase()}.`}},
    // Tärningsspel på värdshuset. Slumpen kommer från servern.
    dice(S,a,ctx){const b=Math.floor(+a.bet||0);if(b<1||b>S.gold)return {error:'Ogiltig insats.'};
      const x=rnd(1,6)+rnd(1,6),h=rnd(1,6)+rnd(1,6),win=x>h;S.gold+=win?b:-b;
      if(win){ctx.g.st('gwin');if(b>=50&&S.stats.gwin>=40)ctx.g.ach('gamble')}else{ctx.g.st('gloss',b);if(S.stats.gloss>2000)ctx.g.ach('gambloss')}
      return {info:{a:x,h,win,b}}},
    // Husdjur hos djurhandlaren
    pet(S,a){const p=PETS.find(x=>x.id===a.pet);if(!p)return {error:'Okänt djur.'};if(S.lvl<p.lv)return {error:'För låg grad.'};if(S.gold<p.price)return {error:'Du har inte råd.'};
      S.gold-=p.price;const o={u:S.nu++,kind:p.id,lvl:1,xp:0,name:''};S.pets.push(o);if(!S.petOn)S.petOn=o.u;return {toast:`Du köpte en ${p.n.toLowerCase()}! Ge den ett namn under Följeslagare.`}},
    // Stadsbyggnader: bidrag med tid, material eller silver. Servern räknar andelen
    // från byggnadens krav (data.js); klienten skickar bara vilken byggnad.
    build(S,a,ctx){const b=BUILD.find(x=>x.id===a.b);if(!b)return {error:'Okänd byggnad.'};const st=(ctx.world.build||{})[b.id]||{lv:1},nx=b.lv[st.lv];
      if(!nx)return {error:'Byggnaden är redan färdig.'};let share=0,msg='';
      if(a.what==='tid'){const n=S.tid;if(n<10)return {error:'Du har för lite tid.'};S.tid=0;ctx.g.st('build',n);share=n/nx.r*.6;msg=`Du bidrog med ${n} rundor.`}
      else if(a.what==='mats'){let gave=0,tot=0;for(const [m,n] of Object.entries(nx.m)){tot+=n;const g=Math.min(S.mats[m]||0,n);if(g){S.mats[m]-=g;gave+=g}}
        if(!gave)return {error:'Du har inga av de material som behövs.'};share=gave/tot*.4;msg=`Du bidrog med ${gave} material.`}
      else if(a.what==='gold'){if(!nx.g)return {error:'Byggnaden behöver inget silver.'};if(S.gold<100)return {error:'Du har inte råd.'};S.gold-=100;share=100/nx.g*.2;msg='Du bidrog med 100 silvermynt.'}
      else return {error:'Okänt bidrag.'};
      ctx.g.ach('build');return {toast:msg,build:{b:b.id,share:Math.min(.25,share)}}},
    // Träningshallen och biblioteket (för gladiatorer utan klan).
    train(S,a,ctx){const id=a.b;if(id!=='tra'&&id!=='bib')return {error:'Okänd anläggning.'};if(S.clan)return {error:'Gladiatorer i klan kan inte använda stadens anläggning.'};
      if((S.cd[id]||0)>ctx.now)return {error:'Du måste vänta innan du kan göra det igen.'};const lv=ctx.bLv(id),cur=BUILD.find(x=>x.id===id).lv[lv-1];
      if(id==='tra'){if(!cur||!cur.xp)return {error:'Träningshallen är inte byggd.'};const g=ctx.g.xpGain(cur.xp);ctx.g.gainXp(g);S.cd.tra=ctx.now+12*3600e3;return {toast:`Du tränar och får ${g} EP.`}}
      if(!cur||!cur.p)return {error:'Biblioteket är inte byggt.'};const k=pick(['str','hal','uth','ini','und']);S.static[k]=(S.static[k]||0)+cur.p;S.cd.bib=ctx.now+cur.cd*3600e3;
      return {toast:`Du studerar och får ${cur.p} statisk${cur.p>1?'a':''} poäng i ${NAMES[k].toLowerCase()}.`}},
  },

  // Krav för att bära ett föremål (som canWear i game.js).
  canWear(S,t,slot){const e=calc(S).e;if(t.req.lv>S.lvl)return 'grad '+t.req.lv;const need=slot==='off'&&t.cat==='weapon'?t.req.str*2:t.req.str;if(t.req.str&&e.str<need)return 'styrka '+need;return ''},

  // Kör en handling. Returnerar {error} eller {toast}.
  run(S,kind,a,ctx){const f=HANDL.A[kind];if(!f)return {error:'Okänd handling.'};if(S.dead)return {error:'Din gladiator är död.'};const r=f(S,a||{},ctx);if(!r.error)HANDL.clan20(S,ctx);return r},
  // Bedriften för 20 dagar i en klan (klanen kommer från databasen när servern kör).
  clan20(S,ctx){if(ctx&&ctx.clan&&ctx.g&&S.clanSince&&(ctx.now-S.clanSince)/864e5>=20)ctx.g.ach('clan20')}
};

// ---- server/strid.js ----
/* ===================== HARENA – strider på servern =====================
   Körs i Edge Function "fight" (och i testerna). Beror på data.js, engine.js,
   rules.js och spel.js. Klienten skickar bara vilken strid och sin taktik.
   Servern läser gladiatorn, laddar KP och tid med serverns klocka, skapar
   seed, kör striden och sparar allt i en transaktion via apply_fight. */

const STRID={
  // Klockslag i rapporten, alltid svensk tid.
  clock:t=>new Date(t).toLocaleTimeString('sv-SE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Stockholm'}),

  // Strider som körs på servern. Fler läggs till ett i taget.
  FLOWS:{
    school(S,g){
      if(g.exam())return {error:'Du har redan tagit gladiatorexamen.'};
      const e=g.fightBlock(10);if(e)return {error:e};
      const lv=S.school,sc=SCHOOL[Math.min(lv,SCHOOL.length)-1];
      const r=g.schoolFight();
      return {won:r.won,rep:r.rep,rounds:r.res.rounds,events:r.res.events,opponent:{n:sc[0],lvl:sc[1],school:lv}};
    },
    beast(S,g,body){
      if(!g.exam())return {error:'Du måste ta gladiatorexamen först.'};
      const i=body.beast;if(!Number.isInteger(i)||i<0||i>=BEASTS.length)return {error:'Okänd best.'};
      const e=g.fightBlock(10);if(e)return {error:e};
      const b=BEASTS[i],r=g.beastFight(i);
      return {won:r.won,rep:r.rep,rounds:r.res.rounds,events:r.res.events,opponent:{n:b.n,lvl:b.lv,beast:i}};
    },
    // Slumpduell: servern slumpar motståndaren (grad mellan din grad −1 och vald maxgrad).
    slump(S,g,body){
      if(!g.exam())return {error:'Du måste ta gladiatorexamen först.'};
      const e=g.fightBlock(10);if(e)return {error:e};
      const max=clamp(Math.floor(+body.max||S.lvl+1),S.lvl,S.lvl+5),r=g.slumpFight(max);
      return {won:r.won,rep:r.rep,rounds:r.res.rounds,events:r.res.events,opponent:{n:r.opp.name,lvl:r.opp.lvl}};
    },
    // Utmaningar mot datorstyrda gladiatorer. Klienten visar listan; servern skapar själva
    // motståndaren med samma namn, ras och grad, men egna egenskaper.
    gen(S,g,body){
      if(!g.exam())return {error:'Du måste ta gladiatorexamen först.'};
      let lvl,race,name,title;
      if(body.src==='inc'){const i=body.i;S.inc=S.inc||[];if(!Number.isInteger(i)||!S.inc[i])return {error:'Utmaningen finns inte längre.'};
        const f=S.inc[i].f||{};lvl=clamp(Math.floor(+f.lvl||S.lvl),Math.max(1,S.lvl-1),S.lvl+2);race=f.race;name=f.name;title='Utmaning från ';
        const e=g.fightBlock(10);if(e)return {error:e};S.inc.splice(i,1)}
      else{lvl=Math.floor(+body.lvl||0);if(lvl<Math.max(1,S.lvl-2)||lvl>Math.min(60,S.lvl+3))return {error:'Ogiltig motståndare.'};race=body.race;name=body.name;title='Utmaning mot ';
        const e=g.fightBlock(10);if(e)return {error:e}}
      if(!PLAYABLE.some(x=>x.id===race))race=undefined;name=String(name||'').slice(0,30)||undefined;
      const opp=genGlad(lvl,{race,n:name}),r=g.duelFight(opp,'pvp',{title:title+opp.name});
      return {won:r.won,rep:r.rep,rounds:r.res.rounds,events:r.res.events,opponent:{n:opp.name,lvl}};
    },
    // Äventyr. Läget (äventyr, nivå, legosoldater) sparas i S.adv på servern.
    adv(S,g,body){
      const ad=ADVENTURES.find(x=>x.id===body.adv);if(!ad)return {error:'Okänt äventyr.'};
      if(!S.adv||S.adv.id!==ad.id){
        if(S.lvl<ad.lo||S.lvl>ad.hi)return {error:'Du har inte rätt grad.'};
        const bots=body.bots;if(!Array.isArray(bots)||bots.length!==2||bots[0]===bots[1]||!bots.every(x=>Number.isInteger(x)&&x>=0&&x<BOTS.length))return {error:'Välj exakt två legosoldater.'};
        S.adv={id:ad.id,stage:0,bots:bots.slice()}}
      if(!ad.lv[S.adv.stage])return {error:'Du har redan klarat äventyret.'};
      const e=g.fightBlock(20);if(e)return {error:e};
      const r=g.advFight(S.adv);if(!r.won)S.adv=null;
      return {won:r.won,rep:r.rep,rounds:r.res.rounds,events:r.res.events,opponent:r.opponent};
    },
    // Daglig batalj. id = 'd' + starttid (hel timme). Körs en gång per gladiator.
    daily(S,g,body){
      const m=/^d(\d{13})$/.exec(String(body.ev||''));if(!m)return {error:'Okänd batalj.'};const t=+m[1];
      if(t%3600000!==0||t>STRID._now||STRID._now-t>6*3600000)return {error:'Bataljen kan inte spelas nu.'};
      if(t<S.born)return {error:'Bataljen startade innan gladiatorn fanns.'};
      S.evDone??=[];if(S.evDone.includes(body.ev))return {error:'Bataljen är redan spelad.'};S.evDone.unshift(body.ev);S.evDone=S.evDone.slice(0,200);
      const hr=+new Date(t).toLocaleString('sv-SE',{hour:'2-digit',hour12:false,timeZone:'Europe/Stockholm'}).slice(0,2),team=hr%2===1;
      const n=team?'Daglig batalj – lag 3 mot 3':'Daglig batalj – 1 mot 1';
      if(S.sick>STRID._now||S.hp<calc(S).kp*.1){g.msg(`${n}: din gladiator kunde inte delta (sjukstugan eller för lite KP).`);return {won:false,rep:'',rounds:0,events:[],opponent:{n,skipped:true}}}
      const r=g.dailyFight({n,team});
      return {won:r.won,rep:r.rep,rounds:r.res.rounds,events:r.res.events,opponent:{n,ev:body.ev}};
    },
    // Utmaning mot en riktig spelare. Försvararen läses från databasen (pre) och får en notis.
    // Lagspel: hämta din belöning från ett avgjort lagspel (en gång per gladiator).
    team:Object.assign(function(S,g,body,tg){
      if(!tg)return {error:'Lagspelet finns inte längre.'};tg={...tg,id:+tg.id};if(tg.status!=='done')return {error:'Lagspelet är inte avgjort.'};
      const me=((tg.result||{}).per||{})[body._uid];if(!me)return {error:'Du var inte med i lagspelet.'};
      S.tgClaimed=S.tgClaimed||[];if(S.tgClaimed.includes(tg.id))return {error:'Belöningen är redan hämtad.'};
      if(S.myTg&&S.myTg.id===tg.id)S.myTg=null;S.tgClaimed=[tg.id,...S.tgClaimed].slice(0,60);
      const won=!!me.won,{xp,gold}=RULES.teamReward(S.lvl,won);S.gold+=gold;const up=g.gainXp(xp);g.st(won?'wins':'loss');g.st('team');g.ach('team');if(won)g.ach('teamwin');
      S.tid=Math.max(0,S.tid-Math.min(S.tid,(tg.result||{}).rounds||5));S.hp=Math.max(1,Math.min(g.K().kp,+me.hp||1));
      const E=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      const rep=(tg.report||'')+`<p class="fin"><b>${E(S.name)}</b> ${won?`vann och får ${xp} erfarenhet och ${gold} silvermynt.`:`förlorade men får ${xp} erfarenhet för mödan.`}${up?` <b>${E(S.name)} stiger till grad ${S.lvl}!</b>`:''}</p>`;
      S.hist.unshift({t:STRID._now,n:'Lagspel: '+tg.name,w:won,rep,c:'team'});S.hist=S.hist.slice(0,50);
      return {won,rep,rounds:(tg.result||{}).rounds||0,events:[],opponent:{n:tg.name,tg:tg.id}};
    },{pre:(db,body)=>Number.isInteger(+body.gid)&&+body.gid>0?db.tgGet(+body.gid):null}),
    real:Object.assign(function(S,g,body,def){
      if(!g.exam())return {error:'Du måste ta gladiatorexamen först.'};
      if(!def||!def.data||!def.data.base)return {error:'Gladiatorn kunde inte laddas.'};
      if(def.user_id===body._uid)return {error:'Du kan inte utmana dig själv.'};
      if(def.data.dead)return {error:'Gladiatorn är död.'};
      S.chal=S.chal||{};const last=S.chal[def.user_id]||0;if(STRID._now-last<2*60000)return {error:'Du har nyss utmanat den gladiatorn. Vänta en stund.'};
      const e=g.fightBlock(10);if(e)return {error:e};
      S.chal[def.user_id]=STRID._now;for(const k in S.chal)if(STRID._now-S.chal[k]>3600000)delete S.chal[k];
      const d=def.data,opp={...d,name:def.name||d.name},pet=(d.pets||[]).find(x=>x.u===d.petOn);
      const Pf=mkF(S,0,g.tacOpt()),E=mkF(opp,1,{give:(d.give??30)/100,tac:d.tac||{p:'nor',s:'nor'},pet:pet&&!(pet.inj>STRID._now)?pet:null});
      const res=battle([Pf],[E]),rep=g.after(res,Pf,'pvp',opp,{title:'Utmaning mot '+opp.name,foes:[E],real:true});
      return {won:res.winA,rep,rounds:res.rounds,events:res.events,opponent:{n:opp.name,lvl:opp.lvl,uid:def.user_id},
        notice:{user_id:def.user_id,from_user:body._uid,text:`${S.name} utmanade ${opp.name} och ${res.winA?'vann':'förlorade'}.`,report:rep,won:!res.winA}};
    },{pre:(db,body)=>/^[0-9a-f-]{36}$/i.test(String(body.defender||''))?db.glad(body.defender):null})
  },

  // Taktiken är det enda klienten får välja, och den gäller bara den här striden.
  // Standardtaktiken (S.tac/S.give, mot odjur S.btac/S.bgive) ändras inte.
  // Okända värden ignoreras.
  // Värden utanför det tillåtna (t.ex. från en gammal sparning) rättas innan servern räknar.
  clampS(S,k){if(!(S.hp<=k.kp))S.hp=k.kp;if(!(S.tid<=k.tidMax))S.tid=k.tidMax;if(!(S.form<=100))S.form=100;if(S.tid<0)S.tid=0},
  fightTac(S,body,beast){
    const base=beast?{p:(S.btac||S.tac).p,s:(S.btac||S.tac).s,give:S.bgive??S.give}:{p:S.tac.p,s:S.tac.s,give:S.give};
    const t=body&&body.tac;
    if(t&&typeof t==='object'){if(PRIM.some(x=>x[0]===t.p))base.p=t.p;if(SEC.some(x=>x[0]===t.s))base.s=t.s}
    if(Number.isFinite(body&&body.give))base.give=Math.max(0,Math.min(100,Math.round(body.give)));
    return base;
  },

  // body: {kind, request_id, tac, give, ...}
  // db: {context(uid, request_id) -> {glad:{data, ver}|null, action:{user_id, response}|null, world},
  //      apply(args) -> svar från apply_fight}
  // context läser allt i en och samma ögonblicksbild av databasen. Är handlingen
  // redan gjord skickas samma svar igen. Blir en annan begäran med samma request_id
  // klar efter läsningen så räknar den här på det gamla läget, och apply_fight ger
  // då det sparade svaret.
  async run({uid,body,db,nowMs,seed}){
    const kind=body&&body.kind,flow=STRID.FLOWS[kind];
    if(!flow)return {ok:false,error:'Okänd strid.'};
    const rid=String(body.request_id||'');
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid))return {ok:false,error:'Ogiltigt request_id.'};
    for(let attempt=0;attempt<3;attempt++){
      const ctx=await db.context(uid,rid),row=ctx&&ctx.glad,prev=ctx&&ctx.action,world=(ctx&&ctx.world)||{};
      if(ctx&&ctx.banned)return {ok:false,error:'Kontot är avstängt.'};
      if(prev){if(prev.user_id!==uid)return {ok:false,error:'Ogiltigt request_id.'};
        return {ok:true,replay:true,ver:row&&row.ver,data:row&&row.data,...(prev.response||{})}}
      if(!row)return {ok:false,error:'Du har ingen gladiator.'};
      const S=SPEL.fix(JSON.parse(JSON.stringify(row.data))),toasts=[];
      const bLv=id=>((world.build||{})[id]||{}).lv||1;
      if(ctx&&'clan' in ctx)S.clanLar=ctx.clan?ctx.clan.lar:0; // lärosalen räknas av databasen (migrering 013)
      const pre=flow.pre?await flow.pre(db,body,uid):null;STRID._now=nowMs;body._uid=uid;
      const out=withRng(seed,()=>{
        const k=calc(S);Object.assign(S,RULES.regen(S,k.kp,k.tidMax,nowMs));S.mix=S.mix.filter(m=>m.until>nowMs);STRID.clampS(S,k);
        const tac=STRID.fightTac(S,body,kind==='beast');
        // Gravgården sparas inte online (inte heller före fas 3), därför world:()=>null.
        const g=SPEL.ctx(S,{toast:t=>toasts.push(t),clock:STRID.clock,bLv,world:()=>null,tac});
        return flow(S,g,body,pre);
      },nowMs);
      if(out.error)return {ok:false,error:out.error};
      const response={won:out.won,rep:out.rep,toasts,events:out.events||[]}; // events: uppspelningen i webbläsaren
      const r=await db.apply({uid,request_id:rid,kind,seed,expected_ver:row.ver,data:S,
        fight:{now:nowMs,won:out.won,rounds:out.rounds,events:out.events,opponent:out.opponent,
               reward:{lvl:[row.data.lvl,S.lvl],xp:[row.data.xp,S.xp],gold:(S.gold||0)-(row.data.gold||0)}},
        response});
      if(r&&r.conflict)continue;
      if(!r||!r.ok)return {ok:false,error:(r&&r.error)||'Striden kunde inte sparas.'};
      if(r.replay)return {ok:true,replay:true,ver:r.ver,data:r.data,...(r.response||{})};
      if(out.notice&&db.notice)await db.notice(out.notice).catch(()=>{});
      if(out.clanOps&&db.clanApply)await db.clanApply(out.clanOps.cid,uid,out.clanOps.ops).catch(e=>console.error('klan',e));
      return {ok:true,ver:r.ver,data:S,...response};
    }
    return {ok:false,error:'Gladiatorn ändrades samtidigt. Försök igen.'};
  }
  ,
  // Klockslaget i Sverige, för köpmän som bara är öppna på natten.
  hour:t=>+new Date(t).toLocaleString('sv-SE',{hour:'2-digit',hour12:false,timeZone:'Europe/Stockholm'}).slice(0,2),

  // Handlingar i staden (fas 4): body {kind:'act', act, request_id, ...}. Samma regler
  // som i webbläsaren (handling.js), med serverns läge, klocka och request_id.
  async act({uid,body,db,nowMs,seed=1}){
    const act=body&&body.act;if(!HANDL.A[act])return {ok:false,error:'Okänd handling.'};
    const rid=String(body.request_id||'');
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid))return {ok:false,error:'Ogiltigt request_id.'};
    for(let attempt=0;attempt<3;attempt++){
      const ctx=await db.context(uid,rid),row=ctx&&ctx.glad,prev=ctx&&ctx.action,world=(ctx&&ctx.world)||{};
      if(ctx&&ctx.banned)return {ok:false,error:'Kontot är avstängt.'};
      if(prev){if(prev.user_id!==uid)return {ok:false,error:'Ogiltigt request_id.'};
        return {ok:true,replay:true,ver:row&&row.ver,data:row&&row.data,...(prev.response||{})}}
      if(!row)return {ok:false,error:'Du har ingen gladiator.'};
      const S=SPEL.fix(JSON.parse(JSON.stringify(row.data))),toasts=[];
      const bLv=id=>((world.build||{})[id]||{}).lv||1;
      const out=withRng(seed,()=>{
        const k=calc(S);Object.assign(S,RULES.regen(S,k.kp,k.tidMax,nowMs));S.mix=S.mix.filter(m=>m.until>nowMs);STRID.clampS(S,k);
        if(ctx&&'clan' in ctx)S.clanLar=ctx.clan?ctx.clan.lar:0;
        const g=SPEL.ctx(S,{toast:t=>toasts.push(t),clock:STRID.clock,bLv,world:()=>null});
        return HANDL.run(S,act,body.args||{},{now:nowMs,bLv,hour:STRID.hour(nowMs),g,world,clan:ctx&&ctx.clan});
      },nowMs);
      if(out.error)return {ok:false,error:out.error};
      const response={toast:out.toast,toasts,info:out.info};
      const r=await db.apply({uid,request_id:rid,kind:'act:'+act,seed,expected_ver:row.ver,data:S,fight:null,response,build:out.build||null});
      if(r&&r.conflict)continue;
      if(!r||!r.ok)return {ok:false,error:(r&&r.error)||'Handlingen kunde inte sparas.'};
      if(r.replay)return {ok:true,replay:true,ver:r.ver,data:r.data,...(r.response||{})};
      return {ok:true,ver:r.ver,data:S,...response,world:r.world||null};
    }
    return {ok:false,error:'Gladiatorn ändrades samtidigt. Försök igen.'};
  }
};

// ---- server/turnering.js ----
/* ===================== HARENA – turneringar på servern =====================
   Spelar en turnering som admin har skapat. Körs i Edge Function "fight"
   (kind tour_run) och i testerna. Beror på data.js, engine.js, rules.js,
   spel.js och server/strid.js. Alla deltagare får full KP inför varje match.
   Resultatet räknas för alla deltagare och sparas i en transaktion. */
const TURN={
  // Rundornas namn, räknat bakifrån.
  roundName(left){return left===2?'final':left<=4?'semifinal':left<=8?'kvartsfinal':'runda'},

  // t: turneringen, parts: [{user_id, fee, data, ver}], world: stadens data.
  // Returnerar {status, updates:[{user_id, ver, data}], result}.
  play(t,parts,world,seed,nowMs){
    return withRng(seed,()=>{
      const bLv=id=>((world.build||{})[id]||{}).lv||1,size=t.team_size||1;
      // Gladiatorerna som de ser ut nu, med KP och tid laddade till starttiden.
      const P=parts.map(p=>{const S=SPEL.fix(JSON.parse(JSON.stringify(p.data))),k=calc(S);Object.assign(S,RULES.regen(S,k.kp,k.tidMax,nowMs));S.mix=S.mix.filter(m=>m.until>nowMs);
        // Vald turneringstaktik (migrering 006), annars standardtaktiken.
        const tac=p.tac?STRID.fightTac(S,{tac:p.tac,give:p.tac.give},false):null;
        return {uid:p.user_id,ver:p.ver,fee:p.fee||0,S,tac,g:SPEL.ctx(S,{toast:()=>{},clock:STRID.clock,bLv,world:()=>null,tac})}});
      const refund=(p,why)=>{p.S.gold=(p.S.gold||0)+p.fee;if(why)p.g.msg(why)};
      const out=status=>({status,updates:P.map(p=>({user_id:p.uid,ver:p.ver,data:p.S})),result:R});
      const R={rounds:[],players:P.map(p=>({uid:p.uid,name:p.S.name})),bots:0};
      // Döda gladiatorer kan inte delta: avgiften tillbaka.
      const alive=P.filter(p=>!p.S.dead);P.filter(p=>p.S.dead).forEach(p=>refund(p,null));
      const cancel=why=>{alive.forEach(p=>refund(p,`${t.name} ställdes in: ${why}. Avgiften har betalats tillbaka.`));R.cancelled=why;return out('cancelled')};
      // Lag (eller ensamma gladiatorer), i slumpad ordning.
      const order=alive.slice();for(let i=order.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
      let units=[];for(let i=0;i<order.length;i+=size)units.push(order.slice(i,i+size).map(p=>({p})));
      const avg=Math.round(alive.reduce((a,p)=>a+p.S.lvl,0)/Math.max(1,alive.length))||t.lo;
      const bot=()=>{R.bots++;const g=genGlad(clamp(avg+rnd(-1,1),t.lo,Math.min(t.hi,60)));return {bot:g}};
      if(t.bots){
        units.forEach(u=>{while(u.length<size)u.push(bot())});
        let n=2;while(n<units.length)n*=2;while(units.length<n)units.push(Array.from({length:size},bot));
      }else{
        if(units.length&&units[units.length-1].length<size&&units.length>1){const last=units.pop();last.forEach((m,i)=>units[i%units.length].push(m))}
      }
      if(units.length<2)return cancel(t.bots?'inga deltagare':'för få anmälda');
      const nameOf=m=>m.p?m.p.S.name:m.bot.name,lvlOf=m=>m.p?m.p.S.lvl:m.bot.lvl;
      const tag=u=>u.map(nameOf);
      // Visas i schemat: namn, grad, ras och om det är en bot.
      const info=u=>u.map(m=>({n:nameOf(m),lv:lvlOf(m),r:m.p?m.p.S.race:m.bot.race,bot:!m.p}));
      P.forEach(p=>{if(!p.S.dead){p.g.st('tour');p.g.ach('tour')}});
      // Utslagsträd. Udda antal: den sista går vidare utan match.
      let left=units;
      while(left.length>1){
        const next=[],round=[],rn=TURN.roundName(left.length);
        for(let i=0;i<left.length;i+=2){
          const A=left[i],B=left[i+1];if(!B){next.push(A);round.push({a:tag(A),ad:info(A),bye:true});continue}
          const fa=[],fb=[];
          const mk=(m,side)=>{if(m.p){if(m.p.S.dead)return null;const k=calc(m.p.S),o=m.p.g.tacOpt();return mkF(m.p.S,side,{...o,hp:k.kp,give:t.death?0:o.give})}
            return mkF(m.bot,side,{give:t.death?0:.15,tac:m.bot.tac})};
          A.forEach(m=>{const f=mk(m,0);if(f){f._m=m;fa.push(f)}});B.forEach(m=>{const f=mk(m,1);if(f){f._m=m;fb.push(f)}});
          let winA,rep='';
          if(!fa.length||!fb.length){winA=fa.length>0}
          else{
            const res=battle(fa,fb,{death:t.death});winA=res.winA;
            const mirror={...res,winA:!res.winA,A:res.B,B:res.A};
            const title=`${t.name}, ${rn}`;
            const realA=fa.filter(f=>f._m.p),realB=fb.filter(f=>f._m.p);
            const opp=(fs)=>({name:nameOf(fs[0]._m),lvl:lvlOf(fs[0]._m)});
            const ex={title,death:t.death,noForm:true,xpMult:1.4,noGold:true,team:size>1};
            realA.forEach(f=>{const r=f._m.p.g.after(res,f,'pvp',opp(fb),{...ex,foes:fb});if(!rep)rep=r});
            realB.forEach(f=>{const r=f._m.p.g.after(mirror,f,'pvp',opp(fa),{...ex,foes:fa});if(!rep)rep=r});
            if(!rep)rep=res.out.join('');
          }
          round.push({a:tag(A),b:tag(B),ad:info(A),bd:info(B),w:winA?0:1,rep});next.push(winA?A:B);
          const loser=winA?B:A;loser.forEach(m=>{if(m.p&&!m.p.S.dead)m.p.g.msg(`Du åkte ut ur ${t.name} (${rn}).`)});
          if(left.length===2){R.second=tag(loser);R._second=loser}
        }
        R.rounds.push(round);left=next;
      }
      const win=left[0];R.winner=tag(win);R.winUids=win.filter(m=>m.p).map(m=>m.p.uid);R.teams=units.map(info);
      // Prispotten: avgifterna plus arrangörens pott. 70 % till segraren, 30 % till tvåan.
      const pot=alive.reduce((a,p)=>a+p.fee,0)+(t.pot_extra||0);R.pot=pot;
      const share=(u,amount)=>{const real=u.filter(m=>m.p&&!m.p.S.dead);if(!real.length)return 0;const each=Math.floor(amount/real.length);real.forEach(m=>{m.p.S.gold=(m.p.S.gold||0)+each});return each};
      const second=R._second;delete R._second;
      const p1=share(win,second?Math.round(pot*.7):pot),p2=second?share(second,pot-Math.round(pot*.7)):0;
      R.prize={first:p1,second:p2,item:t.prize_item||null};
      win.forEach(m=>{if(!m.p||m.p.S.dead)return;const S=m.p.S,g=m.p.g;g.st('tourwin');g.ach('tourwin');
        if(t.prize_item&&ITEMS[t.prize_item])S.inv.push({u:S.nu++,id:t.prize_item,ench:[]});
        if(t.legend){S.merits??={};(S.merits.legend??=[]).push({t:nowMs,n:t.name});g.ach('legend');
          // Legendens belöning: 60 egenskapspoäng och poletter till Kejsarens förråd.
          S.pts=(S.pts||0)+60;S.legTok??={a:0,x:0,w:0};for(const k in LEGEND_TOK)S.legTok[k]=(S.legTok[k]||0)+LEGEND_TOK[k];
          g.msg(`Du har vunnit ${t.name} och kröns till legend! Du får 60 egenskapspoäng och poletter till Kejsarens förråd.`)}
        g.msg(`Du vann ${t.name} och fick ${p1} silvermynt${t.prize_item&&ITEMS[t.prize_item]?' och '+ITEMS[t.prize_item].n.toLowerCase():''}!`)});
      if(second)second.forEach(m=>{if(m.p&&!m.p.S.dead&&p2)m.p.g.msg(`Du kom tvåa i ${t.name} och fick ${p2} silvermynt.`)});
      // Är "Återställ efter turneringsstrid" avbockad blir turneringstaktiken den nya standardtaktiken.
      P.forEach(p=>{if(p.tac&&p.S.tacReset===false){p.S.tac={p:p.tac.p,s:p.tac.s};p.S.give=p.tac.give}});
      return out('done');
    },nowMs);
  },

  // body: {kind:'tour_run', tournament}. Vem som helst som är inloggad får starta
  // en turnering vars starttid har passerat; resultatet blir detsamma oavsett vem.
  async run({body,db,nowMs,seed}){
    const id=body.tournament;if(!Number.isInteger(id)||id<1)return {ok:false,error:'Okänd turnering.'};
    for(let attempt=0;attempt<5;attempt++){
      const c=await db.tourContext(id),t=c&&c.t;
      if(!t)return {ok:false,error:'Okänd turnering.'};
      if(t.status!=='open')return {ok:true,status:t.status};
      const start=Date.parse(t.starts_at);if(nowMs<start)return {ok:true,status:'open',wait:start-nowMs};
      const r=TURN.play(t,c.signups||[],c.world||{},seed,start);
      r.result.seed=seed; // sparas så att turneringen kan spelas om och kontrolleras
      const a=await db.applyTour({id,status:r.status,updates:r.updates,result:r.result});
      if(a&&a.conflict)continue;
      if(!a||!a.ok)return {ok:false,error:(a&&a.error)||'Turneringen kunde inte sparas.'};
      return {ok:true,status:a.status||r.status};
    }
    return {ok:false,error:'Deltagarna ändrades medan turneringen spelades. Försök igen.'};
  }
};

// ---- server/lagspel.js ----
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

// ---- server/klan.js ----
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

// ---- server/deno.js ----
/* Edge Function "fight": tar emot anropet, kontrollerar spelaren och kör STRID.run.
   Serverns nyckel (SUPABASE_SERVICE_ROLE_KEY) finns bara här på servern och
   sätts automatiskt av Supabase. Den skickas aldrig till webbläsaren. */
const SB_URL=Deno.env.get('SUPABASE_URL'),SERVICE=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{...CORS,'Content-Type':'application/json'}});
async function rest(path,opt={}){
  const r=await fetch(SB_URL+path,{...opt,headers:{apikey:SERVICE,Authorization:'Bearer '+SERVICE,'Content-Type':'application/json'}});
  const t=await r.text();if(!r.ok)throw new Error(path+' '+r.status+' '+t);return t?JSON.parse(t):null;
}
const DB={
  async context(uid,rid){return rest('/rest/v1/rpc/fight_context',{method:'POST',body:JSON.stringify({p_uid:uid,p_request_id:rid})})},
  async glad(uid){const r=await rest(`/rest/v1/gladiators?user_id=eq.${uid}&select=user_id,name,data`);return r&&r[0]||null},
  // Försvararens notis. Med migrering 019 sparar databasen försvaret i gladiatorn direkt.
  async notice(n){try{return await rest('/rest/v1/rpc/defense_notice',{method:'POST',body:JSON.stringify({p_uid:n.user_id,p_from:n.from_user||null,p_text:String(n.text).slice(0,500),p_report:String(n.report||'').slice(0,200000),p_won:!!n.won})})}
    catch(e){return DB.notice0(n)}},
  async notice0(n){return rest('/rest/v1/notices',{method:'POST',body:JSON.stringify({user_id:n.user_id,from_user:n.from_user||null,kind:'defense',text:String(n.text).slice(0,500),report:String(n.report||'').slice(0,200000),won:!!n.won})})},
  async tgGet(id){const r=await rest(`/rest/v1/team_games?id=eq.${id}&select=id,host,name,settings,slots,status,result,report`);return r&&r[0]||null},
  async applyTeam(id,rep,res){return rest('/rest/v1/rpc/apply_team',{method:'POST',body:JSON.stringify({p_gid:id,p_report:rep,p_result:res})})},
  async clanContext(cid){return rest('/rest/v1/rpc/clan_context',{method:'POST',body:JSON.stringify({p_cid:cid})})},
  async clanApply(cid,uid,ops){return rest('/rest/v1/rpc/clan_apply',{method:'POST',body:JSON.stringify({p_cid:cid,p_uid:uid,p_ops:ops})})},
  async tourContext(id){return rest('/rest/v1/rpc/tour_context',{method:'POST',body:JSON.stringify({p_tid:id})})},
  async applyTour(a){return rest('/rest/v1/rpc/apply_tournament',{method:'POST',body:JSON.stringify({p_tid:a.id,p_status:a.status,p_updates:a.updates,p_result:a.result})})},
  async apply(a){if(!a.fight)return rest('/rest/v1/rpc/apply_action',{method:'POST',body:JSON.stringify({p_uid:a.uid,p_request_id:a.request_id,p_kind:a.kind,p_expected_ver:a.expected_ver,p_data:a.data,p_response:a.response,p_build:a.build?a.build.b:null,p_share:a.build?a.build.share:null})});
    return rest('/rest/v1/rpc/apply_fight',{method:'POST',body:JSON.stringify({p_uid:a.uid,p_request_id:a.request_id,p_kind:a.kind,p_seed:a.seed,p_expected_ver:a.expected_ver,p_data:a.data,p_fight:a.fight,p_response:a.response})})}
};
// Vem är spelaren? Avgörs av Supabase Auth utifrån spelarens token, aldrig av något klienten skriver.
async function userId(req){
  const tok=(req.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');if(!tok)return null;
  const r=await fetch(SB_URL+'/auth/v1/user',{headers:{apikey:SERVICE,Authorization:'Bearer '+tok}});
  if(!r.ok)return null;const u=await r.json();return u&&typeof u.id==='string'&&/^[0-9a-f-]{36}$/i.test(u.id)?u.id:null;
}
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:CORS});
  if(req.method!=='POST')return reply({ok:false,error:'Fel metod.'},405);
  const uid=await userId(req);if(!uid)return reply({ok:false,error:'Inte inloggad.'},401);
  let body;try{body=await req.json()}catch(e){return reply({ok:false,error:'Ogiltig begäran.'},400)}
  const seed=crypto.getRandomValues(new Uint32Array(1))[0];
  try{
    if(body&&body.kind==='act')return reply(await STRID.act({uid,body,db:DB,nowMs:Date.now(),seed}));
    if(body&&body.kind==='cmon_start')return reply(await KLAN.monStart({uid,body,db:DB,nowMs:Date.now(),seed}));
    if(body&&body.kind==='tg_run')return reply(await LAG.run({uid,body,db:DB,nowMs:Date.now(),seed}));
    if(body&&body.kind==='tour_run')return reply(await TURN.run({body,db:DB,nowMs:Date.now(),seed}));
    return reply(await STRID.run({uid,body,db:DB,nowMs:Date.now(),seed}))}
  catch(e){console.error(e);return reply({ok:false,error:'Serverfel. Försök igen.'},500)}
});
