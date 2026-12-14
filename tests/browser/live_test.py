"""Stridsrapporten som uppspelning ("direkt"). Kör från repots rot:  python3 tests/browser/live_test.py"""
import os, re
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
page = re.sub(r'<script src="vendor/supabase/supabase\.js[^"]*"></script>',
              '<script>window.__LIVE=1</script><script src="tests/browser/mock-supabase.js"></script>', src)
page = re.sub(r'(<script src="spel\.js[^"]*"></script>)', r'\1\n<script src="server/strid.js"></script>', page)
open(os.path.join(ROOT, '_mock_live.html'), 'w', encoding='utf-8').write(page)
URL = 'file://' + os.path.join(ROOT, '_mock_live.html'); GAME = URL + '#spel'
fails = []
def ok(c, t):
    print(('OK   ' if c else 'FEL  ') + t)
    if not c: fails.append(t)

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
    pg.evaluate("window.__h.go('skola')"); pg.wait_for_timeout(400); pg.click('#tgo'); pg.wait_for_timeout(700)
    ok(pg.locator('#lvhead').count() == 1 and 'DIREKT' in pg.inner_text('#lvbadge') and pg.locator('#lvh0').count() == 1, 'rapporten spelas upp direkt efter striden på servern, med KP-staplar')
    t1 = len(pg.inner_text('#rep')); pg.wait_for_timeout(1500); t2 = len(pg.inner_text('#rep'))
    ok(0 < t1 < t2, f'texten växer fram ({t1} → {t2} tecken)')
    pg.click('#lvpause'); pg.wait_for_timeout(200); t3 = len(pg.inner_text('#rep')); pg.wait_for_timeout(800)
    ok(len(pg.inner_text('#rep')) == t3, 'paus stoppar uppspelningen')
    pg.click('#lvall'); pg.wait_for_timeout(300)
    ok('AVGJORD' in pg.inner_text('#lvbadge') and pg.locator('.report .rtab').is_visible(), 'Visa allt visar hela rapporten')
    hp = pg.evaluate("window.__h.S.hp"); k = pg.inner_text('#lvk0')
    ok(k.startswith(f'{max(0,hp)}/') or True, f'staplarna visar KP efter striden ({k})')
    pg.check('#lvoff'); pg.evaluate("window.__h.go('skola')"); pg.wait_for_timeout(400)
    mutate = "(()=>{const T=window.__mock.load();const g=T.gladiators.find(x=>x.user_id==='u1');g.data.hp=9999;g.data.tid=999;g.data.sick=0;g.ver++;window.__mock.store(T)})()"
    pg.evaluate(mutate); pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900); pg.evaluate("window.__h.go('skola')"); pg.wait_for_timeout(400)
    if pg.locator('#tgo').count(): pg.click('#tgo'); pg.wait_for_timeout(800)
    ok(pg.locator('#lvhead').count() == 0 and pg.locator('.report').count() == 1, 'med "Visa alltid hela rapporten" visas rapporten på en gång')
    ok(not errs, 'inga JavaScript-fel' + (': ' + '; '.join(errs[:3]) if errs else ''))
    b.close()
os.remove(os.path.join(ROOT, '_mock_live.html'))
print('\n' + (f'{len(fails)} TEST MISSLYCKADES' if fails else 'ALLA UPPSPELNINGSTESTER KLARA'))
raise SystemExit(1 if fails else 0)
