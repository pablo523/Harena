"""Webbläsartester: klanstrider, vidunder, klanträning och verkstaden på servern
(migrering 013). Kör från repots rot:  python3 tests/browser/klanstrid_test.py"""
import os, re, json
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
page = re.sub(r'<script src="vendor/supabase/supabase\.js[^"]*"></script>',
              '<script src="tests/browser/mock-supabase.js"></script>', src)
page = re.sub(r'(<script src="spel\.js[^"]*"></script>)', r'\1\n<script src="server/strid.js"></script>\n<script src="server/lagspel.js"></script>\n<script src="server/klan.js"></script>', page)
if os.environ.get('LAS'): page = page.replace('<script src="tests/browser/mock-supabase.js"></script>', '<script>window.__LAS=1</script><script src="tests/browser/mock-supabase.js"></script>')
open(os.path.join(ROOT, '_mock_kstr.html'), 'w', encoding='utf-8').write(page)
URL = 'file://' + os.path.join(ROOT, '_mock_kstr.html'); GAME = URL + '#spel'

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
    register(pg, 'Anna', 'a@test.se'); create(pg, 'Anna')
    mutate(pg, "T.clans.push({id:'lejon',name:'Lejonen',motto:'',leader:'u1',created_at:new Date().toISOString(),data:{allowApps:true,bank:0,tax:0},ver:0});T.gladiators.find(x=>x.user_id==='u1').clan='lejon'")
    boost(pg)
    def tab(t): pg.evaluate(f"(()=>{{window.__h.sel().ctab='{t}'}})()"); go(pg, 'minklan')
    clan = lambda: next(c for c in db(pg)['clans'] if c['id'] == 'lejon')['data']

    tab('strider'); pg.click('#cfight'); pg.wait_for_timeout(1200)
    ok('cfight' in kinds(pg) and len(clan().get('battles', [])) == 1 and pg.locator('.report').count() == 1, 'klanstriden körs på servern och sparas i klanen')
    boost(pg); tab('strider'); ok(pg.locator('#cfight').count() == 0 and 'Nästa klanstrid kan startas om' in pg.inner_text('body'), 'nästa klanstrid tidigast om sex timmar')

    tab('vidunder'); pg.locator('[data-mst]').first.click(); pg.wait_for_timeout(900)
    mon = (clan().get('mon') or [None])[0]
    ok(mon and mon['hp'] == mon['max'] and pg.evaluate('(window.__clanOps||[]).some(o=>o.monAdd)'), 'ledaren påbörjar en strid mot ett vidunder via servern')
    tab('vidunder'); pg.click('[data-mat]'); pg.wait_for_timeout(1200)
    m1 = next(x for x in clan()['mon'] if x['id'] == mon['id'])
    ok('cmon' in kinds(pg) and m1['used'] == 1 and 'i skada på vidundret' in pg.inner_text('.report'), 'attacken mot vidundret räknas på servern')

    boost(pg); pg.evaluate("(()=>{window.__h.sel().ctab='byggnader';window.__h.sel().cbuild='tra'})()"); go(pg, 'minklan')
    xp0 = mine(pg)['data']['xp']; lv0 = mine(pg)['data']['lvl']; pg.click('#ctrain'); pg.wait_for_timeout(900)
    d = mine(pg)['data']; ok(d.get('ctrainT') and (d['xp'] > xp0 or d['lvl'] > lv0), 'klanträningen ger erfarenhet via servern')

    # Verkstaden
    go(pg, 'verkstad'); pg.click('[data-job=vap]'); pg.wait_for_timeout(700)
    ok((mine(pg)['data'].get('job') or {}).get('id') == 'vap', 'yrket väljs via servern')
    ri = pg.evaluate("RECIPES.findIndex(x=>x.job==='vap'&&x.lv===1)")
    mats = pg.evaluate(f"RECIPES[{ri}].mats")
    mutate(pg, "const g=T.gladiators.find(x=>x.user_id==='u1');Object.assign(g.data.mats," + json.dumps(mats) + ");g.data.tid=999;g.ver++")
    pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900); go(pg, 'verkstad')
    pg.click(f'[data-rec="{ri}"]'); pg.wait_for_timeout(700)
    ok((mine(pg)['data'].get('proj') or {}).get('r') == ri, 'projektet påbörjas via servern')
    n0 = len(mine(pg)['data']['inv']); go(pg, 'verkstad'); pg.click('#work'); pg.wait_for_timeout(800)
    d = mine(pg)['data']; ok(d.get('proj') is None and (len(d['inv']) == n0 + 1 or pg.evaluate(f"RECIPES[{ri}].out.startsWith('mat:')")), 'arbetet görs via servern och föremålet hamnar i arsenalen')
    ok(pg.evaluate('window.__actCalls||0') >= 2, 'verkstaden går via servern')

    ok(not errs, 'inga JavaScript-fel' + (': ' + '; '.join(errs[:3]) if errs else ''))
    b.close()
print('\n' + (f'{len(fails)} TEST MISSLYCKADES' if fails else 'ALLA TESTER KLARA'))
raise SystemExit(1 if fails else 0)
