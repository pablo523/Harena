"""Webbläsartester för turneringar (admin skapar, spelas på servern) och meriter.
Kör från repots rot:  python3 tests/browser/turnering_test.py"""
import os, re, sys, json
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
page = re.sub(r'<script src="vendor/supabase/supabase\.js[^"]*"></script>', '<script src="tests/browser/mock-supabase.js"></script>', src)
page = re.sub(r'(<script src="spel\.js[^"]*"></script>)', r'\1\n<script src="server/strid.js"></script>\n<script src="server/turnering.js"></script>', page)
if os.environ.get('LAS'): page = page.replace('<script src="tests/browser/mock-supabase.js"></script>', '<script>window.__LAS=1</script><script src="tests/browser/mock-supabase.js"></script>')
open(os.path.join(ROOT, '_mock4.html'), 'w', encoding='utf-8').write(page)
URL = 'file://' + os.path.join(ROOT, '_mock4.html'); GAME = URL + '#spel'

fails = []
def ok(c, t):
    print(('OK   ' if c else 'FEL  ') + t)
    if not c: fails.append(t)
def register(pg, name, email):
    pg.click('.bubble [data-p=medlem]'); pg.wait_for_timeout(200)
    pg.fill('#ju', name); pg.fill('#je', email); pg.fill('#jp', 'hemligt1'); pg.fill('#jp2', 'hemligt1'); pg.click('#join .btn'); pg.wait_for_timeout(600)
def create(pg, name):
    pg.fill('#nm', name); pg.click('input[name=rc][value=man]'); pg.click('#cn'); pg.wait_for_timeout(150)
    for k, v in [('hal', 40), ('str', 40), ('uth', 25), ('sva', 30), ('sko', 15)]:
        pg.fill(f'input[data-k={k}]', str(v)); pg.wait_for_timeout(40)
    pg.click('#cn'); pg.wait_for_timeout(150); pg.click('#cn'); pg.wait_for_timeout(900)
