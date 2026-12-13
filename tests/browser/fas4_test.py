"""Webbläsartester för fas 4: handlingar i staden (köp, sälj, bank, kneg, värdshus, läkare),
i webbläsaren (avstängt) och på servern (påslaget). Kör från repots rot:
  python3 tests/browser/fas4_test.py"""
import os, re, sys, json
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
page = re.sub(r'<script src="vendor/supabase/supabase\.js[^"]*"></script>', '<script src="tests/browser/mock-supabase.js"></script>', src)
page = re.sub(r'(<script src="handling\.js[^"]*"></script>)', r'\1\n<script src="server/strid.js"></script>', page)
if os.environ.get('LAS'): page = page.replace('<script src="tests/browser/mock-supabase.js"></script>', '<script>window.__LAS=1</script><script src="tests/browser/mock-supabase.js"></script>')
open(os.path.join(ROOT, '_mock7.html'), 'w', encoding='utf-8').write(page)
URL = 'file://' + os.path.join(ROOT, '_mock7.html'); GAME = URL + '#spel'
fails = []
def ok(c, t):
    print(('OK   ' if c else 'FEL  ') + t)
    if not c: fails.append(t)
def canon(v): return json.dumps(v, sort_keys=True, ensure_ascii=False)

def setS(pg, js):  # direkt i databasen, sedan laddas sidan om (silver och föremål är låsta, migrering 014)
    pg.evaluate("(()=>{const T=window.__mock.load();const g=T.gladiators.find(x=>x.user_id==='u1');const S=g.data;" + js + ";g.lvl=S.lvl||g.lvl;g.ver++;window.__mock.store(T)})()")
    pg.goto(URL + '#spel'); pg.reload(); pg.wait_for_timeout(900)
def run(pg, server):
    setS(pg, "S.gold=1000;S.form=80;S.hp=5;S.sick=0;S.cd={}")
    pg.evaluate(f"window.HARENA_CONFIG.serverhandling={{buy:{str(server).lower()},buymat:{str(server).lower()},sell:{str(server).lower()},bank:{str(server).lower()},kneg:{str(server).lower()},haggis:{str(server).lower()},heal:{str(server).lower()},sickout:{str(server).lower()}}}")
    tag = 'servern' if server else 'webbläsaren'
    S = lambda: pg.evaluate('JSON.parse(JSON.stringify(window.__h.S))')
    dbS = lambda: pg.evaluate("window.__mock.load().gladiators.find(x=>x.user_id==='u1').data")
    c0 = pg.evaluate('window.__actCalls||0')
    pg.evaluate("(()=>{const s=window.__h.sel();s.merch='torv';s.mcat='weapon';s.mtab='buy'})()"); pg.evaluate("window.__h.go('kopman')"); pg.wait_for_timeout(300)
    g0 = S()['gold']; pg.locator('[data-bi]').first.click(); pg.wait_for_timeout(700)
    ok(S()['gold'] < g0 and len(S()['inv']) >= 1, f'{tag}: köp hos Torvald')
    u = max(i['u'] for i in S()['inv'])
    pg.evaluate("(()=>{const s=window.__h.sel();s.mtab='sell'})()"); pg.evaluate("window.__h.go('kopman')"); pg.wait_for_timeout(300)
    g0 = S()['gold']; pg.click(f'[data-sell="{u}"]'); pg.wait_for_timeout(700)
    ok(S()['gold'] > g0 and not any(i['u'] == u for i in S()['inv']), f'{tag}: försäljning')
    pg.evaluate("window.__h.go('banken')"); pg.wait_for_timeout(300); pg.fill('#amt', '100'); g0 = S()['gold']; pg.click('#dep'); pg.wait_for_timeout(700)
    ok(S()['gold'] == g0 - 100 and S()['bank'] >= 100, f'{tag}: insättning på banken')
    pg.fill('#amt', '50'); pg.click('#wd'); pg.wait_for_timeout(700); ok(S()['gold'] == g0 - 50, f'{tag}: uttag från banken')
    pg.evaluate("window.__h.go('kneg')"); pg.wait_for_timeout(300); pg.fill('#kr', '10'); g0 = S()['gold']; pg.click('#kg'); pg.wait_for_timeout(700)
    ok(S()['gold'] > g0, f'{tag}: kneg')
    pg.evaluate("window.__h.go('vardshus')"); pg.wait_for_timeout(300); f0 = S()['form']; pg.click('#hag'); pg.wait_for_timeout(700)
    ok(S()['form'] == f0 + 5, f'{tag}: grythaggis')
    pg.evaluate("window.__h.go('lakesal')"); pg.wait_for_timeout(300); h0 = S()['hp']; pg.click('#heal'); pg.wait_for_timeout(700)
    ok(S()['hp'] > h0, f'{tag}: läkaren')
    pg.wait_for_timeout(500)
    ok(canon(S()) == canon(dbS()), f'{tag}: webbläsaren och databasen stämmer')
    calls = pg.evaluate('window.__actCalls||0') - c0
    ok((calls == 7) if server else (calls == 0), f'{tag}: {calls} anrop till servern')

