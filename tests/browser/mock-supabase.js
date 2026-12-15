/* Attrapp av supabase-js för webbläsartester. Används bara av tests/browser/.
   Tabellerna sparas i localStorage så att flera flikar delar samma "databas".
   Funktionerna efterliknar databasfunktionerna i supabase/migrations/000_init.sql
   i de delar klienten är beroende av (version, konflikt, ignorerade fält). */
// Testerna läser rapporten direkt: stäng av uppspelningen (utom där window.__LIVE är satt).
try{const _cl=localStorage.clear.bind(localStorage);const off=()=>{if(!window.__LIVE){localStorage.setItem('harena.live','0');if(!localStorage.getItem('harena.utseende'))localStorage.setItem('harena.utseende','pergament')}else if(!localStorage.getItem('harena.utseende'))localStorage.setItem('harena.utseende','modern')};off();localStorage.clear=()=>{_cl();off()}}catch(e){}

(function(){
  const KEY='__mockdb';
  const blank=()=>({seq:1,users:[],profiles:[],gladiators:[],notices:[],letters:[],threads:[],posts:[],news:[],votes:[],
    world:[{id:1,data:{}}],clans:[],auctions:[],team_games:[],challenges:[],protected:window.__LAS?['gold','bank','inv','eq','mats','job','proj','adv','evDone','tgClaimed','chal','ctrainT','xp','lvl','pts','base','static','stats','school','pop','race','hp','tid','form','sick','laddT','formT','pets','petOn','mix','cd','travel','nu','legTok','ach','hist']:[],log:[],tournaments:[],tournament_signups:[]});
  const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))||blank()}catch(e){return blank()}};
  const store=T=>localStorage.setItem(KEY,JSON.stringify(T));
  const sessKey='__mocksess';
  let session=(()=>{try{return JSON.parse(localStorage.getItem(sessKey))}catch(e){return null}})();
  const setSess=s=>{session=s;localStorage.setItem(sessKey,JSON.stringify(s));listeners.forEach(f=>f('SIGNED_IN',s))};
  const listeners=[];
  const pk={gladiators:'user_id',votes:'user_id',profiles:'id',clans:'id'};
  const uid=()=>session&&session.user.id;
  const clone=x=>JSON.parse(JSON.stringify(x));
  const nowIso=()=>new Date().toISOString();

  function Q(t){this.t=t;this.f=[];this.op='select';this.lim=null;this.one=null;this.head=false;this.cnt=false}
  const P=Q.prototype;
  P.select=function(c,o){this.ret=true;if(o&&o.head)this.head=true;if(o&&o.count)this.cnt=true;return this};
  ['eq','neq','gte','lte','ilike','in','or','contains'].forEach(m=>P[m]=function(a,b){this.f.push([m,a,b]);return this});
  P.order=function(){return this};P.limit=function(n){this.lim=n;return this};P.range=function(a,b){this.lim=b+1;return this};P.is=function(a,b){this.f.push(['is',a,b]);return this};
  P.maybeSingle=function(){this.one='maybe';return this};P.single=function(){this.one='single';return this};
  P.insert=function(r){this.op='insert';this.rows=Array.isArray(r)?r:[r];return this};
  P.upsert=function(r){this.op='upsert';this.rows=[r];return this};
  P.update=function(r){this.op='update';this.patch=r;return this};P.delete=function(){this.op='delete';return this};
  const match=(r,[m,a,b])=>m==='eq'?r[a]==b:m==='neq'?r[a]!=b:m==='gte'?r[a]>=b:m==='lte'?r[a]<=b
    :m==='ilike'?new RegExp('^'+String(b).replace(/%/g,'.*')+'$','i').test(r[a]||''):m==='in'?b.includes(r[a])
    :m==='or'?a.split(',').some(x=>{const [k,,v]=x.split('.');return r[k]==v})
    :m==='is'?(r[a]??null)===b:m==='contains'?JSON.parse(b).every(o=>(r[a]||[]).some(s=>Object.keys(o).every(k=>s[k]==o[k]))):true;
  // Skrivrätter som i migreringen: inga direkta insert/update på gladiators och clans, ingen update på team_games.
  const DENY={gladiators:['insert','upsert','update'],clans:['insert','upsert','update','delete'],team_games:['update','upsert'],write_log:['insert','update','delete']};
  P.then=function(res,rej){const T=load();let out,err=null;
    if((DENY[this.t]||[]).includes(this.op)){err={message:'permission denied for table '+this.t}}
    else{let rows=this.t==='protected_fields'?(T.protected||[]).map(key=>({key})):(T[this.t]||(T[this.t]=[]));
    if(this.op==='insert'){
      if(this.t==='notices'&&this.rows.some(r=>r.kind!=='info'||r.gold||r.from_user!==uid()))err={message:'new row violates row-level security policy for table "notices"'};
      else{const defs=this.t==='team_games'?{status:'open',chat:[],report:null,result:null}:{};const added=this.rows.map(r=>({id:pk[this.t]?undefined:T.seq++,created_at:nowIso(),ver:0,...defs,...r}));rows.push(...added);out=added}}
    else{let sel=rows.filter(r=>this.f.every(f=>match(r,f)));
      if(this.op==='update'){sel.forEach(r=>Object.assign(r,this.patch));out=sel}
      else if(this.op==='delete'){T[this.t]=rows.filter(r=>!sel.includes(r));out=sel}
      else{out=sel;if(this.lim)out=out.slice(0,this.lim)}}}
    if(!err)store(T);
    out=clone(out||[]);let data=this.one?(out[0]||null):out;if(this.head)data=null;
    return Promise.resolve({data:err?null:data,error:err||(this.one==='single'&&!out[0]?{message:'not found'}:null),count:this.cnt?out.length:null}).then(res,rej)};

  const keep=(d,src,k)=>{d=clone(d);if(k in src)d[k]=clone(src[k]);else delete d[k];return d};
  const rpc={
    save_gladiator(T,{expected_ver,payload}){if(!uid())throw 'Inte inloggad';if(!payload.name||!payload.race)throw 'Namn eller ras saknas';
      const g=T.gladiators.find(x=>x.user_id===uid());
      if(!g){if((expected_ver||0)!==0)return {ok:false,conflict:true,ver:0,data:null};
        let ins=[];if(T.protected.length){const nowms=Date.now(),ST={gold:120,bank:0,inv:[],eq:{},mats:{},job:null,proj:null,adv:null,evDone:[],tgClaimed:[],chal:{},ctrainT:0,xp:0,lvl:1,pts:0,static:{},stats:{},school:1,pop:0,sick:0,form:100,laddT:nowms,formT:nowms,pets:[],petOn:null,mix:[],cd:{},travel:{},nu:1,legTok:{},ach:[],hist:[]};
          payload=clone(payload);T.protected.forEach(k=>{if(k in ST){if(JSON.stringify(payload[k])!==JSON.stringify(ST[k]))ins.push(k);payload[k]=clone(ST[k])}})}
        T.gladiators.push({user_id:uid(),name:payload.name,race:payload.race,lvl:payload.lvl||1,wins:(payload.stats||{}).wins||0,losses:(payload.stats||{}).loss||0,dead:!!payload.dead,data:payload,ver:1,updated_at:nowIso(),clan:null});
        T.log.push({user:uid(),source:'client',changed:Object.keys(payload)});return {ok:true,ver:1,ignored:ins,data:ins.length?clone(payload):null}}
      if(g.ver!==expected_ver)return {ok:false,conflict:true,ver:g.ver,data:g.data};
      let merged=clone(payload);const ign=[],wasNew=!!(g.data.dead&&!payload.dead);
      // Som migrering 014: en ny gladiator (den gamla är död) får startvärden i skyddade fält.
      const nowms=Date.now(),START={gold:120,bank:0,inv:[],eq:{},mats:{},job:null,proj:null,adv:null,evDone:[],tgClaimed:[],chal:{},ctrainT:0,xp:0,lvl:1,pts:0,static:{},stats:{},school:1,pop:0,sick:0,form:100,laddT:nowms,formT:nowms,pets:[],petOn:null,mix:[],cd:{},travel:{},nu:1,legTok:{},ach:[],hist:[]};
      // (laddT, formT och born får serverns klocka; skillnader där räknas inte som fusk i testet)
      if(g.data.dead&&!payload.dead)T.protected.forEach(k=>{if(k in START){if(JSON.stringify(payload[k])!==JSON.stringify(START[k]))ign.push(k);merged[k]=clone(START[k])}});
      else T.protected.forEach(k=>{if(JSON.stringify(payload[k])!==JSON.stringify(g.data[k])){ign.push(k);merged=keep(merged,g.data,k)}});
      Object.assign(g,{name:merged.name,race:merged.race,lvl:merged.lvl||1,wins:(merged.stats||{}).wins||0,losses:(merged.stats||{}).loss||0,dead:!!merged.dead,data:merged,ver:g.ver+1,updated_at:nowIso()});
      T.log.push({user:uid(),source:'client',ignored:ign});
      // LAS=1: varje fält som webbläsaren försöker ändra blir ett JavaScript-fel i testet.
      if(window.__LAS&&ign.length&&!window.__lasOk&&!wasNew)setTimeout(()=>{throw new Error('LAS: webbläsaren försökte ändra '+ign.join(', '))});
      return {ok:true,ver:g.ver,ignored:ign,data:ign.length?merged:null}},
    admin_set(T,{p_data}){const p=T.profiles.find(x=>x.id===uid());if(!p||!p.is_admin)throw 'Bara admin.';const g=T.gladiators.find(x=>x.user_id===uid());g.data=clone(p_data);g.lvl=p_data.lvl||g.lvl;g.ver++;return {ok:true,ver:g.ver,data:clone(g.data)}},
    claim_notice(T,{nid}){const n=T.notices.find(x=>x.id===nid&&x.user_id===uid()&&!x.seen);if(!n)return null;n.seen=true;return n},
    contribute(T,{building,share}){const w=T.world[0].data;w.build=w.build||{};const b=w.build[building]||{lv:1,p:0};b.p+=share;if(b.p>=1){b.lv++;b.p=0}w.build[building]=b;return w},
    buy_auction(T,{aid}){const a=T.auctions.find(x=>x.id===aid);if(!a)throw 'varan är redan såld';const g=T.gladiators.find(x=>x.user_id===uid());
      if((g.data.gold||0)<a.price)throw 'du har inte råd';g.data.gold-=a.price;g.data.inv.push({...a.item,u:g.data.nu++});g.ver++;
      T.notices.push({id:T.seq++,user_id:a.seller,from_user:uid(),kind:'sale',gold:a.price,seen:false,text:'såld',created_at:nowIso()});T.auctions=T.auctions.filter(x=>x!==a);return {data:g.data,ver:g.ver}},
    start_challenge(T,{defender}){if(defender===uid())throw 'Du kan inte utmana dig själv';if(T.challenges.some(c=>c.attacker===uid()&&c.defender===defender&&Date.now()-c.at<120000))throw 'Du har nyss utmanat den gladiatorn. Vänta en stund.';
      const id=T.seq++;T.challenges.push({id,attacker:uid(),defender,used:false,at:Date.now()});return id},
    send_defense(T,{cid,txt,rep,defender_won}){const c=T.challenges.find(x=>x.id===cid);if(!c||c.attacker!==uid()||c.used)throw 'Ingen giltig utmaning';c.used=true;
      T.notices.push({id:T.seq++,user_id:c.defender,from_user:uid(),kind:'defense',text:txt,report:rep,won:defender_won,gold:0,seen:false,created_at:nowIso()});return null},
    // Klanens silver och förråd som i migrering 010 (förenklat).
    clan_donate(T,{cid,amount}){const c=T.clans.find(x=>x.id===cid),g=T.gladiators.find(x=>x.user_id===uid());if(!c||g.clan!==cid)return {ok:false,error:'Du är inte med i klanen.'};if(g.data.gold<amount)return {ok:false,error:'Du har inte så mycket silver.'};
      g.data.gold-=amount;g.ver++;c.data.bank=(c.data.bank||0)+amount;c.ver++;return {ok:true,ver:g.ver,data:clone(g.data)}},
    clan_tax(T,{cid}){const c=T.clans.find(x=>x.id===cid),g=T.gladiators.find(x=>x.user_id===uid());const day=new Date().toDateString();c.data.taxPaid??={};if(c.data.taxPaid[uid()]===day)return {ok:true,ver:g.ver,data:clone(g.data),paid:0};
      c.data.taxPaid[uid()]=day;const n=Math.min(500,Math.floor(g.data.gold*(c.data.tax||0)/100));g.data.gold-=n;g.ver++;c.data.bank=(c.data.bank||0)+n;c.ver++;return {ok:true,ver:g.ver,data:clone(g.data),paid:n}},
    clan_store_put(T,{cid,p_u}){const c=T.clans.find(x=>x.id===cid),g=T.gladiators.find(x=>x.user_id===uid());const it=g.data.inv.find(i=>i.u===p_u);if(!it)return {ok:false,error:'Föremålet finns inte.'};if(Object.values(g.data.eq).includes(p_u))return {ok:false,error:'Du bär föremålet.'};
      g.data.inv=g.data.inv.filter(i=>i!==it);g.ver++;c.data.store=[...(c.data.store||[]),{id:it.id,ench:it.ench||[],by:g.data.name}];c.ver++;return {ok:true,ver:g.ver,data:clone(g.data)}},
    clan_work(T,{cid,b,p_r,p_sm}){const c=T.clans.find(x=>x.id===cid),g=T.gladiators.find(x=>x.user_id===uid());c.data.build??={};const p=c.data.build[b]||(c.data.build[b]={lv:1,r:0,sm:0});
      const rr=Math.min(p_r,g.data.tid),ss=Math.min(p_sm,g.data.gold);g.data.tid-=rr;g.data.gold-=ss;g.ver++;p.r+=rr;p.sm+=ss;c.ver++;return {ok:true,ver:g.ver,data:clone(g.data),lv:p.lv}},
    clan_mine(T,{cid}){return 0},
    clan_store_take(T,{cid,idx}){const c=T.clans.find(x=>x.id===cid),g=T.gladiators.find(x=>x.user_id===uid());const it=(c.data.store||[])[idx];if(!it)return {ok:false,error:'Föremålet finns inte längre.'};
      c.data.store.splice(idx,1);c.ver++;g.data.inv.push({u:g.data.nu++,id:it.id,ench:it.ench||[]});g.ver++;return {ok:true,ver:g.ver,data:clone(g.data)}},
    clan_create(T,{cid,cname,cmotto}){if(T.gladiators.find(g=>g.user_id===uid()).clan)throw 'Du är redan med i en klan';T.clans.push({id:cid,name:cname,motto:cmotto,leader:uid(),created_at:nowIso(),data:{allowApps:true,bank:0,tax:0},ver:0});const gg=T.gladiators.find(g=>g.user_id===uid());gg.clan=cid;if(gg.data.gold<200)throw 'Det kostar 200 silvermynt att grunda en klan';gg.data.gold-=200;gg.ver++;return null},
    clan_update(T,{cid,expected_ver,newdata}){const c=T.clans.find(x=>x.id===cid);if(!c)throw 'Klanen finns inte';if(c.ver!==expected_ver)return null;
      let d=keep(newdata,c.data,'apps');if(c.leader!==uid()){['ranks','mrank','invites','allowApps','tax','news','bio'].forEach(k=>{d=keep(d,c.data,k)})}
      ['store','taxPaid','build','mineDay','bank','mon','battles','contrib'].forEach(k=>{d=keep(d,c.data,k)});c.data=d;c.ver++;return clone(c)},
    clan_apply(){return null},clan_member(){return null},clan_reject(){return null},clan_pay(){return null},
    tg_join(T,{gid,team,entry}){const g=T.team_games.find(x=>x.id===gid);g.slots.push({...entry,uid:uid(),team,ready:false});g.ver++;return null},
    tg_leave(T,{gid}){const g=T.team_games.find(x=>x.id===gid);if(!g)return null;if(g.host===uid())T.team_games=T.team_games.filter(x=>x!==g);else{g.slots=g.slots.filter(s=>s.uid!==uid());g.ver++}return null},
    tg_slot(T,{gid,patch}){const g=T.team_games.find(x=>x.id===gid);const i=g.slots.findIndex(s=>s.uid===uid());if(i<0)throw 'Du är inte med i lagspelet';const p=clone(patch);delete p.uid;delete p.team;g.slots[i]={...g.slots[i],...p};g.ver++;return clone(g)},
    tg_chat(T,{gid,txt}){const g=T.team_games.find(x=>x.id===gid);const me=T.gladiators.find(x=>x.user_id===uid());g.chat=[...(g.chat||[]),{at:Date.now(),name:me?me.name:'?',t:String(txt).slice(0,200)}].slice(-60);g.ver++;return clone(g)},
    // Turneringar som i migrering 004 (förenklat).
    // Auktioner som i migrering 008 (förenklat).
    auction_create(T,{p_u,p_mat,p_qty,p_start,p_buyout,p_hours,p_name}){const g=T.gladiators.find(x=>x.user_id===uid()),d=g.data;
      if(!(p_start>=1))return {ok:false,error:'Ogiltigt startpris.'};if(p_buyout!=null&&p_buyout<p_start)return {ok:false,error:'Utköpspriset måste vara minst startpriset.'};
      let item,kind='item',qty=1;
      if(p_mat){if(!((d.mats[p_mat]||0)>=p_qty&&p_qty>=1))return {ok:false,error:'Du har inte så mycket av materialet.'};d.mats[p_mat]-=p_qty;item={id:p_mat,n:p_name};kind='mat';qty=p_qty}
      else{const it=d.inv.find(i=>i.u===p_u);if(!it)return {ok:false,error:'Föremålet finns inte.'};if(Object.values(d.eq).includes(p_u))return {ok:false,error:'Du bär föremålet. Ta av det först.'};if((it.ench||[]).length)return {ok:false,error:'Besvärjda föremål är bundna och kan inte auktioneras.'};d.inv=d.inv.filter(i=>i!==it);item={id:it.id,n:p_name}}
      T.auctions.push({id:T.seq++,seller:uid(),seller_name:d.name,item,price:p_start,kind,qty,start_price:p_start,buyout:p_buyout,bid:null,bidder:null,bidder_name:null,bids:0,last_bid_at:null,ends_at:new Date(Date.now()+p_hours*36e5).toISOString(),status:'open',created_at:new Date().toISOString()});
      g.ver++;return {ok:true,ver:g.ver,data:clone(d)}},
    auction_bid(T,{p_aid,p_amount}){const a=T.auctions.find(x=>x.id===p_aid),g=T.gladiators.find(x=>x.user_id===uid());if(!a||a.status!=='open')return {ok:false,error:'Auktionen är avslutad.'};
      if(a.seller===uid())return {ok:false,error:'Du kan inte bjuda på din egen vara.'};const minb=a.bid==null?a.start_price:a.bid+Math.max(1,Math.ceil(a.bid*.05));if(p_amount<minb)return {ok:false,error:'Budet måste vara minst '+minb+' sm.'};
      if(a.buyout!=null&&p_amount>=a.buyout)return rpc.auction_buyout(T,{p_aid});if(g.data.gold<p_amount)return {ok:false,error:'Du har inte råd.'};
      g.data.gold-=p_amount;g.ver++;if(a.bidder){const pb=T.gladiators.find(x=>x.user_id===a.bidder);if(pb){pb.data.gold+=a.bid;pb.ver++}}
      Object.assign(a,{bid:p_amount,bidder:uid(),bidder_name:g.data.name,bids:a.bids+1,last_bid_at:new Date().toISOString()});return {ok:true,ver:g.ver,data:clone(g.data)}},
    auction_buyout(T,{p_aid}){const a=T.auctions.find(x=>x.id===p_aid),g=T.gladiators.find(x=>x.user_id===uid());if(!a||a.status!=='open')return {ok:false,error:'Varan är redan såld.'};
      if(a.seller===uid())return {ok:false,error:'Du kan inte köpa din egen vara.'};if(g.data.gold<a.buyout)return {ok:false,error:'Du har inte råd.'};
      if(a.bidder){const pb=T.gladiators.find(x=>x.user_id===a.bidder);if(pb){pb.data.gold+=a.bid;pb.ver++}}
      g.data.gold-=a.buyout;if(a.kind==='mat')g.data.mats[a.item.id]=(g.data.mats[a.item.id]||0)+a.qty;else g.data.inv.push({u:g.data.nu++,id:a.item.id,ench:[]});g.ver++;
      const sg=T.gladiators.find(x=>x.user_id===a.seller);if(sg){sg.data.gold+=a.buyout;sg.ver++}Object.assign(a,{status:'sold',winner:uid(),winner_name:g.data.name,bid:a.buyout,done_at:new Date().toISOString()});return {ok:true,ver:g.ver,data:clone(g.data)}},
    auction_withdraw(T,{p_aid}){const a=T.auctions.find(x=>x.id===p_aid),g=T.gladiators.find(x=>x.user_id===uid());if(!a||a.seller!==uid()||a.status!=='open')return {ok:false,error:'Auktionen kan inte dras tillbaka.'};if(a.bidder)return {ok:false,error:'Det finns redan bud.'};
      if(a.kind==='mat')g.data.mats[a.item.id]=(g.data.mats[a.item.id]||0)+a.qty;else g.data.inv.push({u:g.data.nu++,id:a.item.id,ench:[]});g.ver++;a.status='withdrawn';a.done_at=new Date().toISOString();return {ok:true,ver:g.ver,data:clone(g.data)}},
    auction_settle(T){let n=0;for(const a of T.auctions){if(a.status!=='open'||Date.parse(a.ends_at)>Date.now())continue;n++;const to=a.bidder||a.seller,g=T.gladiators.find(x=>x.user_id===to);
      if(g){if(a.kind==='mat')g.data.mats[a.item.id]=(g.data.mats[a.item.id]||0)+a.qty;else g.data.inv.push({u:g.data.nu++,id:a.item.id,ench:[]});g.ver++}
      if(a.bidder){const sg=T.gladiators.find(x=>x.user_id===a.seller);if(sg){sg.data.gold+=a.bid;sg.ver++}a.status='sold';a.winner_name=a.bidder_name}else a.status='unsold';a.done_at=new Date().toISOString()}return n},
    tour_create(T,{p}){const me=T.profiles.find(x=>x.id===uid());if(!me||!me.is_admin)throw 'Bara admin kan skapa turneringar';
      if(Date.parse(p.starts_at)<Date.now()+12*60000)throw 'Starttiden måste vara minst 12 minuter fram';
      T.tournaments=T.tournaments||[];const t={id:T.seq++,name:p.name,lo:p.lo,hi:p.hi,races:p.races&&p.races.length?p.races:null,team_size:p.team_size||1,max_slots:p.max_slots,fee:p.fee||0,pot_extra:p.pot_extra||0,prize_item:p.prize_item||null,death:!!p.death,bots:!!p.bots,legend:!!p.legend,starts_at:new Date(p.starts_at).toISOString(),status:'open',result:null};T.tournaments.push(t);return t.id},
    tour_signup(T,{p_tid}){const t=T.tournaments.find(x=>x.id===p_tid),g=T.gladiators.find(x=>x.user_id===uid());T.tournament_signups=T.tournament_signups||[];
      if(!t||t.status!=='open')return {ok:false,error:'Turneringen är inte öppen.'};if(Date.now()>Date.parse(t.starts_at)-11*60000)return {ok:false,error:'Anmälan har stängt.'};
      if(T.tournament_signups.some(x=>x.tournament_id===p_tid&&x.user_id===uid()))return {ok:false,error:'Du är redan anmäld.'};
      if(g.data.lvl<t.lo||g.data.lvl>t.hi)return {ok:false,error:'Din grad passar inte turneringen.'};if((g.data.gold||0)<t.fee)return {ok:false,error:'Du har inte råd med avgiften.'};
      T.tournament_signups.push({tournament_id:p_tid,user_id:uid(),name:g.data.name,race:g.data.race,lvl:g.data.lvl,fee:t.fee});g.data.gold-=t.fee;g.ver++;return {ok:true,ver:g.ver,data:clone(g.data)}},
    tour_leave(T,{p_tid}){const t=T.tournaments.find(x=>x.id===p_tid),g=T.gladiators.find(x=>x.user_id===uid());if(t.death)return {ok:false,error:'En dödsmatch går inte att lämna.'};
      const i=T.tournament_signups.findIndex(x=>x.tournament_id===p_tid&&x.user_id===uid());if(i<0)return {ok:false,error:'Du är inte anmäld.'};const s=T.tournament_signups.splice(i,1)[0];g.data.gold+=s.fee;g.ver++;return {ok:true,ver:g.ver,data:clone(g.data)}},
    tour_tactic(T,{p_tid,p_tac}){const s=T.tournament_signups.find(x=>x.tournament_id===p_tid&&x.user_id===uid());if(!s)return {ok:false,error:'Du är inte anmäld.'};s.tac={p:p_tac.p,s:p_tac.s,give:p_tac.give};return {ok:true}},
    admin_ban(T,{p_uid,p_on,p_reason}){const me=T.profiles.find(x=>x.id===uid());if(!me||!me.is_admin)throw 'Bara admin.';if(p_uid===uid())throw 'Du kan inte stänga av dig själv.';const p=T.profiles.find(x=>x.id===p_uid);if(!p)throw 'Spelaren finns inte.';p.banned=!!p_on;p.banned_reason=p_on?p_reason:null;return {ok:true}},
    bet_place(T,{p_tid,p_pick,p_amount}){const t=T.tournaments.find(x=>x.id===p_tid);if(!t||t.status!=='open')return {ok:false,error:'Turneringen är inte öppen.'};
      if(Date.now()>Date.parse(t.starts_at)-11*60000)return {ok:false,error:'Vadslagningen har stängt.'};
      if(!T.tournament_signups.some(x=>x.tournament_id===p_tid&&x.user_id===p_pick))return {ok:false,error:'Gladiatorn är inte anmäld till turneringen.'};
      const g=T.gladiators.find(x=>x.user_id===uid());if(!(p_amount>=1))return {ok:false,error:'Ange en insats.'};if((g.data.gold||0)<p_amount)return {ok:false,error:'Du har inte så mycket silver.'};
      g.data.gold-=p_amount;g.ver++;(T.bets??=[]).push({id:T.seq++,tournament_id:p_tid,user_id:uid(),pick:p_pick,amount:p_amount,payout:null});return {ok:true,ver:g.ver,data:clone(g.data)}},
    bet_pool(T,{p_tid}){const b=(T.bets||[]).filter(x=>x.tournament_id===p_tid),per={};b.forEach(x=>per[x.pick]=(per[x.pick]||0)+x.amount);
      return {total:b.reduce((a,x)=>a+x.amount,0),per,mine:b.filter(x=>x.user_id===uid()).map(x=>({pick:x.pick,amount:x.amount,payout:x.payout}))}},
    tour_cancel(T,{p_tid}){const t=T.tournaments.find(x=>x.id===p_tid);T.tournament_signups.filter(x=>x.tournament_id===p_tid).forEach(s=>{const g=T.gladiators.find(x=>x.user_id===s.user_id);g.data.gold+=s.fee;g.ver++});t.status='cancelled';t.result={cancelled:'Inställd av arrangören'};betSettle(T,t);return true},
    tg_finish(T,{gid,rep,res}){const g=T.team_games.find(x=>x.id===gid);if(g.host!==uid())throw 'Bara värden kan starta lagspelet';if(g.status!=='open')return clone(g);Object.assign(g,{status:'done',report:rep,result:res,done_at:nowIso()});g.ver++;return clone(g)}
  };
  const clanOf=(T,u)=>{const g=T.gladiators.find(x=>x.user_id===u);const c=g&&g.clan&&T.clans.find(x=>x.id===g.clan);return c?{id:c.id,lar:((c.data.build||{}).lar||{}).lv||1,tra:((c.data.build||{}).tra||{}).lv||1}:null};
  const clanCtx=async cid=>{const T=load();const c=T.clans.find(x=>x.id===cid);if(!c)return {clan:null,members:[]};
    return {clan:{id:c.id,name:c.name,leader:c.leader,data:clone(c.data||{})},members:T.gladiators.filter(g=>g.clan===cid&&!g.dead).sort((a,b)=>b.lvl-a.lvl).map(g=>({user_id:g.user_id,name:g.name,race:g.race,lvl:g.lvl,data:clone(g.data)}))}};
  const clanApply=async(cid,u,ops)=>{const T=load();const c=T.clans.find(x=>x.id===cid);const d=c.data=c.data||{};const now=Date.now();let killed=false;
    const log=t=>{d.log=[{at:now,t},...(d.log||[])].slice(0,200)};
    if(ops.battle){d.battles=[ops.battle,...(d.battles||[])].slice(0,15);d.bank=(d.bank||0)+Math.max(0,ops.battle.gain||0);if(ops.battle.won)(ops.battle.uids||[]).forEach(u=>{const p=T.profiles.find(x=>x.id===u);if(p){p.merits=p.merits||{};p.merits.cwin=(p.merits.cwin||0)+1}})}
    if(ops.monAdd){const act=(d.mon||[]).filter(x=>x.hp>0&&now-x.at<3*864e5);if(act.length>=2)return {ok:false,error:'Klanen har redan två aktiva vidunder.'};d.mon=[ops.monAdd,...act]}
    if(ops.monHit){const m=(d.mon||[]).find(x=>x.id===ops.monHit.id);if(!m)return {ok:false,error:'Vidundret finns inte längre.'};if(m.hp<=0)return {ok:false,error:'Vidundret är redan besegrat.'};
      if(m.used>=m.tries)return {ok:false,error:'Inga försök kvar.'};if(now-((m.by||{})[u]||0)<864e5)return {ok:false,error:'Du har redan attackerat i dag.'};
      m.hp=Math.max(0,m.hp-Math.max(0,ops.monHit.dealt));m.used++;m.by={...(m.by||{}),[u]:now};if(m.hp<=0){killed=true;d.bank=(d.bank||0)+m.rw;log(`${m.n} är besegrat! Kassan fick ${m.rw} silvermynt`)}}
    (ops.log||[]).forEach(log);c.ver++;store(T);window.__clanOps=[...(window.__clanOps||[]),ops];return {ok:true,killed}};
  // Vadslagning (migrering 017): samma regler som harena_bets_settle.
  const betSettle=(T,t)=>{const bets=(T.bets||[]).filter(b=>b.tournament_id===t.id&&b.payout==null);if(!bets.length)return;
    const add=(u,n)=>{const g=T.gladiators.find(x=>x.user_id===u);if(g){g.data.gold=(g.data.gold||0)+n;g.ver++}};
    const note=(u,text)=>T.notices.push({id:T.seq++,user_id:u,kind:'info',text,gold:0,seen:false,created_at:nowIso()});
    const R=t.result||{},win=R.winUids||[],players=(R.players||[]).map(x=>x.uid);
    bets.forEach(b=>{if(t.status==='cancelled'||!players.includes(b.pick)){b.payout=b.amount;add(b.user_id,b.amount);note(b.user_id,`Ditt vad på ${t.name} betalades tillbaka (${b.amount} sm).`)}});
    const left=bets.filter(b=>b.payout==null),pot=left.reduce((a,b)=>a+b.amount,0);if(!pot)return;const wins=left.filter(b=>win.includes(b.pick)).reduce((a,b)=>a+b.amount,0);
    if(!wins){left.forEach(b=>{b.payout=b.amount;add(b.user_id,b.amount);note(b.user_id,'Ingen satsade på segraren.')});return}
    const fee=Math.floor(pot*.05);left.forEach(b=>{if(win.includes(b.pick)){b.payout=Math.floor(b.amount*(pot-fee)/wins);add(b.user_id,b.payout);note(b.user_id,`Du vann ${b.payout} sm på vadslagningen i ${t.name}!`)}else{b.payout=0;note(b.user_id,'Du förlorade ditt vad.')}})};
  window.__mock={load,store,blank,reset(){localStorage.removeItem(KEY)}};
  window.supabase={createClient:()=>({
    from:t=>new Q(t),
    // Edge Function "fight": kör samma serverkod (server/strid.js) mot attrappens tabeller.
    // window.__dropReply=n: servern gör klart striden men svaret "försvinner" n gånger.
    functions:{invoke:async(name,{body})=>{
      if(name!=='fight')return {data:null,error:{message:'okänd funktion'}};
      if(body&&body.kind==='act'){const me2=uid();const db2={
          context:async(u,rid)=>{const T=load();const g=T.gladiators.find(x=>x.user_id===u),a=(T.actions||{})[rid];return {glad:g?{data:clone(g.data),ver:g.ver}:null,action:a?clone(a):null,world:clone((T.world[0]||{}).data||{}),clan:clanOf(T,u)}},
          apply:async a=>{const T=load();T.actions??={};const g=T.gladiators.find(x=>x.user_id===a.uid);
            if(T.actions[a.request_id]){const p=T.actions[a.request_id];return {ok:true,replay:true,ver:g.ver,data:clone(g.data),response:p.response}}
            if(g.ver!==a.expected_ver)return {ok:false,conflict:true,ver:g.ver};
            g.data=clone(a.data);g.ver++;T.actions[a.request_id]={user_id:a.uid,response:a.response};T.log.push({user_id:a.uid,source:'server',actor:'apply_fight'});
            let w=null;if(a.build){w=T.world[0].data;w.build??={};const bb=w.build[a.build.b]||(w.build[a.build.b]={lv:1,p:0});bb.p=(bb.p||0)+Math.min(.25,a.build.share);if(bb.p>=1){bb.lv++;bb.p=0}w=clone(w)}
            store(T);return {ok:true,ver:g.ver,response:a.response,world:w}}};
        window.__actCalls=(window.__actCalls||0)+1;
        return {data:await STRID.act({uid:me2,body:clone(body),db:db2,nowMs:Date.now()}),error:null}}
      if(body&&body.kind==='tour_run'){const db={
          tourContext:async id=>{const T=load();const t=T.tournaments.find(x=>x.id===id);return {t:clone(t),signups:(T.tournament_signups||[]).filter(x=>x.tournament_id===id).map(s=>{const g=T.gladiators.find(x=>x.user_id===s.user_id);return {user_id:s.user_id,fee:s.fee,tac:s.tac||null,data:clone(g.data),ver:g.ver}}),world:clone((T.world[0]||{}).data||{})}},
          applyTour:async a=>{const T=load();const t=T.tournaments.find(x=>x.id===a.id);if(t.status!=='open')return {ok:true,status:t.status};
            for(const u of a.updates){const g=T.gladiators.find(x=>x.user_id===u.user_id);if(g.ver!==u.ver)return {ok:false,conflict:true}}
            for(const u of a.updates){const g=T.gladiators.find(x=>x.user_id===u.user_id);g.data=clone(u.data);g.ver++}t.status=a.status;t.result=a.result;betSettle(T,t);store(T);return {ok:true,status:a.status}}};
        window.__tourRuns=(window.__tourRuns||0)+1;
        return {data:await TURN.run({body:clone(body),db,nowMs:Date.now(),seed:(Math.random()*4294967296)>>>0}),error:null}}
      if(!uid())return {data:null,error:{context:{status:401,json:async()=>({ok:false,error:'Inte inloggad.'})}}};
      const me=uid();
      const db={
        context:async(u,rid)=>{const T=load();const g=T.gladiators.find(x=>x.user_id===u),a=(T.actions||{})[rid];
          return {glad:g?{data:clone(g.data),ver:g.ver}:null,action:a?clone(a):null,world:clone((T.world[0]||{}).data||{}),clan:clanOf(T,u)}},
        apply:async a=>{const T=load();T.actions??={};T.fights??=[];const g=T.gladiators.find(x=>x.user_id===a.uid);
          if(T.actions[a.request_id]){const p=T.actions[a.request_id];if(p.user_id!==a.uid)throw 'request_id tillhör en annan spelare';return {ok:true,replay:true,ver:g.ver,data:clone(g.data),response:p.response}}
          if(g.ver!==a.expected_ver)return {ok:false,conflict:true,ver:g.ver};
          g.data=clone(a.data);g.ver++;g.lvl=a.data.lvl;g.dead=!!a.data.dead;
          T.actions[a.request_id]={user_id:a.uid,response:a.response};T.fights.push({user_id:a.uid,request_id:a.request_id,seed:a.seed,won:a.fight.won});
          T.log.push({user_id:a.uid,source:'server',actor:'apply_fight'});store(T);return {ok:true,ver:g.ver,response:a.response}}};
      Object.assign(db,{
        glad:async u=>{const T=load();const g=T.gladiators.find(x=>x.user_id===u);return g?{user_id:u,name:g.name,data:clone(g.data)}:null},
        notice:async n=>{const T=load();T.notices.push({id:T.seq++,user_id:n.user_id,from_user:n.from_user,kind:'defense',text:n.text,report:n.report,won:n.won,gold:0,seen:false,applied:true,created_at:nowIso()});
          const g=T.gladiators.find(x=>x.user_id===n.user_id);if(g&&!g.data.dead){const d=g.data,k=n.won?'wins':'loss';d.stats=d.stats||{};d.stats[k]=(d.stats[k]||0)+1;d.hist=[{t:Date.now(),n:'Försvar: '+n.text,w:!!n.won,rep:n.report,c:'utm'},...(d.hist||[])].slice(0,50);g.ver++}store(T)},
        tgGet:async id=>{const T=load();const g=T.team_games.find(x=>x.id===id);return g?clone(g):null},
        clanContext:clanCtx,clanApply,
        applyTeam:async(id,rep,res)=>{const T=load();const g=T.team_games.find(x=>x.id===id);if(g.status==='open'){g.status='done';g.report=rep;g.result=res;g.done_at=nowIso();g.ver++;store(T)}return clone(g)}});
      if(body&&body.kind==='cmon_start')return {data:await KLAN.monStart({uid:me,body:clone(body),db,nowMs:Date.now(),seed:(Math.random()*4294967296)>>>0}),error:null};
      if(body&&body.kind==='tg_run'){window.__tgRuns=(window.__tgRuns||0)+1;return {data:await LAG.run({uid:me,body:clone(body),db,nowMs:Date.now(),seed:(Math.random()*4294967296)>>>0}),error:null}}
      window.__kinds=[...(window.__kinds||[]),body&&body.kind];
      const r=await STRID.run({uid:me,body:clone(body),db,nowMs:Date.now(),seed:(Math.random()*4294967296)>>>0});
      globalThis.LASTEV=null; // den riktiga servern är en annan dator: webbläsaren får bara det som svaret innehåller
      window.__fnCalls=(window.__fnCalls||0)+1;
      if(window.__dropReply>0){window.__dropReply--;return {data:null,error:{message:'Failed to fetch',context:null}}}
      return {data:r,error:null}}},
    rpc:(n,a)=>{const T=load();try{if(!rpc[n])throw 'okänd funktion '+n;const r=rpc[n](T,a||{});store(T);return Promise.resolve({data:r==null?null:clone(r),error:null})}catch(e){return Promise.resolve({data:null,error:{message:String(e)}})}},
    auth:{
      onAuthStateChange(f){listeners.push(f);return {data:{subscription:{unsubscribe(){}}}}},
      getSession:async()=>({data:{session}}),
      signUp:async({email,password,options})=>{const T=load();const u={id:'u'+(T.users.length+1),email,created_at:nowIso()};T.users.push({...u,password});
        T.profiles.push({id:u.id,username:options.data.username,is_admin:!!(options.data.admin)});store(T);setSess({user:u,access_token:'tok-'+u.id});return{data:{user:u,session},error:null}},
      signInWithPassword:async({email,password})=>{const T=load();const u=T.users.find(x=>x.email===email&&x.password===password);if(!u)return{error:{message:'Invalid login credentials'}};
        setSess({user:{id:u.id,email:u.email,created_at:u.created_at},access_token:'tok-'+u.id});return{error:null}},
      signOut:async()=>{session=null;localStorage.removeItem(sessKey);return{}}}})};
  window.HARENA_CONFIG={url:'http://mock.invalid',key:'x'};
})();