def mutate(pg, js): pg.evaluate("(()=>{const T=window.__mock.load();" + js + ";window.__mock.store(T)})()")
def db(pg): return pg.evaluate('window.__mock.load()')
def mine(pg, uid): return next(g for g in db(pg)['gladiators'] if g['user_id'] == uid)
def canon(v): return json.dumps(v, sort_keys=True, ensure_ascii=False)
def go(pg, v): pg.evaluate(f"window.__h.go('{v}')"); pg.wait_for_timeout(700)

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1100, 'height': 900}); pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
    register(pg, 'Anna', 'a@test.se'); create(pg, 'Anna')
    mutate(pg, "const g=T.gladiators.find(x=>x.user_id==='u1');g.data.lvl=6;g.data.give=60;g.ver++")  # ger upp tidigt, så att hon inte dör i testet
    pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900)

    ok('Kvällsturneringen' not in open(os.path.join(ROOT,'game.js'),encoding='utf-8').read().split('function events(')[1].split('function resolveEvents')[0], 'inga automatiska turneringar finns kvar (bara dagliga bataljer)')
    go(pg, 'turnering')
    ok('Sista anmälan är alltid 11 minuter före start' in pg.inner_text('body') and 'Det finns inga aktiva turneringar' in pg.inner_text('body'), 'turneringssidan visar info och tom lista')
    ok(pg.locator('#tnew').count() == 0, 'en vanlig spelare ser inte knappen Skapa turnering')

    # Gör Anna till admin
    mutate(pg, "T.profiles.find(x=>x.id==='u1').is_admin=true"); pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900); go(pg, 'turnering')
    ok(pg.locator('#tnew').count() == 1, 'admin ser knappen Skapa turnering')
    pg.click('#tnew'); pg.wait_for_timeout(200)
    pg.fill('#tn', 'Vinterspelen'); pg.fill('#tlo', '4'); pg.fill('#thi', '10'); pg.fill('#tfee', '15'); pg.fill('#tpot', '200')
    pg.select_option('#titm', index=3); pg.check('#tbot')
    pg.click('#tok'); pg.wait_for_timeout(900)
    d = db(pg); t = d['tournaments'][0] if d['tournaments'] else None
    ok(t and t['name'] == 'Vinterspelen' and t['fee'] == 15 and t['bots'] and t['prize_item'], 'admin skapar en turnering från formuläret')
    ok('Vinterspelen' in pg.inner_text('body') and 'Öppen för anmälan' in pg.inner_text('body'), 'turneringen syns bland aktiva turneringar')

    # Anmälan och avanmälan
    pg.click(f'[data-tour="{t["id"]}"]'); pg.wait_for_timeout(500)
    ok('Turneringsinfo' in pg.inner_text('#main') and 'Plats 1' in pg.inner_text('#main') and 'Sista anmälan' in pg.inner_text('#main'), 'turneringen visar flikar, priser och tider')
    pg.click('[data-tt2="mitt"]'); pg.wait_for_timeout(300)
    g0 = mine(pg, 'u1')['data']['gold']
    pg.click('#tsign'); pg.wait_for_timeout(900)
    ok(mine(pg, 'u1')['data']['gold'] == g0 - 15 and pg.evaluate('window.__h.S.gold') == g0 - 15, 'anmälan drar avgiften och webbläsaren visar det nya saldot')
    ok(len(db(pg)['tournament_signups']) == 1, 'anmälan sparas')
    ok(pg.locator('#tleave').count() == 1 and 'anmäld' in pg.inner_text('body'), 'efter anmälan visas Anmäld och knappen Avanmäl')
    pg.click('#tleave'); pg.wait_for_timeout(900)
    ok(mine(pg, 'u1')['data']['gold'] == g0 and len(db(pg)['tournament_signups']) == 0, 'avanmälan betalar tillbaka')
    pg.click('#tsign'); pg.wait_for_timeout(900)

    # Starttiden passerar: turneringen spelas på servern när sidan öppnas
    pre = mine(pg, 'u1')
    mutate(pg, f"T.tournaments.find(x=>x.id==={t['id']}).starts_at=new Date(Date.now()-60000).toISOString()")
    go(pg, 'turnering'); pg.wait_for_timeout(1500)
    tt = next(x for x in db(pg)['tournaments'] if x['id'] == t['id'])
    ok(tt['status'] == 'done' and pg.evaluate('window.__tourRuns') >= 1, f"turneringen spelas på servern när starttiden har passerat (vinnare: {tt['result'].get('winner')})")
    post = mine(pg, 'u1')
    ok(post['ver'] > pre['ver'] and len(post['data']['hist']) > len(pre['data']['hist']), 'matcherna hamnar i Annas historik')
    ok(canon(pg.evaluate('JSON.parse(JSON.stringify(window.__h.S))')) == canon(post['data']), 'webbläsaren laddar gladiatorn efter turneringen')
    pg.evaluate("(()=>{const s=window.__h.sel();s.tour=null;s.ttab='t'})()"); go(pg, 'turnering')
    body = pg.inner_text('#main') if pg.locator('#main').count() else pg.inner_text('body')
    ok('Vinterspelen' in body and 'Avgjord' in body, 'turneringen syns under Tidigare turneringar' + ('' if 'Avgjord' in body else ' :: ' + body[:600].replace(chr(10), ' | ')))
    pg.click(f'[data-tour="{t["id"]}"]'); pg.wait_for_timeout(500)
    ok(pg.locator('.bracket .bm').count() >= 2 and 'segrare' in pg.inner_text('#main').lower(), 'schemat visar matcherna och segraren')
    ok(pg.locator('.bracket .lost').count() >= 1, 'förlorarna är överstrukna i schemat')
    pg.click('[data-tt2="del"]'); pg.wait_for_timeout(300); ok('Anna' in pg.inner_text('#main') and '(bot)' in pg.inner_text('#main'), 'deltagarna visas, med bottar')
    pg.click('[data-tt2="schema"]'); pg.wait_for_timeout(300)
    if pg.locator('[data-trep]').count():
        pg.locator('[data-trep]').first.click(); pg.wait_for_timeout(500)
        ok(pg.locator('.report').count() == 1, 'stridsrapporten från turneringen kan visas')

    # Admin ställer in en turnering
    mutate(pg, "T.tournaments.push({id:999,name:'Inställda',lo:1,hi:60,races:null,team_size:1,max_slots:8,fee:0,pot_extra:0,prize_item:null,death:false,bots:false,legend:false,starts_at:new Date(Date.now()+3600e3).toISOString(),status:'open',result:null})")
    pg.evaluate("(()=>{window.__h.sel().tour=999})()"); pg.evaluate('window.__h.loadTours()'); pg.wait_for_timeout(500); go(pg, 'turnering')
    pg.click('#tcancel'); pg.wait_for_timeout(900)
    ok(next(x for x in db(pg)['tournaments'] if x['id'] == 999)['status'] == 'cancelled', 'admin kan ställa in en turnering')

    # Meriter
    mutate(pg, "const g=T.gladiators.find(x=>x.user_id==='u1');g.data.lvl=31;g.lvl=31;g.ver++"); pg.goto(GAME); pg.reload(); pg.wait_for_timeout(900)
    pg.evaluate("(()=>{const S=window.__h.S;S.merits={legend:[{t:Date.now(),n:'Legendspelen'},{t:Date.now(),n:'Legendspelen'}]}})()"); go(pg, 'info')
    txt = pg.inner_text('.merits')
    ok('Meriter' in txt and 'Legend' in txt and 'Veteran (grad 30)' in txt and '2' in txt, 'meriterna visas på profilen (Legend ×2, Veteran grad 30)')

    ok(not errs, 'inga JavaScript-fel' + ('' if not errs else ': ' + '; '.join(errs[:3])))
    b.close()
os.remove(os.path.join(ROOT, '_mock4.html'))
print(f'\n{len(fails)} TEST MISSLYCKADES' if fails else '\nALLA TURNERINGSTESTER (WEBBLÄSARE) KLARA')
sys.exit(1 if fails else 0)
