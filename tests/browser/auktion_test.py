"""Webbläsartester för auktionerna (migrering 008). Kör från repots rot:
  python3 tests/browser/auktion_test.py"""
import os, re, sys, json
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
page = re.sub(r'<script src="vendor/supabase/supabase\.js[^"]*"></script>', '<script src="tests/browser/mock-supabase.js"></script>', src)
page = re.sub(r'(<script src="config\.js[^"]*"></script>)', r'\1\n<script>HARENA_CONFIG.serverhandling={}</script>', page)
if os.environ.get('LAS'): page = page.replace('<script src="tests/browser/mock-supabase.js"></script>', '<script>window.__LAS=1</script><script src="tests/browser/mock-supabase.js"></script>')
open(os.path.join(ROOT, '_mock8.html'), 'w', encoding='utf-8').write(page)
URL = 'file://' + os.path.join(ROOT, '_mock8.html'); GAME = URL + '#spel'
fails = []
def ok(c, t):
    print(('OK   ' if c else 'FEL  ') + t)
    if not c: fails.append(t)
def mutate(pg, js): pg.evaluate("(()=>{const T=window.__mock.load();" + js + ";window.__mock.store(T)})()")
def db(pg): return pg.evaluate('window.__mock.load()')
def me(pg): return next(g for g in db(pg)['gladiators'] if g['user_id'] == 'u1')['data']
def S(pg): return pg.evaluate('JSON.parse(JSON.stringify(window.__h.S))')
def go(pg): pg.evaluate("window.__h.go('auktion')"); pg.wait_for_timeout(800)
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
    mutate(pg, """T.world[0].data={build:{auk:{lv:2,p:0}}};const g=T.gladiators.find(x=>x.user_id==='u1');g.data.gold=2000;g.data.inv=[{u:500,id:'w_sva_0_0',ench:[]},{u:501,id:'w_yxa_0_0',ench:[]}];g.data.eq={};g.data.mats={jarn:10};g.data.nu=600;g.ver++;
      T.gladiators.push({user_id:'u9',name:'Bosse',ver:1,data:{name:'Bosse',gold:100,inv:[],mats:{},nu:1,eq:{}}});
      T.auctions.push({id:9001,seller:'u9',seller_name:'Bosse',item:{id:'w_sta_0_0',n:'Stav'},price:50,kind:'item',qty:1,start_price:50,buyout:200,bid:null,bidder:null,bidder_name:null,bids:0,last_bid_at:null,ends_at:new Date(Date.now()+864e5).toISOString(),status:'open'},
        {id:9002,seller:'u9',seller_name:'Bosse',item:{id:'stal',n:'Stål'},price:5,kind:'mat',qty:3,start_price:5,buyout:null,bid:null,bidder:null,bidder_name:null,bids:0,last_bid_at:null,ends_at:new Date(Date.now()+3600e3).toISOString(),status:'open'})""")
    pg.goto(GAME); pg.reload(); pg.wait_for_timeout(1000); go(pg)
    body = pg.inner_text('#main')
    ok('Pågående auktioner' in body and 'Mina auktioner/bud' in body and 'Avslutade' in body and 'Skapa auktion' in body, 'sidan har flikar och knappen Skapa auktion')
    ok('tre minuter' in body and 'Dölj info/bild' in body, 'informationsrutan visas')
    ok('Bosse' in body and 'Ej satt' in body and 'Inget bud' in body, 'pågående auktioner listas med säljare, utköpspris och bud')
    pg.click('[data-acat="mat"]'); pg.wait_for_timeout(300); ok('Stål' in pg.inner_text('#main') and 'Stav' not in pg.inner_text('#main table'), 'kategorifiltret fungerar')
    pg.click('[data-acat="all"]'); pg.wait_for_timeout(300)
    # Skapa auktion
    pg.click('#anew'); pg.wait_for_timeout(300); pg.select_option('#aitem', 'u500'); pg.fill('#astart', '30'); pg.fill('#abo', '90'); pg.click('#aok'); pg.wait_for_timeout(900)
    ok(not any(i['u'] == 500 for i in me(pg)['inv']) and not any(i['u'] == 500 for i in S(pg)['inv']), 'skapa auktion: föremålet lämnar förrådet')
    ok(any(a['seller'] == 'u1' and a['status'] == 'open' for a in db(pg)['auctions']) and 'Mina auktioner' in pg.inner_text('#main'), 'auktionen syns under Mina auktioner/bud')
    pg.click('#anew'); pg.wait_for_timeout(300); pg.select_option('#aitem', 'mjarn'); pg.fill('#aqty', '4'); pg.fill('#astart', '5'); pg.click('#aok'); pg.wait_for_timeout(900)
    ok(me(pg)['mats']['jarn'] == 6, 'material kan auktioneras (4 av 10 järn)')
    # Bud
    pg.evaluate("(()=>{const s=window.__h.sel();s.atab='open'})()"); go(pg)
    pg.click('[data-av="9001"]'); pg.wait_for_timeout(400); g0 = S(pg)['gold']
    pg.fill('#abid', '60'); pg.click('#abidb'); pg.wait_for_timeout(900)
    ok(S(pg)['gold'] == g0 - 60 and me(pg)['gold'] == g0 - 60, 'bud: silvret dras direkt')
    ok(next(a for a in db(pg)['auctions'] if a['id'] == 9001)['bidder'] == 'u1', 'budet sparas')
    # Utköp
    pg.click('#abuy'); pg.wait_for_timeout(900)
    ok(any(i['id'] == 'w_sta_0_0' for i in S(pg)['inv']) and S(pg)['gold'] == g0 - 200, 'utköp: varan till köparen, budet räknas av')
    ok(next(g for g in db(pg)['gladiators'] if g['user_id'] == 'u9')['data']['gold'] == 300, 'säljaren får silvret')
    # Dra tillbaka
    mine = next(a for a in db(pg)['auctions'] if a['seller'] == 'u1' and a['kind'] == 'item' and a['status'] == 'open')
    pg.evaluate(f"(()=>{{window.__h.sel().auk={mine['id']}}})()"); go(pg); pg.click('#awd'); pg.wait_for_timeout(900)
    ok(any(i['id'] == 'w_sva_0_0' for i in S(pg)['inv']), 'säljaren drar tillbaka och får tillbaka föremålet')
    # Avslut när tiden har gått ut
    mutate(pg, "T.auctions.filter(a=>a.status==='open').forEach(a=>a.ends_at=new Date(Date.now()-60000).toISOString())")
    pg.evaluate("(()=>{const s=window.__h.sel();s.auk=null;s.atab='done'})()"); pg.evaluate("window.__h.go('info')"); pg.wait_for_timeout(200)
    pg.evaluate("window.__h.go('auktion')"); pg.wait_for_timeout(300); pg.evaluate("NET.aucSettle()"); pg.wait_for_timeout(300)
    pg.evaluate("(()=>{window.__h.sel().atab='done'})()"); pg.evaluate("window.__h.go('info')"); pg.wait_for_timeout(16000) if False else None
    ok(all(a['status'] != 'open' for a in db(pg)['auctions']), 'auktioner avslutas när tiden har gått ut')
    pg.reload(); pg.wait_for_timeout(900); pg.evaluate("(()=>{window.__h.sel().atab='done'})()"); go(pg)
    ok('Osåld' in pg.inner_text('#main') or 'Såld' in pg.inner_text('#main'), 'avslutade auktioner visas under Avslutade')
    # Arsenalen: Auktionera öppnar formuläret
    pg.evaluate("window.__h.go('arsenal')"); pg.wait_for_timeout(300)
    btn = pg.locator('[data-auk]').first
    if btn.count():
        btn.click(); pg.wait_for_timeout(600); ok(pg.locator('#aitem').count() == 1 and pg.eval_on_selector('#aitem', 'e=>e.value') != '', 'Auktionera i arsenalen öppnar formuläret med föremålet valt')
    ok(not errs, 'inga JavaScript-fel' + ('' if not errs else ': ' + '; '.join(errs[:3])))
    b.close()
os.remove(os.path.join(ROOT, '_mock8.html'))
print(f'\n{len(fails)} TEST MISSLYCKADES' if fails else '\nALLA AUKTIONSTESTER (WEBBLÄSARE) KLARA')
sys.exit(1 if fails else 0)
