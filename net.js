/* ===================== HARENA – onlinelager (Supabase) ===================== */
const NET={on:false,sb:null,user:null,profile:null,ver:0,token:null};
(()=>{const c=window.HARENA_CONFIG||{};if(c.url&&c.key&&window.supabase){NET.sb=window.supabase.createClient(c.url,c.key);NET.on=true;NET.sb.auth.onAuthStateChange((e,s)=>{NET.token=s?s.access_token:null})}})();
const nq=async p=>{const {data,error,count}=await p;if(error)throw new Error(error.message);return count!=null&&data==null?count:data};
Object.assign(NET,{
 async session(){const {data}=await NET.sb.auth.getSession();NET.user=data.session?data.session.user:null;NET.token=data.session?data.session.access_token:null;NET.profile=NET.user?await nq(NET.sb.from('profiles').select('*').eq('id',NET.user.id).maybeSingle()):null;return NET.user},
 async signUp(username,email,pw){const taken=await nq(NET.sb.from('profiles').select('id').ilike('username',username).limit(1));if(taken.length)throw new Error('Profilnamnet är upptaget.');const {data,error}=await NET.sb.auth.signUp({email,password:pw,options:{data:{username}}});if(error)throw new Error(error.message);await NET.session();return data},
 async signIn(email,pw){const {error}=await NET.sb.auth.signInWithPassword({email,password:pw});if(error)throw new Error(error.message==='Invalid login credentials'?'Fel e-post eller lösenord.':error.message);return NET.session()},
 async signOut(){await NET.sb.auth.signOut();NET.user=null;NET.profile=null},
 async loadGlad(){await NET.loadProt();const r=await nq(NET.sb.from('gladiators').select('data,ver').eq('user_id',NET.user.id).maybeSingle());NET.ver=r?r.ver:0;if(r)NET.keepSrv(r.data);return r?r.data:null},
 // Låsta fält (protected_fields, migrering 014 och 015) ändras bara av servern. Webbläsaren räknar
 // ändå fram t.ex. KP och tid lokalt för att visa dem. Vid sparning skickas därför serverns senaste
 // värden för de fälten, så att sparningen inte ändrar dem (och inte behöver laddas om).
 prot:null,srv:null,
 async loadProt(){if(NET.prot)return;try{const r=await nq(NET.sb.from('protected_fields').select('key'));NET.prot=(r||[]).map(x=>x.key)}catch(e){NET.prot=[]}},
 keepSrv(d){if(!d||!NET.prot||!NET.prot.length){NET.srv=null;return}const o={};NET.prot.forEach(k=>{if(k in d)o[k]=JSON.parse(JSON.stringify(d[k]))});NET.srv={dead:d.dead,o}},
 payload(S){const sv=NET.srv;if(!sv||(sv.dead&&!S.dead))return S; // en ny gladiator skickas som den är (servern sätter startvärden)
  const p={...S};NET.prot.forEach(k=>{if(k in sv.o)p[k]=sv.o[k];else delete p[k]});
  // Bara i testerna (window.__LAS): ett låst fält som webbläsaren har ändrat på annat sätt än genom
  // den lokala återhämtningen (KP, tid, form, mixturer) skulle gå förlorat. Det blir ett fel i testet.
  if(window.__LAS&&!window.__lasOk){const lok=['hp','tid','form','laddT','formT','mix','sick'],bad=NET.prot.filter(k=>!lok.includes(k)&&JSON.stringify(S[k])!==JSON.stringify(sv.o[k]));
   if(bad.length)setTimeout(()=>{throw new Error('LAS: webbläsaren ändrade '+bad.join(', '))})}
  return p},
 // Sparning med versionskontroll. Svarar {ok, ver, ignored, data} eller {ok:false, conflict:true, ver, data}.
 // Strid på servern (Edge Function "fight"). Samma request_id används vid nytt försök,
 // så att en strid aldrig räknas två gånger om svaret går förlorat på vägen.
 async fight(body){const req={...body,request_id:crypto.randomUUID()};let last=null;
  for(let i=0;i<3;i++){
   const {data,error}=await NET.sb.functions.invoke('fight',{body:req});
   if(!error)return data;
   const st=error.context&&error.context.status;
   if(st&&st<500){let j=null;try{j=await error.context.json()}catch(e){}return j||{ok:false,error:'Striden nekades.'}}
   last=error;await new Promise(r=>setTimeout(r,600*(i+1)))}
  throw last||new Error('Servern svarar inte')},
 // Turneringar (migrering 004). Avgifter dras i databasen; svaret har gladiatorns nya läge.
 async reloadProfile(){if(!NET.user)return null;const r=await nq(NET.sb.from('profiles').select('*').eq('id',NET.user.id).limit(1));if(r[0])NET.profile=r[0];return NET.profile},
 async tours(){const list=await nq(NET.sb.from('tournaments').select('*').order('starts_at',{ascending:false}).limit(60));
  const ids=list.map(t=>t.id);const sign=ids.length?await nq(NET.sb.from('tournament_signups').select('*').in('tournament_id',ids)):[];return {list,sign}},
 async tourCreate(p){const {data,error}=await NET.sb.rpc('tour_create',{p});if(error)throw new Error(error.message);return data},
 async tourSignup(id){const {data,error}=await NET.sb.rpc('tour_signup',{p_tid:id});if(error)throw new Error(error.message);return data},
 async tourLeave(id){const {data,error}=await NET.sb.rpc('tour_leave',{p_tid:id});if(error)throw new Error(error.message);return data},
 async tourTactic(id,tac){const {data,error}=await NET.sb.rpc('tour_tactic',{p_tid:id,p_tac:tac});if(error)throw new Error(error.message);return data},
 async tourCancel(id){const {data,error}=await NET.sb.rpc('tour_cancel',{p_tid:id});if(error)throw new Error(error.message);return data},
 async saveGlad(S){const pl=NET.payload(S);NET.sent=JSON.parse(JSON.stringify(pl));const {data,error}=await NET.sb.rpc('save_gladiator',{expected_ver:NET.ver,payload:pl});if(error)throw new Error(error.message);return data},
 // Sista sparningen när sidan stängs. keepalive gör att webbläsaren inte avbryter den (gäller bara mindre än 64 kB).
 saveGladOnClose(S){const c=window.HARENA_CONFIG||{};if(!NET.token||!c.url)return false;const body=JSON.stringify({expected_ver:NET.ver,payload:NET.payload(S)});
  try{fetch(c.url+'/rest/v1/rpc/save_gladiator',{method:'POST',keepalive:body.length<63000,headers:{apikey:c.key,Authorization:'Bearer '+NET.token,'Content-Type':'application/json'},body});return true}catch(e){return false}},
 async deleteGlad(){NET.srv=null;const r=await nq(NET.sb.from('gladiators').delete().eq('user_id',NET.user.id));NET.ver=0;return r},
 async others(lo,hi){return nq(NET.sb.from('gladiators').select('user_id,name,race,lvl,wins,losses,clan,updated_at,data').neq('user_id',NET.user.id).eq('dead',false).gte('lvl',lo).lte('lvl',hi).order('updated_at',{ascending:false}).limit(25))},
 // Sök gladiator: filter på namn, grad, ras, utan klan och online. 25 per sida.
 async search2(f){let q=NET.sb.from('gladiators').select('user_id,name,race,lvl,wins,losses,clan,updated_at').eq('dead',false).gte('lvl',f.lo||1).lte('lvl',f.hi||100);
  if(f.q)q=q.ilike('name',`%${f.q.replace(/[%_]/g,'')}%`);if(f.race)q=q.eq('race',f.race);if(f.noClan)q=q.is('clan',null);
  if(f.online)q=q.gte('updated_at',new Date(Date.now()-5*60000).toISOString());
  const page=f.page||0,list=await nq(q.order('lvl',{ascending:false}).order('name').range(page*25,page*25+25));
  const ids=list.map(r=>r.user_id),cids=[...new Set(list.map(r=>r.clan).filter(Boolean))];
  const [pr,cl]=await Promise.all([ids.length?nq(NET.sb.from('profiles').select('id,merits').in('id',ids)):[],cids.length?nq(NET.sb.from('clans').select('id,name').in('id',cids)):[]]);
  list.forEach(r=>{const p=pr.find(x=>x.id===r.user_id);r.legend=!!(p&&p.merits&&p.merits.legend&&p.merits.legend.length);const c=cl.find(x=>x.id===r.clan);r.clanName=c?c.name:''});
  return {list:list.slice(0,25),more:list.length>25}},
 async search(q){return nq(NET.sb.from('gladiators').select('user_id,name,race,lvl,wins,losses,clan,updated_at').ilike('name',`%${q.replace(/[%_]/g,'')}%`).eq('dead',false).order('lvl',{ascending:false}).limit(40))},
 async gladOf(uid){const r=await nq(NET.sb.from('gladiators').select('*').eq('user_id',uid).maybeSingle());return r},
 async top(){return nq(NET.sb.from('gladiators').select('user_id,name,race,lvl,wins,losses,pop,clan,dead,updated_at').order('lvl',{ascending:false}).order('wins',{ascending:false}).limit(100))},
 async meritsTop(){return nq(NET.sb.from('profiles').select('id,username,merits').limit(1000))},
 async online(){const {count}=await NET.sb.from('gladiators').select('user_id',{count:'exact',head:true}).gte('updated_at',new Date(Date.now()-5*60000).toISOString());return count||0},
 async world(){const r=await nq(NET.sb.from('world').select('data').eq('id',1).maybeSingle());return r?r.data:{}},
 async contribute(b,share){const {data,error}=await NET.sb.rpc('contribute',{building:b,share:Math.min(.25,share)});if(error)throw new Error(error.message);return data},
 async notices(){return nq(NET.sb.from('notices').select('*').eq('seen',false).order('created_at').limit(30))},
 async claim(id){const {data,error}=await NET.sb.rpc('claim_notice',{nid:id});if(error)throw new Error(error.message);return data},
 async notify(to,text){return nq(NET.sb.from('notices').insert({user_id:to,from_user:NET.user.id,text:text.slice(0,500),kind:'info'}))},
 // Utmaning av riktig spelare: registreras före striden, rapporten skickas efter.
 async startChallenge(defender){return NET.rpc('start_challenge',{defender})},
 async sendDefense(cid,text,report,defenderWon){return NET.rpc('send_defense',{cid,txt:text.slice(0,500),rep:report,defender_won:defenderWon})},
 async letters(){return nq(NET.sb.from('letters').select('*').or(`to_user.eq.${NET.user.id},from_user.eq.${NET.user.id}`).order('created_at',{ascending:false}).limit(60))},
 async unread(){const {count}=await NET.sb.from('letters').select('id',{count:'exact',head:true}).eq('to_user',NET.user.id).eq('read',false);return count||0},
 async sendLetter(to,subject,body){return nq(NET.sb.from('letters').insert({from_user:NET.user.id,to_user:to,subject,body}))},
 async markRead(id){return nq(NET.sb.from('letters').update({read:true}).eq('id',id))},
 async delLetter(id){return nq(NET.sb.from('letters').delete().eq('id',id))},
 async profiles(ids){if(!ids.length)return[];return nq(NET.sb.from('profiles').select('id,username').in('id',[...new Set(ids)]))},
 async userByName(n){const r=await nq(NET.sb.from('profiles').select('id,username').ilike('username',n).limit(1));return r[0]||null},
 // Admin (migrering 020). Databasen släpper bara igenom admin: skrivloggen och kassaboken är bara läsbara för admin.
 async adminPlayers(){const [g,p]=await Promise.all([nq(NET.sb.from('gladiators').select('user_id,name,race,lvl,dead,updated_at,data').order('updated_at',{ascending:false}).limit(300)),nq(NET.sb.from('profiles').select('id,username,banned,banned_reason,is_admin,merits').limit(1000))]);
  const pm=Object.fromEntries(p.map(x=>[x.id,x]));return g.map(x=>({uid:x.user_id,name:x.name,race:x.race,lvl:x.lvl,dead:x.dead,at:x.updated_at,gold:(x.data||{}).gold||0,bank:(x.data||{}).bank||0,acc:(pm[x.user_id]||{}).username||'',banned:!!(pm[x.user_id]||{}).banned,reason:(pm[x.user_id]||{}).banned_reason||'',admin:!!(pm[x.user_id]||{}).is_admin}))},
 async adminLedger(uid){return nq(NET.sb.from('ledger').select('*').eq('user_id',uid).order('id',{ascending:false}).limit(40))},
 async adminLog(uid){let q=NET.sb.from('write_log').select('*').order('id',{ascending:false}).limit(60);if(uid)q=q.eq('user_id',uid);return nq(q)},
 async adminIgnored(){return nq(NET.sb.from('write_log').select('*').neq('ignored','{}').order('id',{ascending:false}).limit(60))},
 async adminBan(uid,on,reason){const {data,error}=await NET.sb.rpc('admin_ban',{p_uid:uid,p_on:on,p_reason:reason||''});if(error)throw new Error(error.message);return data},
 async postNews(title,body){return nq(NET.sb.from('news').insert({title,body,author:NET.profile.username}).select().single())},
 async threads(){return nq(NET.sb.from('threads').select('*').order('last_at',{ascending:false}).limit(40))},
 async posts(t){return nq(NET.sb.from('posts').select('*').eq('thread_id',t).order('created_at').limit(200))},
 async newThread(title,body){const t=await nq(NET.sb.from('threads').insert({user_id:NET.user.id,title,last_by:NET.profile.username}).select().single());await nq(NET.sb.from('posts').insert({thread_id:t.id,user_id:NET.user.id,body}));return t},
 async reply(t,body){return nq(NET.sb.from('posts').insert({thread_id:t,user_id:NET.user.id,body}))},
 async news(){return nq(NET.sb.from('news').select('*').order('created_at',{ascending:false}).limit(5))},
 async votes(){return nq(NET.sb.from('votes').select('user_id,choice'))},
 async vote(c){return nq(NET.sb.from('votes').insert({user_id:NET.user.id,choice:c}))},
 async clans(){return nq(NET.sb.from('clans').select('*').order('created_at'))},
 async clanMembers(id){return nq(NET.sb.from('gladiators').select('user_id,name,race,lvl,wins,losses,updated_at,data').eq('clan',id).order('lvl',{ascending:false}))},
 async tgList(){return nq(NET.sb.from('team_games').select('id,host,name,settings,slots,status,created_at,done_at,result').order('created_at',{ascending:false}).limit(60))},
 async tgGet(id){return nq(NET.sb.from('team_games').select('*').eq('id',id).maybeSingle())},
 async tgCreate(name,settings,entry){const r=await nq(NET.sb.from('team_games').insert({host:NET.user.id,name,settings,slots:[{...entry,uid:NET.user.id,team:0,ready:false}]}).select('*'));return r[0]},
 async tgSlot(id,slot){return NET.rpc('tg_slot',{gid:id,patch:slot})},
 async tgChat(id,t){return NET.rpc('tg_chat',{gid:id,txt:t})},
 async tgFinish(id,rep,res){return NET.rpc('tg_finish',{gid:id,rep,res})},
 async tgMine(since){return nq(NET.sb.from('team_games').select('id,name,result,report,done_at,slots').eq('status','done').gte('done_at',new Date(since).toISOString()).contains('slots',JSON.stringify([{uid:NET.user.id}])).limit(20))},
 async clanGet(id){return nq(NET.sb.from('clans').select('*').eq('id',id).maybeSingle())},
 async clanSave(id,ver,data){return NET.rpc('clan_update',{cid:id,expected_ver:ver,newdata:data})},
 async rpc(fn,args){const {data,error}=await NET.sb.rpc(fn,args);if(error)throw new Error(error.message);return data},
 async myClan(){const r=await nq(NET.sb.from('gladiators').select('clan').eq('user_id',NET.user.id).maybeSingle());return r?r.clan:null},
 async userIdByGlad(name){const r=await nq(NET.sb.from('gladiators').select('user_id,name,clan').ilike('name',name).limit(1));return r&&r[0]||null},
 async auctions(){return nq(NET.sb.from('auctions').select('*').order('created_at',{ascending:false}).limit(100))},
 // Auktioner på servern (migrering 008). Svaren har gladiatorns nya läge {ok, ver, data} eller {ok:false, error}.
 async aucOpen(){return nq(NET.sb.from('auctions').select('*').eq('status','open').order('ends_at',{ascending:true}).limit(500))},
 async aucDone(){return nq(NET.sb.from('auctions').select('*').in('status',['sold','unsold']).order('done_at',{ascending:false}).limit(100))},
 async aucRpc(fn,args){const {data,error}=await NET.sb.rpc(fn,args);if(error)throw new Error(error.message);return data},
 aucCreate(o){return NET.aucRpc('auction_create',{p_u:o.u??null,p_mat:o.mat??null,p_qty:o.qty??null,p_start:o.start,p_buyout:o.buyout??null,p_hours:o.hours,p_name:o.name})},
 aucBid(id,amount){return NET.aucRpc('auction_bid',{p_aid:id,p_amount:amount})},
 aucBuyout(id){return NET.aucRpc('auction_buyout',{p_aid:id})},
 aucWithdraw(id){return NET.aucRpc('auction_withdraw',{p_aid:id})},
 aucSettle(){return NET.aucRpc('auction_settle',{}).catch(()=>0)},
 async sell(item,price){return nq(NET.sb.from('auctions').insert({seller:NET.user.id,seller_name:NET.profile.username,item,price}))},
 async withdraw(id){return nq(NET.sb.from('auctions').delete().eq('id',id).eq('seller',NET.user.id).select())},
 async buy(id){const {data,error}=await NET.sb.rpc('buy_auction',{aid:id});if(error)throw new Error(error.message);return data}
});
