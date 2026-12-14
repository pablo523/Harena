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
