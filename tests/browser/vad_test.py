"""Webbläsartester: vadslagning på turneringar (017) och massutmaning av riktiga spelare.
Kör från repots rot:  python3 tests/browser/vad_test.py"""
import os, re
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
page = re.sub(r'<script src="vendor/supabase/supabase\.js[^"]*"></script>',
              '<script>window.__LAS=1</script><script src="tests/browser/mock-supabase.js"></script>', src)
page = re.sub(r'(<script src="spel\.js[^"]*"></script>)', r'\1\n<script src="server/strid.js"></script>\n<script src="server/lagspel.js"></script>\n<script src="server/klan.js"></script>\n<script src="server/turnering.js"></script>', page)
open(os.path.join(ROOT, '_mock_vad.html'), 'w', encoding='utf-8').write(page)
URL = 'file://' + os.path.join(ROOT, '_mock_vad.html'); GAME = URL + '#spel'

fails = []
def ok(cond, text):
    print(('OK   ' if cond else 'FEL  ') + text)
    if not cond: fails.append(text)
def mutate(pg, js): pg.evaluate("(()=>{const T=window.__mock.load();" + js + ";window.__mock.store(T)})()")
def db(pg): return pg.evaluate('window.__mock.load()')
def mine(pg): return next(g for g in db(pg)['gladiators'] if g['user_id'] == 'u1')
def go(pg, v): pg.evaluate(f"window.__h.go('{v}')"); pg.wait_for_timeout(500)
def create(pg, name):
    pg.fill('#nm', name); pg.click('input[name=rc][value=man]'); pg.click('#cn'); pg.wait_for_timeout(150)
    for k, v in [('hal', 40), ('str', 40), ('uth', 25), ('sva', 30), ('sko', 15)]:
        pg.fill(f'input[data-k={k}]', str(v)); pg.wait_for_timeout(40)
    pg.click('#cn'); pg.wait_for_timeout(150); pg.click('#cn'); pg.wait_for_timeout(900)

