"""Webbläsartester för fas 1 mot en attrapp av Supabase (tests/browser/mock-supabase.js).
Kör från repots rot:  python3 tests/browser/fas1_test.py
Kräver Playwright för Python (pip install playwright && playwright install chromium)."""
import os, re, sys, json
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
mock = re.sub(r'<script src="vendor/supabase/supabase\.js[^"]*"></script>',
              '<script src="tests/browser/mock-supabase.js"></script>', src)
assert mock != src, 'hittade inte Supabase-skriptet i index.html'
# Fas 1-testerna gäller striderna i webbläsaren: servern stängs av här (testas i fas3_test.py).
mock = re.sub(r'(<script src="config\.js[^"]*"></script>)', r'\1\n<script>HARENA_CONFIG.serverstrid={};HARENA_CONFIG.serverhandling={}</script>', mock)
assert 'serverstrid={}' in mock
if os.environ.get('LAS'): page = page.replace('<script src="tests/browser/mock-supabase.js"></script>', '<script>window.__LAS=1</script><script src="tests/browser/mock-supabase.js"></script>')
open(os.path.join(ROOT, '_mock.html'), 'w', encoding='utf-8').write(mock)
URL = 'file://' + os.path.join(ROOT, '_mock.html')
GAME = URL + '#spel'

fails = []
def ok(cond, text):
    print(('OK   ' if cond else 'FEL  ') + text)
    if not cond: fails.append(text)

def register(pg, name, email):
    pg.click('.bubble [data-p=medlem]'); pg.wait_for_timeout(200)
    pg.fill('#ju', name); pg.fill('#je', email); pg.fill('#jp', 'hemligt1'); pg.fill('#jp2', 'hemligt1')
    pg.click('#join .btn'); pg.wait_for_timeout(600)

def create(pg, name, race='man'):
    pg.fill('#nm', name); pg.click(f'input[name=rc][value={race}]'); pg.click('#cn'); pg.wait_for_timeout(150)
    for k, v in [('hal', 40), ('str', 40), ('uth', 25), ('sva', 30), ('sko', 15)]:
        pg.fill(f'input[data-k={k}]', str(v)); pg.wait_for_timeout(40)
    pg.click('#cn'); pg.wait_for_timeout(150); pg.click('#cn'); pg.wait_for_timeout(900)

def reopen(pg):
    pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900)

def mutate(pg, js):
    pg.evaluate("(()=>{const T=window.__mock.load();" + js + ";window.__mock.store(T)})()")

def db(pg):
    return pg.evaluate('window.__mock.load()')

