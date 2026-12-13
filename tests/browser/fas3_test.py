"""Webbläsartester för fas 3: gladiatorskolan räknas på servern.
Attrappen (tests/browser/mock-supabase.js) kör samma serverkod (server/strid.js)
som Edge Function "fight". Kör från repots rot:  python3 tests/browser/fas3_test.py"""
import os, re, sys, json
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
page = re.sub(r'<script src="vendor/supabase/supabase\.js[^"]*"></script>',
              '<script src="tests/browser/mock-supabase.js"></script>', src)
page = re.sub(r'(<script src="spel\.js[^"]*"></script>)', r'\1\n<script src="server/strid.js"></script>', page)
assert 'mock-supabase' in page and 'server/strid.js' in page
if os.environ.get('LAS'): page = page.replace('<script src="tests/browser/mock-supabase.js"></script>', '<script>window.__LAS=1</script><script src="tests/browser/mock-supabase.js"></script>')
open(os.path.join(ROOT, '_mock3.html'), 'w', encoding='utf-8').write(page)
URL = 'file://' + os.path.join(ROOT, '_mock3.html')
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

def db(pg): return pg.evaluate('window.__mock.load()')
def mine(pg, uid='u1'): return next((g for g in db(pg)['gladiators'] if g['user_id'] == uid), None)
def canon(v): return json.dumps(v, sort_keys=True, ensure_ascii=False)
def client_S(pg): return pg.evaluate('JSON.parse(JSON.stringify(window.__h.S))')
def server_on(pg, on=True): pg.evaluate(f"window.HARENA_CONFIG.serverstrid={{school:{'true' if on else 'false'}}}")
def heal(pg): pg.evaluate("(()=>{const S=window.__h.S;S.hp=9999;S.tid=999;S.sick=0})()")
def fight(pg):
    pg.evaluate("window.__h.go('skola')"); pg.wait_for_timeout(200)
    pg.click('#tgo'); pg.wait_for_timeout(900)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1000, 'height': 900})
    pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
    register(pg, 'Anna', 'a@test.se'); create(pg, 'Anna')
    ok(pg.evaluate('typeof STRID') == 'object', 'serverkoden finns i testsidan')

    # --- Avstängt: striden räknas i webbläsaren som förut ---
    server_on(pg, False); heal(pg); fight(pg)
    ok(pg.evaluate('window.__fnCalls||0') == 0 and pg.locator('.report').count() == 1, 'avstängt: striden räknas i webbläsaren, servern anropas inte')

    # --- Påslaget: servern räknar ---
    server_on(pg, True); heal(pg); pg.evaluate("window.__h.go('skola')"); pg.wait_for_timeout(200)
    pg.select_option('#tg1', 'def') if pg.locator('#tg1').count() else None
    v0 = mine(pg)['ver']; n0 = len(db(pg).get('fights', []))
    pg.click('#tgo'); pg.wait_for_timeout(900)
    g = mine(pg); d = db(pg)
    ok(pg.evaluate('window.__fnCalls') == 1, 'påslaget: striden skickas till servern')
    ok(pg.locator('.report').count() == 1 and 'Gladiatorskolan' in pg.inner_text('.report'), 'rapporten från servern visas')
    ok(len(d.get('fights', [])) == n0 + 1, 'servern sparar en strid')
    ok(canon(client_S(pg)) == canon(g['data']), 'webbläsaren visar exakt det som servern sparade')
    ok(g['data']['stats'].get('fights') == 2 and len(g['data']['hist']) == 2, 'historik och statistik fortsätter från striden i webbläsaren')
    ok(any(x.get('source') == 'server' and x.get('actor') == 'apply_fight' for x in d['log']), 'ändringen loggas med källan server')
    if pg.locator('#tg1').count() == 0:
        ok(g['data']['tac'] is not None, 'taktiken skickas med')

    # --- Taktik ändrad precis före striden används av servern ---
    pg.evaluate("window.__h.go('skola')"); pg.wait_for_timeout(200)
    sels = pg.eval_on_selector_all('select', 'e=>e.map(x=>x.id)')
    tac_sel = next((s for s in sels if s in ('tp', 'tac', 'tg1', 'tpr')), sels[0] if sels else None)
    if tac_sel:
        vals = pg.eval_on_selector_all(f'#{tac_sel} option', 'e=>e.map(x=>x.value)')
        pg.select_option(f'#{tac_sel}', vals[-1]); pg.wait_for_timeout(100)
        before = mine(pg)['data']['tac']
        label = pg.eval_on_selector(f'#{tac_sel} option:checked', 'e=>e.textContent')
        heal(pg); pg.click('#tgo'); pg.wait_for_timeout(900)
        ok(label in pg.inner_text('.report') and mine(pg)['data']['tac'] == before, f'taktik vald precis före striden gäller striden ({label}), standardtaktiken ändras inte')

    # --- Svaret försvinner på vägen: samma request_id skickas igen, striden räknas en gång ---
    heal(pg); n0 = len(db(pg)['fights']); c0 = pg.evaluate('window.__fnCalls'); v0 = mine(pg)['ver']
    pg.evaluate('window.__dropReply=1'); fight(pg)
    d = db(pg)
    ok(pg.evaluate('window.__fnCalls') == c0 + 2, 'svaret försvann: webbläsaren försöker igen')
    ok(len(d['fights']) == n0 + 1 and len(set(f['request_id'] for f in d['fights'])) == len(d['fights']), 'striden räknades ändå bara en gång')
    ok(pg.locator('.report').count() == 1 and canon(client_S(pg)) == canon(mine(pg)['data']), 'rapporten visas och webbläsaren har serverns läge')

    # --- Servern nekar: meddelandet visas, inget ändras ---
    v0 = mine(pg)['ver']
    pg.evaluate("()=>{NET.fight=async()=>({ok:false,error:'Testfel från servern.'})}"); heal(pg); fight(pg)
    ok('Testfel från servern' in pg.inner_text('body') and pg.locator('.report').count() == 0, 'servern nekar: felet visas och ingen rapport')
    pg.evaluate("()=>{NET.fight=async()=>{throw new Error('nät')}}"); heal(pg); fight(pg)
    ok('Kunde inte nå servern' in pg.inner_text('body'), 'servern svarar inte: ett tydligt meddelande visas')
    pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900)

    # --- Två flikar: den andra fliken får serverns läge ---
    pg2 = ctx.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e))); pg2.goto(GAME); pg2.wait_for_timeout(900)
    server_on(pg, True); heal(pg); fight(pg); pg.wait_for_timeout(800)
    ok(canon(client_S(pg2)) == canon(mine(pg)['data']), 'en annan öppen flik laddar serverns läge efter striden')
    pg2.close()

    # --- Många strider i följd: allt stämmer mellan webbläsare och server ---
    good = 0
    for i in range(12):
        heal(pg); fight(pg)
        if canon(client_S(pg)) == canon(mine(pg)['data']) and pg.locator('.report').count() == 1: good += 1
    ok(good == 12, f'12 serverstrider i följd: webbläsaren och servern stämmer i {good} av 12 (skolnivå {mine(pg)["data"]["school"]})')

    # --- Bestar på servern ---
    pg.evaluate("(()=>{const S=window.__h.S;S.lvl=6;S.base.str=160})()")
    pg.evaluate("window.HARENA_CONFIG.serverstrid={school:true,beast:true}")
    c0 = pg.evaluate('window.__fnCalls'); n0 = len(db(pg)['fights']); good = 0
    for i in range(6):
        heal(pg); pg.evaluate("(()=>{window.__h.S.dead=0;window.__h.S.race='man'})()")
        pg.evaluate("window.__h.go('bestar')"); pg.wait_for_timeout(150); pg.evaluate("window.__h.go('bestar')") if False else None
        if pg.locator('[data-b="3"]').count(): pg.click('[data-b="3"]'); pg.wait_for_timeout(150)
        pg.click('#tgo'); pg.wait_for_timeout(900)
        if pg.locator('.report').count() == 1 and 'Vildhund' in pg.inner_text('.report') and canon(client_S(pg)) == canon(mine(pg)['data']): good += 1
    ok(pg.evaluate('window.__fnCalls') == c0 + 6 and len(db(pg)['fights']) == n0 + 6, 'bestar skickas till servern och sparas')
    ok(good == 6, f'bestar: rapporten visas och webbläsaren stämmer med servern i {good} av 6')

    ok(not errs, 'inga JavaScript-fel' + ('' if not errs else ': ' + '; '.join(errs[:3])))
    b.close()

os.remove(os.path.join(ROOT, '_mock3.html'))
print(f'\n{len(fails)} TEST MISSLYCKADES' if fails else '\nALLA FAS 3-TESTER KLARA')
sys.exit(1 if fails else 0)