def other(pg, uid, name):
    mutate(pg, f"""const me=T.gladiators.find(x=>x.user_id==='u1');const d=JSON.parse(JSON.stringify(me.data));d.name='{name}';d.give=60;
      T.gladiators.push({{user_id:'{uid}',name:'{name}',race:'man',lvl:d.lvl,wins:0,losses:0,dead:false,data:d,ver:1,updated_at:new Date().toISOString(),clan:null}});
      T.profiles.push({{id:'{uid}',username:'{name}'}})""")

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1100, 'height': 900}); pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(URL); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
    pg.click('.bubble [data-p=medlem]'); pg.wait_for_timeout(200)
    pg.fill('#ju', 'Anna'); pg.fill('#je', 'a@t.se'); pg.fill('#jp', 'hemligt1'); pg.fill('#jp2', 'hemligt1'); pg.click('#join .btn'); pg.wait_for_timeout(600)
    create(pg, 'Anna')
    mutate(pg, "const g=T.gladiators.find(x=>x.user_id==='u1');g.data.lvl=6;g.lvl=6;g.data.gold=1000;g.data.give=60;g.data.base.hal+=200;g.data.base.str+=200;g.data.hp=99999;g.data.tid=999;g.ver++")
    other(pg, '00000000-0000-0000-0000-000000000008', 'Bertil'); other(pg, '00000000-0000-0000-0000-000000000009', 'Cesar')

    # ---- Vadslagning ----
    mutate(pg, """T.tournaments.push({id:900,name:'Vadspelen',lo:1,hi:60,races:null,team_size:1,max_slots:8,fee:0,pot_extra:0,prize_item:null,death:false,bots:false,legend:false,starts_at:new Date(Date.now()+3600e3).toISOString(),status:'open',result:null,created_at:new Date().toISOString()});
      T.tournament_signups.push({tournament_id:900,user_id:'u1',name:'Anna',race:'man',lvl:6,fee:0,created_at:new Date().toISOString()},{tournament_id:900,user_id:'00000000-0000-0000-0000-000000000008',name:'Bertil',race:'man',lvl:6,fee:0,created_at:new Date().toISOString()});
      (T.bets??=[]).push({id:T.seq++,tournament_id:900,user_id:'00000000-0000-0000-0000-000000000009',pick:'00000000-0000-0000-0000-000000000008',amount:300,payout:null})""")
    pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900)
    pg.evaluate("(()=>{const s=window.__h.sel();s.tour=900;s.ttab2='vad'})()"); pg.evaluate('window.__h.loadTours()'); pg.wait_for_timeout(500); go(pg, 'turnering'); pg.wait_for_timeout(600)
    ok('Potten: 300 sm' in pg.inner_text('#main') and pg.locator('#bpick option').count() == 2, 'fliken Vadslagning visar potten och de anmälda')
    pg.select_option('#bpick', 'u1'); pg.fill('#bamt', '200'); pg.click('#bgo'); pg.wait_for_timeout(900)
    ok(mine(pg)['data']['gold'] == 800 and pg.evaluate('window.__h.S.gold') == 800, 'vadet dras från silvret (servern sparar)')
    pg.evaluate("(()=>{window.__h.sel().ttab2='vad'})()"); go(pg, 'turnering'); pg.wait_for_timeout(600)
    ok('Potten: 500 sm' in pg.inner_text('#main') and 'Mina vad' in pg.inner_text('#main'), 'potten och mina vad uppdateras')
    pg.fill('#bamt', '5000'); pg.click('#bgo'); pg.wait_for_timeout(500)
    ok(mine(pg)['data']['gold'] == 800, 'man kan inte satsa mer än man har')
    # Turneringen spelas (servern), och vadet avräknas
    mutate(pg, "T.tournaments.find(x=>x.id===900).starts_at=new Date(Date.now()-60000).toISOString()")
    go(pg, 'turnering'); pg.wait_for_timeout(1800)
    t = next(x for x in db(pg)['tournaments'] if x['id'] == 900); bets = [x for x in db(pg)['bets'] if x['tournament_id'] == 900]
    winner = (t.get('result') or {}).get('winUids') or []
    ok(t['status'] == 'done' and all(x['payout'] is not None for x in bets), f'turneringen spelas och vaden avräknas (segrare {winner})')
    mineb = next(x for x in bets if x['user_id'] == 'u1')
    exp = (500 - 25) if winner == ['u1'] else 0
    ok(mineb['payout'] == exp, f'rätt utdelning ({mineb["payout"]} sm, väntat {exp})')

    # ---- Massutmana ----
    mutate(pg, "const g=T.gladiators.find(x=>x.user_id==='u1');g.data.hp=99999;g.data.tid=999;g.data.sick=0;g.data.dead=false;g.dead=false;g.ver++")
    pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900); go(pg, 'utmaning'); pg.wait_for_timeout(800)
    n = pg.locator('[data-mc2]').count(); ok(n == 2, f'riktiga gladiatorer kan väljas för massutmaning ({n})')
    pg.locator('[data-mc2]').nth(0).check(); pg.locator('[data-mc2]').nth(1).check(); pg.click('#mgo'); pg.wait_for_timeout(2500)
    txt = pg.inner_text('#mres') if pg.locator('#mres').count() else ''
    ok('Massutmaning:' in txt and pg.locator('[data-mrep]').count() == 2, 'två utmaningar körs på servern och båda rapporterna finns')
    ok(len([x for x in db(pg)['notices'] if x.get('kind') == 'defense']) >= 2, 'försvararna får varsin notis')
    pg.locator('[data-mrep]').first.click(); pg.wait_for_timeout(500); ok(pg.locator('.report').count() == 1, 'rapporten går att läsa')

    # ---- Topplistor i portalen ----
    mutate(pg, "T.profiles.find(x=>x.id==='00000000-0000-0000-0000-000000000008').merits={legend:[{t:Date.now(),n:'Legendspelen'}],cwin:12}")
    pg.goto(URL); pg.reload(); pg.wait_for_timeout(800); pg.click('#pnav [data-p=topp]'); pg.wait_for_timeout(700)
    ok(pg.locator('#ptl tbody tr').count() == 3, 'topplistan Högst grad visar gladiatorerna')
    pg.click('[data-ptop=leg]'); pg.wait_for_timeout(600); ok('Legendspelen' in pg.inner_text('#ptl'), 'topplistan Legender')
    pg.click('[data-ptop=klan]'); pg.wait_for_timeout(600); ok('Klankrigare' in pg.inner_text('#ptl'), 'topplistan Klankrigare')

    # ---- Adminsidan ----
    mutate(pg, "T.profiles.find(x=>x.id==='u1').is_admin=true"); pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900)
    ok(pg.locator('#nav [data-v=admin]').count() == 1, 'admin ser Spelare och loggar i menyn')
    go(pg, 'admin'); pg.wait_for_timeout(600); ok(pg.locator('[data-apl]').count() == 3, 'adminsidan listar alla gladiatorer')
    pg.fill('#aq', 'bert'); pg.dispatch_event('#aq', 'change'); pg.wait_for_timeout(600); ok(pg.locator('[data-apl]').count() == 1, 'sökningen filtrerar')
    pg.click('[data-apl]'); pg.wait_for_timeout(700); ok('Kassaboken' in pg.inner_text('#main') and 'Skrivloggen' in pg.inner_text('#main'), 'spelarens sida visar kassabok och skrivlogg')
    pg.fill('#arsn', 'testfusk'); pg.click('#aban'); pg.wait_for_timeout(1500)
    pb = next(x for x in db(pg)['profiles'] if x['id'] == '00000000-0000-0000-0000-000000000008')
    ok(pb.get('banned') and pb.get('banned_reason') == 'testfusk' and 'Avstängd testfusk' in pg.inner_text('#main'), 'admin stänger av en spelare')
    pg.evaluate("(()=>{window.__h.sel().atab='nyh'})()"); go(pg, 'admin'); pg.wait_for_timeout(400)
    pg.fill('#nwt', 'Välkommen till Harena'); pg.fill('#nwb', 'Arenan är öppen!'); pg.click('#nwgo'); pg.wait_for_timeout(600)
    ok(any(x.get('title') == 'Välkommen till Harena' for x in db(pg).get('news', [])), 'admin publicerar en nyhet')
    mutate(pg, "const p=T.profiles.find(x=>x.id==='u1');p.banned=true;p.banned_reason='prov'"); pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900)
    ok('Ditt konto är avstängt' in pg.inner_text('#main'), 'en avstängd spelare ser att kontot är avstängt')

    ok(not errs, 'inga JavaScript-fel' + (': ' + '; '.join(errs[:3]) if errs else ''))
    b.close()
os.remove(os.path.join(ROOT, '_mock_vad.html'))
print('\n' + (f'{len(fails)} TEST MISSLYCKADES' if fails else 'ALLA VADTESTER (WEBBLÄSARE) KLARA'))
raise SystemExit(1 if fails else 0)