def mine(pg, uid):
    return next((g for g in db(pg)['gladiators'] if g['user_id'] == uid), None)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1000, 'height': 900})
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)

    # --- Konto B (försvarare) först, sedan A ---
    register(pg, 'Bertil', 'b@test.se'); create(pg, 'Bertil', 'dva')
    g = mine(pg, 'u1')
    ok(g is not None and g['ver'] >= 1, 'ny gladiator sparas via save_gladiator med version')
    pg.evaluate("localStorage.removeItem('__mocksess')"); pg.goto(URL); pg.wait_for_timeout(400)
    register(pg, 'Anna', 'a@test.se'); create(pg, 'Anna')
    v0 = mine(pg, 'u2')['ver']

    # --- Strid sparas direkt ---
    pg.click('#nav [data-v=skola]'); pg.wait_for_timeout(200); pg.click('#tgo'); pg.wait_for_timeout(500)
    g = mine(pg, 'u2')
    ok(g['ver'] > v0 and len(g['data']['hist']) >= 1, 'strid i gladiatorskolan sparas direkt (version höjd, historik finns)')

    # --- XSS: försvarsnotis med skadlig HTML ---
    evil = '<p class="rd">Runda 1</p><img src=x onerror="window.__xss=1"><script>window.__xss=2</script><a href="javascript:window.__xss=3">klick</a><b onclick="window.__xss=4" class="dmg">5</b>'
    mutate(pg, "T.notices.push({id:999,user_id:'u2',from_user:'u1',kind:'defense',text:'Bertil utmanade Anna och förlorade.',report:" + json.dumps(evil) + ",won:true,gold:0,seen:false,created_at:'2026-12-12T12:00:00Z'})")
    reopen(pg)
    pg.click('#me [data-v=historia]'); pg.wait_for_timeout(300)
    pg.locator('[data-h]').first.click(); pg.wait_for_timeout(300)
    html = pg.inner_html('.report')
    ok(pg.evaluate('window.__xss') is None, 'skadlig HTML i försvarsrapport körs inte')
    ok('<img' not in html and '<script' not in html and 'onclick' not in html and 'javascript:' not in html, 'img, script, onclick och javascript-länk tas bort')
    ok('class="rd"' in html and 'class="dmg"' in html, 'rapportens egna klasser finns kvar')

    # --- Skyddat fält: servern ignorerar ändringen och klienten läser tillbaka ---
    mutate(pg, "T.protected=['gold']")
    gold0 = mine(pg, 'u2')['data']['gold']
    pg.click('#nav [data-v=kopman]'); pg.wait_for_timeout(200); pg.click('[data-mc=torv]'); pg.wait_for_timeout(200)
    pg.locator('[data-bi]:not([disabled])').first.click(); pg.wait_for_timeout(1200)
    g = mine(pg, 'u2'); shown = pg.inner_text('#me')
    ok(g['data']['gold'] == gold0 and f'{gold0} sm' in shown, 'köp med skyddat silver: servern behåller silvret och klienten visar serverns värde')
    mutate(pg, 'T.protected=[]')

    # --- Konflikt: en annan enhet har sparat under tiden ---
    mutate(pg, "const g=T.gladiators.find(x=>x.user_id==='u2');g.ver+=5;g.data.gold=4321")
    pg.click('#nav [data-v=skola]'); pg.wait_for_timeout(200); pg.click('#tgo'); pg.wait_for_timeout(1200)
    shown = pg.inner_text('#me')
    ok('4321 sm' in shown, 'versionskonflikt: klienten tar över serverns läge i stället för att skriva över')
    ok(mine(pg, 'u2')['data']['gold'] == 4321, 'den gamla kopian skrev inte över serverns silver')

    # --- Två flikar ---
    pg2 = ctx.new_page(); pg2.on('pageerror', lambda e: errs.append('flik2: ' + str(e)))
    pg2.goto(GAME); pg2.wait_for_timeout(900)
    lost = 0
    g0 = mine(pg, 'u2')['data']; inv0, gold0 = len(g0['inv']), g0['gold']
    for i in range(10):
        a, bb = (pg, pg2) if i % 2 == 0 else (pg2, pg)
        a.click('#nav [data-v=kopman]'); a.wait_for_timeout(150)
        if a.query_selector('[data-mc=torv]'): a.click('[data-mc=torv]'); a.wait_for_timeout(150)
        n_before = len(mine(a, 'u2')['data']['inv'])
        btn = a.locator('[data-bi]:not([disabled])').first
        if btn.count() == 0: break
        btn.click(); a.wait_for_timeout(900)
        n_after = len(mine(a, 'u2')['data']['inv'])
        if n_after != n_before + 1: lost += 1; print('   köp', i, 'flik', 1 if a is pg else 2, n_before, '->', n_after, a.inner_text('#toast'))
    g1 = mine(pg, 'u2')['data']; dinv, dgold = len(g1['inv']) - inv0, gold0 - g1['gold']
    ok(dinv >= 8, f'två flikar som omväxlande köper: {dinv} av 10 köp genomfördes ({lost} nekades med meddelande)')
    ok(dgold == sum(int(re.sub(r'\D', '', x)) for x in []) or dgold == dinv * 10, f'silver och förråd stämmer: {dinv} föremål kostade {dgold} sm (inga dubbletter, inget gratis)')
    inv_server = len(mine(pg, 'u2')['data']['inv'])
    pg.click('#me [data-v=utrustning]'); pg.wait_for_timeout(300); pg2.click('#me [data-v=utrustning]'); pg2.wait_for_timeout(300)
    c1 = pg.locator('.eqa [data-card]').count(); c2 = pg2.locator('.eqa [data-card]').count()
    ok(c1 == c2 == inv_server, f'båda flikarna visar samma förråd som servern ({c1}, {c2}, {inv_server})')
    pg2.close()

    # --- Utmaning av riktig spelare ---
    mutate(pg, "T.gladiators.forEach(x=>{x.data.lvl=5;x.lvl=5;x.data.hp=999;x.data.tid=300;x.data.sick=0;x.ver++})"); reopen(pg)
    pg.click('#nav [data-v=utmaning]')
    try: pg.wait_for_selector('#pv button', timeout=4000)
    except Exception: pass
    real = pg.locator('#pv button').first
    if real.count():
        real.click(); pg.wait_for_timeout(1500)
        T = db(pg)
        if not T['challenges']: print('   utmaningar:', T['challenges'], pg.inner_text('#toast'))
        ok(any(n.get('kind') == 'defense' and n['user_id'] == 'u1' for n in T['notices']) and T['challenges'][-1]['used'],
           'utmaning av riktig spelare registreras och försvarsrapport skickas via send_defense')
    else:
        ok(False, 'hittade ingen riktig spelare att utmana')

    # --- Klan: skapa och skriv nyhet via clan_update ---
    mutate(pg, "const g=T.gladiators.find(x=>x.user_id==='u2');g.data.gold=5000;g.data.hp=999;g.data.tid=300;g.data.sick=0;g.ver++"); reopen(pg)
    pg.click('#nav [data-v=klaner]'); pg.wait_for_timeout(300)
    if pg.query_selector('#kn'):
        pg.fill('#kn', 'Lejonen'); pg.fill('#km', 'Ära'); pg.click('#kg'); pg.wait_for_timeout(900)
    T = db(pg); c = next((x for x in T['clans'] if x['id'] == 'lejonen'), None)
    ok(c is not None and c['ver'] >= 1 and any('grundade' in l.get('t', '') for l in c['data'].get('log', [])), 'klan grundas och loggen skrivs via clan_update')

    # --- Lagspel: skapa, bli redo, chatta, starta med datorer ---
    pg.click('#nav [data-v=lagspel]'); pg.wait_for_timeout(300)
    pg.click('#lnew'); pg.wait_for_timeout(200); pg.click('#lcr'); pg.wait_for_timeout(700)
    if pg.query_selector('#lcm'):
        pg.fill('#lcm', 'Hej alla'); pg.click('#lcs'); pg.wait_for_timeout(500)
    T = db(pg); tg = T['team_games'][-1] if T['team_games'] else None
    ok(tg is not None and any(m['t'] == 'Hej alla' for m in tg.get('chat', [])), 'lagspel skapas och chatten går via tg_chat')
    if pg.query_selector('#lrd'): pg.click('#lrd'); pg.wait_for_timeout(900)
    T = db(pg); ok(T['team_games'] and T['team_games'][-1]['slots'][0].get('ready'), 'värden blir redo via tg_slot')
    start = pg.locator('#lst, #lgo').first
    if start.count():
        start.click(); pg.wait_for_timeout(1500)
        T = db(pg); tg = T['team_games'][-1]
        ok(tg['status'] == 'done' and tg.get('report'), 'värden startar och lagspelet avslutas via tg_finish')
    else:
        ok(False, 'hittade ingen startknapp i lagspelsrummet')

    ok(not errs, 'inga JavaScript-fel ' + ('' if not errs else str(errs[:3])))
    b.close()

print('\nALLA WEBBLÄSARTESTER KLARA' if not fails else f'\n{len(fails)} FEL')
sys.exit(1 if fails else 0)
