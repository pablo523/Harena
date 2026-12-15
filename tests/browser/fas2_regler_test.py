# Fas 2: kör hela spelets belöningslogik (after, tick, gainXp, lagspel) i webbläsaren
# med spelet som det var före fas 2 och med det nya, med samma slump och klocka,
# och jämför gladiatorn och stridsrapporten efter varje strid.
# Kör från repots rot: python3 tests/browser/fas2_regler_test.py
import os, re, json, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FIX = os.path.join(ROOT, 'tests', 'engine', 'fixtures')
SEED = '''<script>(()=>{let a=12345;Math.random=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};
let T=1797000000000;Date.now=()=>T;window.__clock=ms=>{T+=ms};})()</script>'''

def page(name, files):
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf8').read()
    html = re.sub(r'<script src="vendor/supabase/[^"]*"></script>\n?', '', html)
    html = html.replace('<head>', '<head>' + SEED + "<script>try{localStorage.setItem('harena.utseende','pergament')}catch(e){}</script>", 1)  # reglerna jämförs utan 3D-scenen
    for src, path in files.items():
        js = open(path, encoding='utf8').read()
        if src == 'game.js':
            js = js.replace('window.__h={', 'window.__t={after,tick,gainXp,tgClaim:typeof tgClaim0!=="undefined"?tgClaim0:tgClaim,get S(){return S}};window.__h={', 1)  # tgClaim0: den lokala belöningen
        out = f'_ekv_{name}_{src}'
        open(os.path.join(ROOT, out), 'w', encoding='utf8').write(js)
        html = re.sub(r'<script src="' + re.escape(src) + r'\?v=\d*"></script>', f'<script src="{out}"></script>', html)
    if name == 'ny':
        # Belöningarna ändrades med flit i december 2026 (inte efter grad). Testet gäller
        # omskrivningen i fas 2, så den nya sidan får här de gamla belöningsreglerna.
        OLDR = '''<script>(()=>{XPNEXT.splice(0,XPNEXT.length,...OLDXP);
 RULES.baseReward=function(kind,won,oppLvl,lvl,o={}){const lvO=oppLvl||1,ratio=Math.max(.5,Math.min(1.8,lvO/lvl));let xp,g;
  if(kind==='school'){xp=won?18+o.school*7:5;g=won?2+o.school:0}
  else if(kind==='beast'){xp=won?Math.round(o.beast.xp*(1+lvO/10)):6;g=won?o.beast.g+Math.round(lvO/3):0}
  else{xp=won?Math.round((40+lvO*9)*ratio*(o.team?1.3:1)):12;g=won?Math.round((6+lvO*2.5)*ratio):0}
  if(o.xpMult)xp=Math.round(xp*o.xpMult);if(o.gMult)g=Math.round(g*o.gMult);if(o.noGold)g=0;return {xp,g}};
 const c0=RULES.crowd;RULES.crowd=(fav,lvl)=>({...c0(fav,lvl),gift:fav>=40?Math.round(fav/100*(4+lvl*1.5)):0});
 RULES.teamReward=(lvl,won)=>({xp:won?Math.round(25+lvl*7):Math.round(8+lvl*2.5),gold:won?10+lvl*3:0});})()</script>'''.replace('OLDXP', '[100,335,508,687,872,1063,1261,1467,1680,1901,2130,2369,2616,2873,3139,3416,3702,3999,4307,4625,4955,5296,5649,6013,6389,9386,10080,10808,11568,12364,15389,16470,17601,18782,20016,24987,26642,28370,30172,32048,34001,36032,38143,40334,42608,44965,47407,49935,52552,55257,58053,60941,63922,66997,70168,73437,76804,80271,83839,87509]')
        html = re.sub(r'(<script src="rules\.js\?v=\d*"></script>)', lambda m: m.group(1) + OLDR, html)
        sp = open(os.path.join(ROOT, 'spel.js'), encoding='utf8').read().replace("xp=kind==='school'?xp:xpGain(xp);", "xp=xpGain(xp);")
        open(os.path.join(ROOT, '_ekv_ny_spel.js'), 'w', encoding='utf8').write(sp)
        html = re.sub(r'<script src="spel\.js\?v=\d*"></script>', '<script src="_ekv_ny_spel.js"></script>', html)
        # KP = hälsan (december 2026): den gamla KP-formeln för jämförelsen.
        en = open(os.path.join(ROOT, 'engine.js'), encoding='utf8').read().replace('const kpRaw=Math.round(e.hal);', 'const kpRaw=Math.round(8+e.hal*.37+c.lvl*1.1);')
        open(os.path.join(ROOT, '_ekv_ny_engine.js'), 'w', encoding='utf8').write(en)
        html = re.sub(r'<script src="engine\.js\?v=\d*"></script>', '<script src="_ekv_ny_engine.js"></script>', html)
    if name == 'gammal':
        html = re.sub(r'<script src="(rules|spel)\.js\?v=\d*"></script>\n?', '', html)
    p = os.path.join(ROOT, f'_ekv_{name}.html')
    open(p, 'w', encoding='utf8').write(html)
    return 'file://' + p