def run2(pg, server):
    setS(pg, "S.lvl=10;S.gold=5000;S.eq={};const mix=Object.values(ITEMS).find(x=>x.cat==='mix'&&x.req.lv<=10);S.inv=[{u:900,id:'w_sva_0_0',ench:[]},{u:901,id:mix.id,ench:[]}];S.mix=[];S.nu=1000")
    v = str(server).lower()
    pg.evaluate(f"window.HARENA_CONFIG.serverhandling={{equip:{v},unequip:{v},usemix:{v},dice:{v},pet:{v}}}")
    tag = 'servern' if server else 'webbläsaren'
    S = lambda: pg.evaluate('JSON.parse(JSON.stringify(window.__h.S))')
    dbS = lambda: pg.evaluate("window.__mock.load().gladiators.find(x=>x.user_id==='u1').data")
    c0 = pg.evaluate('window.__actCalls||0')
    pg.evaluate("window.__h.go('arsenal')"); pg.wait_for_timeout(300)
    pg.click('[data-eqm="900"]'); pg.wait_for_timeout(700); ok(S()['eq'].get('main') == 900, f'{tag}: utrustar vapen från arsenalen')
    pg.evaluate("window.__h.go('arsenal')"); pg.wait_for_timeout(300)
    pg.click('[data-use="901"]'); pg.wait_for_timeout(700); ok(len(S()['mix']) == 1, f'{tag}: dricker mixtur')
    pg.evaluate("window.__h.go('utrustning')"); pg.wait_for_timeout(300)
    pg.click('[data-off="main"]'); pg.wait_for_timeout(700); ok('main' not in S()['eq'], f'{tag}: tar av vapnet')
    pg.evaluate("window.__h.go('vardshus')"); pg.wait_for_timeout(300); pg.fill('#bet', '20'); g0 = S()['gold']
    pg.click('#roll'); pg.wait_for_timeout(700); ok('Du slår' in pg.inner_text('#dice') and abs(S()['gold'] - g0) == 20, f'{tag}: tärningsspel')
    if server:
        pg.evaluate("window.HARENA_CONFIG.serverhandling.build=true"); pg.evaluate("(()=>{window.__h.S.tid=100})()"); pg.evaluate('saveNow()'); pg.wait_for_timeout(300)
        pg.evaluate("window.__h.go('bygg')"); pg.wait_for_timeout(300); pg.locator('[data-br]').first.click(); pg.wait_for_timeout(800)
        w = pg.evaluate("window.__mock.load().world[0].data")
        ok(S()['tid'] == 0 and any(v.get('p', 0) > 0 or v.get('lv', 1) > 1 for v in (w.get('build') or {}).values()), 'servern: bidrag till en stadsbyggnad')
    pg.wait_for_timeout(400); ok(canon(S()) == canon(dbS()), f'{tag}: webbläsaren och databasen stämmer')
    calls = pg.evaluate('window.__actCalls||0') - c0
    ok((calls == 5) if server else (calls == 0), f'{tag}: {calls} anrop till servern')

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1100, 'height': 900}); pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
    pg.click('.bubble [data-p=medlem]'); pg.wait_for_timeout(200)
    pg.fill('#ju', 'Anna'); pg.fill('#je', 'a@t.se'); pg.fill('#jp', 'hemligt1'); pg.fill('#jp2', 'hemligt1'); pg.click('#join .btn'); pg.wait_for_timeout(600)
    pg.fill('#nm', 'Anna'); pg.click('input[name=rc][value=man]'); pg.click('#cn'); pg.wait_for_timeout(150)
    for k, v in [('hal', 40), ('str', 40), ('uth', 25), ('sva', 30), ('sko', 15)]:
        pg.fill(f'input[data-k={k}]', str(v)); pg.wait_for_timeout(40)
    pg.click('#cn'); pg.wait_for_timeout(150); pg.click('#cn'); pg.wait_for_timeout(900)
    LAS = bool(os.environ.get('LAS'))  # med lås fungerar bara servern
    if not LAS: run(pg, False)
    run(pg, True)
    if not LAS: run2(pg, False)
    run2(pg, True)
    # Servern nekar: meddelandet visas
    pg.evaluate("window.HARENA_CONFIG.serverhandling={haggis:true}"); pg.evaluate("(()=>{window.__h.S.form=100})()"); pg.evaluate('saveNow()'); pg.wait_for_timeout(300)
    pg.evaluate("window.__h.go('vardshus')"); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('#hag').disabled=false"); pg.click('#hag'); pg.wait_for_timeout(700)
    ok('redan full' in pg.inner_text('body'), 'servern nekar och meddelandet visas')
    ok(not errs, 'inga JavaScript-fel' + ('' if not errs else ': ' + '; '.join(errs[:3])))
    b.close()
os.remove(os.path.join(ROOT, '_mock7.html'))
print(f'\n{len(fails)} TEST MISSLYCKADES' if fails else '\nALLA FAS 4-TESTER KLARA')
sys.exit(1 if fails else 0)
