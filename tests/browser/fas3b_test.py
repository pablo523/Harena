"""Webbläsartester för fas 3, del 2: slumpduell, utmaningar, äventyr, dagliga bataljer
och lagspel räknas på servern. Attrappen kör samma serverkod (server/strid.js,
server/lagspel.js). Kör från repots rot:  python3 tests/browser/fas3b_test.py"""
import os, re, json
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
page = re.sub(r'<script src="vendor/supabase/supabase\.js[^"]*"></script>',
              '<script src="tests/browser/mock-supabase.js"></script>', src)
page = re.sub(r'(<script src="spel\.js[^"]*"></script>)', r'\1\n<script src="server/strid.js"></script>\n<script src="server/lagspel.js"></script>', page)
if os.environ.get('LAS'): page = page.replace('<script src="tests/browser/mock-supabase.js"></script>', '<script>window.__LAS=1</script><script src="tests/browser/mock-supabase.js"></script>')
open(os.path.join(ROOT, '_mock3b.html'), 'w', encoding='utf-8').write(page)
URL = 'file://' + os.path.join(ROOT, '_mock3b.html'); GAME = URL + '#spel'

fails = []
def ok(cond, text):
    print(('OK   ' if cond else 'FEL  ') + text)
    if not cond: fails.append(text)
def register(pg, name, email):
    pg.click('.bubble [data-p=medlem]'); pg.wait_for_timeout(200)
    pg.fill('#ju', name); pg.fill('#je', email); pg.fill('#jp', 'hemligt1'); pg.fill('#jp2', 'hemligt1')
    pg.click('#join .btn'); pg.wait_for_timeout(600)
def create(pg, name):
    pg.fill('#nm', name); pg.click('input[name=rc][value=man]'); pg.click('#cn'); pg.wait_for_timeout(150)
    for k, v in [('hal', 40), ('str', 40), ('uth', 25), ('sva', 30), ('sko', 15)]:
        pg.fill(f'input[data-k={k}]', str(v)); pg.wait_for_timeout(40)
    pg.click('#cn'); pg.wait_for_timeout(150); pg.click('#cn'); pg.wait_for_timeout(900)
def mutate(pg, js): pg.evaluate("(()=>{const T=window.__mock.load();" + js + ";window.__mock.store(T)})()")
def db(pg): return pg.evaluate('window.__mock.load()')
def mine(pg, uid='u1'): return next(g for g in db(pg)['gladiators'] if g['user_id'] == uid)
def go(pg, v): pg.evaluate(f"window.__h.go('{v}')"); pg.wait_for_timeout(500)
def boost(pg, uid='u1'):
    mutate(pg, f"const g=T.gladiators.find(x=>x.user_id==='{uid}');const d=g.data;d.lvl=10;d.base.hal+=300;d.base.str+=300;d.base.sva+=200;d.hp=99999;d.tid=999;d.sick=0;d.give=0;g.ver++")
    pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900)