DRIVE = '''(n)=>{const T=window.__t,out=[];const kinds=['school','beast','pvp','team','adv','death','tg'];
 for(let i=0;i<n;i++){const S=T.S;if(S.dead){S.dead=0;S.deaths=(S.deaths||0)+1}S.hp=Math.max(S.hp,40);S.tid=Math.max(S.tid,60);S.sick=0;
  const kind=kinds[i%kinds.length],lv=Math.max(1,S.lvl+(i%5)-2);let rep='';
  if(kind==='tg'){const g={id:'g'+i,name:'Lag '+i,report:'<p>r</p>',result:{rounds:6,per:{}}};g.result.per[Object.keys(JSON.parse(localStorage.getItem('harena.db')||'{}').users||{})[0]||'x']={won:i%2==0,hp:30};
   S.myTg={id:g.id};try{T.tgClaim(g,false)}catch(e){rep='tgfel:'+e.message}}
  else{const P=mkF(S,0),opp=kind==='beast'?null:genGlad(lv);let E,extra={};
   if(kind==='beast'){const b=BEASTS[i%BEASTS.length];E=beastFighter(b,lv,1);extra={beast:b,fighter:E};}
   else E=mkF(opp,1);
   if(kind==='team'||kind==='adv')extra.team=true;if(kind==='adv'){extra.xpMult=1.6;extra.gMult=1.5}
   if(kind==='death'){extra.death=true}
   const res=battle([P],[E]);rep=T.after(res,P,kind==='death'?'pvp':kind,opp||{lvl:lv},{...extra,foes:[E],title:'T'+i});}
  if(i%10===9)T.gainXp(XPNEXT[Math.min(59,T.S.lvl)-1]*2+i);
  window.__clock((i%5)*100000+i*7);T.tick();
  out.push(JSON.stringify({rep,S:T.S}))}
 return out}'''

def run(url, n):
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1000, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(url); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(300)
        pg.click('.bubble [data-p=medlem]'); pg.fill('#ju', 'Arbnor'); pg.fill('#jp', 'abcd'); pg.fill('#jp2', 'abcd'); pg.click('#join .btn'); pg.wait_for_timeout(300)
        pg.fill('#nm', 'Pablo'); pg.click('input[name=rc][value=man]'); pg.click('#cn')
        for k, v in [('hal', 40), ('str', 40), ('uth', 25), ('sva', 30), ('sko', 15)]:
            pg.fill(f'input[data-k={k}]', str(v)); pg.wait_for_timeout(30)
        pg.click('#cn'); pg.wait_for_timeout(200); pg.click('#cn'); pg.wait_for_timeout(400)
        res = pg.evaluate(DRIVE, n)
        b.close()
        return res, errs

def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 120
    old = page('gammal', {'data.js': os.path.join(FIX, 'data_fas1.js'), 'engine.js': os.path.join(FIX, 'engine_fas1.js'), 'game.js': os.path.join(FIX, 'game_fas1.js')})
    new = page('ny', {'game.js': os.path.join(ROOT, 'game.js')})
    a, ea = run(old, n); b, eb = run(new, n)
    bad = 0
    print(f'Strider: {len(a)} före, {len(b)} efter')
    for i, (x, y) in enumerate(zip(a, b)):
        if x != y:
            bad += 1
            if bad <= 3:
                X, Y = json.loads(x), json.loads(y)
                diff = [k for k in set(X['S']) | set(Y['S']) if X['S'].get(k) != Y['S'].get(k)]
                print('  skillnad i strid', i, 'fält:', diff[:10], 'rapport lika:', X['rep'] == Y['rep'])
    ok = bad == 0 and len(a) == len(b) and len(a) >= n * 0.5 and not ea and not eb
    print(('OK  ' if ok else 'FEL ') + f' gladiatorn och rapporten är identiska efter alla {len(a)} strider' if ok else f'FEL  {bad} skillnader, fel: {ea[:2]} {eb[:2]}')
    lv = json.loads(b[-1])['S']['lvl'] if b else None
    print(f'     slutgrad {lv}, återupplivad {json.loads(b[-1])["S"].get("deaths",0) if b else 0} gånger, ras i slutet: {json.loads(b[-1])["S"]["race"] if b else None}')
    for f in os.listdir(ROOT):
        if f.startswith('_ekv_'): os.remove(os.path.join(ROOT, f))
    sys.exit(0 if ok else 1)

main()
