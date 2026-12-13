"""Webbläsartester för klanens silver och förråd (migrering 010). Kör från repots rot:
  python3 tests/browser/klan_test.py"""
import os, re, sys, json
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
page = re.sub(r'<script src="vendor/supabase/supabase\.js[^"]*"></script>', '<script src="tests/browser/mock-supabase.js"></script>', src)
page = re.sub(r'(<script src="config\.js[^"]*"></script>)', r'\1\n<script>HARENA_CONFIG.serverhandling={};HARENA_CONFIG.serverklan=true;HARENA_CONFIG.serverklanbygg=true</script>', page)
if os.environ.get('LAS'): page = page.replace('<script src="tests/browser/mock-supabase.js"></script>', '<script>window.__LAS=1</script><script src="tests/browser/mock-supabase.js"></script>')
open(os.path.join(ROOT, '_mockB.html'), 'w', encoding='utf-8').write(page)
URL = 'file://' + os.path.join(ROOT, '_mockB.html'); GAME = URL + '#spel'
fails = []
def ok(c, t):
    print(('OK   ' if c else 'FEL  ') + t)
    if not c: fails.append(t)
def db(pg): return pg.evaluate('window.__mock.load()')
def me(pg): return next(g for g in db(pg)['gladiators'] if g['user_id'] == 'u1')
def S(pg): return pg.evaluate('JSON.parse(JSON.stringify(window.__h.S))')
def clan(pg): return next(c for c in db(pg)['clans'] if c['id'] == 'lejonen')['data']
def tab(pg, t): pg.evaluate(f"(()=>{{const s=window.__h.sel();s.ctab='{t}';s.clanView=null}})()"); pg.evaluate("window.__h.go('minklan')"); pg.wait_for_timeout(700)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1100, 'height': 900})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
    pg.click('.bubble [data-p=medlem]'); pg.wait_for_timeout(200)
    pg.fill('#ju', 'Anna'); pg.fill('#je', 'a@t.se'); pg.fill('#jp', 'hemligt1'); pg.fill('#jp2', 'hemligt1'); pg.click('#join .btn'); pg.wait_for_timeout(600)
    pg.fill('#nm', 'Anna'); pg.click('input[name=rc][value=man]'); pg.click('#cn'); pg.wait_for_timeout(150)
    for k, v in [('hal', 40), ('str', 40), ('uth', 25), ('sva', 30), ('sko', 15)]:
        pg.fill(f'input[data-k={k}]', str(v)); pg.wait_for_timeout(40)
    pg.click('#cn'); pg.wait_for_timeout(150); pg.click('#cn'); pg.wait_for_timeout(900)
    # Direkt i databasen (silver och föremål kan inte sparas från webbläsaren, migrering 014)
    pg.evaluate("(()=>{const T=window.__mock.load();const g=T.gladiators.find(x=>x.user_id==='u1');Object.assign(g.data,{gold:1000,lvl:10,inv:[{u:700,id:'w_sva_0_0',ench:[]}],eq:{},nu:800});g.lvl=10;g.ver++;window.__mock.store(T)})()")
    pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900)
    pg.evaluate("window.__h.go('klaner')"); pg.wait_for_timeout(600)
    if pg.locator('#kn').count() == 0:
        btn = pg.locator('text=Grunda').first
        if btn.count(): btn.click(); pg.wait_for_timeout(400)
    pg.fill('#kn', 'Lejonen'); pg.click('#kg'); pg.wait_for_timeout(1200)
    ok(S(pg)['gold'] == 800 and me(pg)['data']['gold'] == 800, 'att grunda en klan kostar 200 silvermynt (dras en gång)')
    tab(pg, 'kassa'); b0 = clan(pg).get('bank', 0); pg.fill('#cdon', '150'); pg.click('#cdonb'); pg.wait_for_timeout(900)
    ok(S(pg)['gold'] == 650 and me(pg)['data']['gold'] == 650 and clan(pg)['bank'] == b0 + 150, 'skänk 150 sm: dras från gladiatorn, kassan ökar')
    tab(pg, 'forrad'); pg.select_option('#cdep', '700'); pg.click('#cdepb'); pg.wait_for_timeout(900)
    ok(not any(i['u'] == 700 for i in S(pg)['inv']) and len(clan(pg).get('store', [])) == 1, 'lämna ett föremål i förrådet')
    tab(pg, 'forrad'); pg.locator('[data-ctake]').first.click(); pg.wait_for_timeout(900)
    ok(any(i['id'] == 'w_sva_0_0' for i in S(pg)['inv']) and len(clan(pg).get('store', [])) == 0, 'hämta föremålet från förrådet')
    pg.evaluate("(()=>{const T=window.__mock.load();const g=T.gladiators.find(x=>x.user_id==='u1');g.data.tid=50;g.data.laddT=Date.now();g.ver++;window.__mock.store(T)})()")
    pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900)
    tab(pg, 'byggnader'); bb = pg.locator('[data-cb]').first
    if bb.count(): bb.click(); pg.wait_for_timeout(400)
    ok(pg.locator('#cbr').count() == 1, 'byggnadsformuläret visas')
    if pg.locator('#cbr').count():
        pg.fill('#cbr', '30'); pg.click('#cbw'); pg.wait_for_timeout(900)
        ok(S(pg)['tid'] == 20 and any(v.get('r', 0) == 30 for v in (clan(pg).get('build') or {}).values()), 'arbete på en klanbyggnad: rundorna dras')
    ok(json.dumps(S(pg), sort_keys=True) == json.dumps(me(pg)['data'], sort_keys=True), 'webbläsaren och databasen stämmer')
    ok(not errs, 'inga JavaScript-fel' + ('' if not errs else ': ' + '; '.join(errs[:3])))
    b.close()
os.remove(os.path.join(ROOT, '_mockB.html'))
print(f'\n{len(fails)} TEST MISSLYCKADES' if fails else '\nALLA KLANTESTER (WEBBLÄSARE) KLARA')
sys.exit(1 if fails else 0)
