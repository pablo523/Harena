"""Webbläsartester med låsta fält (migrering 014): vanligt spel fungerar och webbläsaren
försöker aldrig ändra silver, föremål eller material. Attrappen gör varje sådant försök
till ett JavaScript-fel. Kör från repots rot:  python3 tests/browser/las_test.py"""
import os, re
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
page = re.sub(r'<script src="vendor/supabase/supabase\.js[^"]*"></script>',
              '<script>window.__LAS=1</script><script src="tests/browser/mock-supabase.js"></script>', src)
page = re.sub(r'(<script src="spel\.js[^"]*"></script>)', r'\1\n<script src="server/strid.js"></script>\n<script src="server/lagspel.js"></script>\n<script src="server/klan.js"></script>', page)
open(os.path.join(ROOT, '_mock_las.html'), 'w', encoding='utf-8').write(page)
URL = 'file://' + os.path.join(ROOT, '_mock_las.html'); GAME = URL + '#spel'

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

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1100, 'height': 900}); pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(URL); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
    ok(len(db(pg)['protected']) == 36, 'attrappen har de låsta fälten från migrering 014, 015, 016 och 019')
    pg.click('.bubble [data-p=medlem]'); pg.wait_for_timeout(200)
    pg.fill('#ju', 'Anna'); pg.fill('#je', 'a@t.se'); pg.fill('#jp', 'hemligt1'); pg.fill('#jp2', 'hemligt1'); pg.click('#join .btn'); pg.wait_for_timeout(600)
    create(pg, 'Anna')
    ok(mine(pg)['data']['gold'] == 120, 'ny gladiator med 120 sm')

    # Köp ett vapen och utrusta det
    pg.evaluate("(()=>{const s=window.__h.sel();s.merch='torv';s.mcat='weapon';s.mtab='buy'})()"); go(pg, 'kopman')
    pg.locator('[data-bi]').first.click(); pg.wait_for_timeout(800)
    d = mine(pg)['data']; ok(d['gold'] < 120 and len(d['inv']) == 1, 'köp hos Torvald sparas av servern')

    # Gladiatorskolan
    mutate(pg, "const g=T.gladiators.find(x=>x.user_id==='u1');g.data.hp=9999;g.data.tid=999;g.ver++"); pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900)
    go(pg, 'skola'); f0 = mine(pg)['data']['stats'].get('fights', 0); pg.click('#tgo'); pg.wait_for_timeout(1200)
    ok(mine(pg)['data']['stats'].get('fights', 0) == f0 + 1, 'strid i gladiatorskolan')
    # Lite tid i spelet: sparningar under tiden får inte röra låsta fält
    for v in ['info', 'arsenal', 'banken', 'auktion', 'klaner', 'aventyr', 'utmaning', 'verkstad', 'historia']:
        go(pg, v)
    pg.evaluate('window.__h.tick()'); pg.evaluate('saveNow()'); pg.wait_for_timeout(600)

    # Egenskapspoäng
    mutate(pg, "const g=T.gladiators.find(x=>x.user_id==='u1');g.data.pts=20;g.ver++"); pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900)
    go(pg, 'poang'); b0 = mine(pg)['data']['base'].get('str', 0)
    pg.fill('input[data-al=str]', '15'); pg.wait_for_timeout(300); pg.click('#fsave'); pg.wait_for_timeout(900)
    d = mine(pg)['data']; ok(d['pts'] == 5 and d['base']['str'] == b0 + 15, 'egenskapspoäng fördelas av servern')
    # Avböj en utmaning
    mutate(pg, "const g=T.gladiators.find(x=>x.user_id==='u1');g.data.inc=[{at:Date.now(),f:{name:'X',race:'man',lvl:1}}];g.data.pop=3;g.data.lvl=5;g.lvl=5;g.ver++"); pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900)
    go(pg, 'utmaning'); pg.click('[data-id]'); pg.wait_for_timeout(900)
    d = mine(pg)['data']; ok(d['pop'] == 2 and not d['inc'], 'avböjd utmaning: publiken muttrar (servern drar ett i popularitet)')
    # Kejsarens förråd
    ok(pg.locator('#nav [data-v=kejsar]').count() == 0, 'Kejsarens förråd syns inte för den som inte är legend')
    mutate(pg, "const g=T.gladiators.find(x=>x.user_id==='u1');g.data.legTok={a:6,x:1,w:2};g.data.merits={legend:[{t:Date.now(),n:'Legendspelen'}]};g.ver++"); pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900)
    ok(pg.locator('#nav [data-v=kejsar]').count() == 1, 'en legend ser Kejsarens förråd i menyn')
    go(pg, 'kejsar'); ok('Vapenpoletter' in pg.inner_text('#main') and pg.locator('[data-lk]').count() == 24, 'förrådet visar poletter och 24 legendföremål')
    pg.click('[data-lk="L_w_sva_1"]'); pg.wait_for_timeout(900)
    d = mine(pg)['data']; ok(d['legTok']['w'] == 0 and any(i['id'] == 'L_w_sva_1' for i in d['inv']), 'ett tvåhandsvapen tas ut via servern')
    ok(pg.locator('[data-lk="L_w_sva_0"]').is_disabled() and not pg.locator('[data-lk="L_a_huv"]').is_disabled(), 'vapnen är slut, rustningen finns kvar att ta ut')
    # Biografin sparas via servern (bedriften Författare)
    go(pg, 'biografi'); pg.fill('#bio', 'x' * 420); pg.click('#bs'); pg.wait_for_timeout(800)
    d = mine(pg)['data']; ok(len(d.get('bio', '')) == 420 and 'bio' in d['ach'], 'biografin sparas och bedriften ges av servern')
    # Döden och en ny gladiator
    mutate(pg, "const g=T.gladiators.find(x=>x.user_id==='u1');g.data.dead=Date.now();g.data.gold=4321;g.dead=true;g.ver++"); pg.goto(GAME); pg.reload(); pg.wait_for_timeout(1200)
    if pg.locator('#nm').count() == 0: go(pg, 'skapa')
    create(pg, 'Bertil')
    d = mine(pg)['data']; ok(d['name'] == 'Bertil' and d['gold'] == 120 and d['inv'] == [], f"en ny gladiator efter döden får startvärden ({d['gold']} sm)")
    ok(pg.evaluate('window.__h.S.gold') == 120, 'webbläsaren visar samma silver som servern')

    # Radera gladiatorn och skapa en ny
    go(pg, 'info'); pg.click('#del'); pg.wait_for_timeout(200); pg.click('#dok'); pg.wait_for_timeout(900)
    create(pg, 'Cesar'); pg.wait_for_timeout(600)
    d = mine(pg)['data']; ok(d['name'] == 'Cesar' and d['lvl'] == 1 and sum(d['base'].values()) <= 150 and d['gold'] == 120, 'en raderad gladiator kan ersättas med en ny')
    # Admin: fuskpanelen fungerar med admin_set
    mutate(pg, "T.profiles.find(x=>x.id==='u1').is_admin=true"); pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900)
    go(pg, 'fusk'); pg.click('[data-ch=g1]'); pg.wait_for_timeout(900)
    ok(mine(pg)['data']['gold'] == 1120 and pg.evaluate('window.__h.S.gold') == 1120, 'admin får +1 000 sm med fuskpanelen')

    ok(not errs, 'webbläsaren försökte aldrig ändra låsta fält, och inga JavaScript-fel' + (': ' + '; '.join(errs[:3]) if errs else ''))
    b.close()
os.remove(os.path.join(ROOT, '_mock_las.html'))
print('\n' + (f'{len(fails)} TEST MISSLYCKADES' if fails else 'ALLA LÅSTESTER (WEBBLÄSARE) KLARA'))
raise SystemExit(1 if fails else 0)