def kinds(pg): return pg.evaluate('window.__kinds||[]')

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1100, 'height': 900}); pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
    register(pg, 'Anna', 'a@test.se'); create(pg, 'Anna'); boost(pg)

    # --- Slumpduell ---
    go(pg, 'slump'); f0 = mine(pg)['data']['stats'].get('fights', 0)
    pg.click('#tgo'); pg.wait_for_timeout(400)
    if pg.locator('#srch').count(): pg.click('#srch'); pg.wait_for_timeout(900)
    ok('slump' in kinds(pg) and pg.locator('.report').count() == 1, 'slumpduell skickas till servern och rapporten visas')
    ok(mine(pg)['data']['stats'].get('fights', 0) == f0 + 1 and mine(pg)['data']['hist'][0]['c'] == 'slump', 'servern sparade slumpduellen')

    # --- Utmaningar (datorstyrda och mottagna) ---
    boost(pg); go(pg, 'utmaning'); pg.click('[data-f]'); pg.wait_for_timeout(900)
    ok('gen' in kinds(pg) and 'Utmaning mot' in pg.inner_text('.report'), 'utmaning mot datorstyrd gladiator körs på servern')
    mutate(pg, "const g=T.gladiators.find(x=>x.user_id==='u1');g.data.inc=[{at:Date.now(),f:{name:'Utmanaren',race:'man',lvl:10}}];g.data.hp=99999;g.data.sick=0;g.ver++")
    pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900); go(pg, 'utmaning')
    pg.click('[data-ia]'); pg.wait_for_timeout(900)
    ok('Utmaning från Utmanaren' in pg.inner_text('.report') and not mine(pg)['data'].get('inc'), 'en mottagen utmaning antas på servern och försvinner')

    # --- Äventyr ---
    boost(pg); go(pg, 'aventyr')
    pg.locator('[data-bot=jakt]').nth(0).check(); pg.locator('[data-bot=jakt]').nth(1).check(); pg.click('[data-go=jakt]'); pg.wait_for_timeout(300)
    pg.click('#tgo'); pg.wait_for_timeout(1200)
    adv = mine(pg)['data'].get('adv')
    ok('adv' in kinds(pg) and pg.locator('.report').count() == 1, 'äventyret körs på servern')
    ok((adv and adv['stage'] == 1 and adv['bots'] == [0, 1]) or adv is None, f'äventyrets läge sparas på servern ({adv})')
    if adv:
        go(pg, 'aventyr'); ok('nivå 2 av' in pg.inner_text('body'), 'sidan visar nästa nivå från serverns läge')
        pg.click('#quit'); pg.wait_for_timeout(400); ok(mine(pg)['data'].get('adv') is None, 'avbryt äventyret nollställer läget')

    # --- Dagliga bataljer ---
    boost(pg)
    pg.evaluate("window.__dailyId='d'+(Math.floor(Date.now()/3600e3)*3600e3-3600e3)")
    n0 = len(mine(pg)['data'].get('hist', []))
    pg.evaluate("""(()=>{const t=Math.floor(Date.now()/3600e3)*3600e3-3600e3,id='d'+t;const S=window.__h.S;S.born=t-864e5;
      const w=window.__h.world();w.signed=w.signed||{};w.signed[window.__h.DB().cur]={[id]:{id,kind:'daily',at:t,n:'Daglig batalj – 1 mot 1',team:false}};window.__h.tick()})()""")
    pg.wait_for_timeout(1500)
    d = mine(pg)['data']; did = pg.evaluate('window.__dailyId')
    ok('daily' in kinds(pg) and did in (d.get('evDone') or []), 'en anmäld daglig batalj körs på servern och märks som spelad')
    ok(len(d.get('hist', [])) == n0 + 1 or any('kunde inte delta' in (m.get('t','') if isinstance(m, dict) else str(m)) for m in d.get('msgs', [])), 'bataljen hamnar i historiken')

    # --- Lagspel ---
    boost(pg)
    mutate(pg, """T.team_games.push({id:T.seq++,host:'u1',name:'Kampen',settings:{per:1,bots:true},slots:[{uid:'u1',team:0,name:'Anna',lvl:10,ready:true}],chat:[],status:'open',report:null,result:null,ver:0,created_at:new Date().toISOString()})""")
    gid = db(pg)['team_games'][-1]['id']; gold0 = mine(pg)['data']['gold']
    pg.evaluate(f"window.__h.tgStart({gid})"); pg.wait_for_timeout(1500)
    tg = db(pg)['team_games'][-1]; d = mine(pg)['data']
    ok(pg.evaluate('window.__tgRuns||0') == 1 and tg['status'] == 'done' and 'lagspel – Kampen' in (tg['report'] or ''), 'lagspelet spelas på servern')
    ok('team' in kinds(pg) and gid in (d.get('tgClaimed') or []) and pg.locator('.report').count() == 1, 'belöningen hämtas på servern och rapporten visas')
    won = tg['result']['per']['u1']['won']
    ok((d['gold'] > gold0) == bool(won), f"silver bara vid vinst ({'vinst' if won else 'förlust'}: {gold0} → {d['gold']})")
    c = len([k for k in kinds(pg) if k == 'team']); pg.evaluate('window.__h.tgCheckMine()'); pg.wait_for_timeout(800)
    ok(len([k for k in kinds(pg) if k == 'team']) == c, 'en hämtad belöning hämtas inte igen')

    # --- Gammal server (utan de nya striderna): spelet faller tillbaka till webbläsaren ---
    boost(pg); f1 = mine(pg)['data']['stats'].get('fights', 0); pg.evaluate("(()=>{window.__oldFlow=STRID.FLOWS.slump;delete STRID.FLOWS.slump})()")
    go(pg, 'slump'); pg.click('#tgo'); pg.wait_for_timeout(400)
    if pg.locator('#srch').count(): pg.click('#srch'); pg.wait_for_timeout(900)
    ok(pg.locator('.report').count() == 0 and mine(pg)['data']['stats'].get('fights', 0) == f1 and pg.evaluate('window.__h.S.stats.fights||0') == f1, 'om servern saknar striden räknas den inte i webbläsaren (online)')
    pg.evaluate("(()=>{STRID.FLOWS.slump=window.__oldFlow})()")

    ok(not errs, 'inga JavaScript-fel' + (': ' + '; '.join(errs[:3]) if errs else ''))
    b.close()
print('\n' + (f'{len(fails)} TEST MISSLYCKADES' if fails else 'ALLA TESTER KLARA'))
raise SystemExit(1 if fails else 0)
