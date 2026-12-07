html=open('/home/claude/student-activities.html').read()
APP='<!doctype html><html><head><meta charset="utf-8"></head><body>'+html+'</body></html>'
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1300,'height':1500},locale='ar')
    pg.route('http://demo.local/',lambda r:r.fulfill(body=APP,content_type='text/html; charset=utf-8'))
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://demo.local/');pg.wait_for_timeout(4000)
    pg.evaluate("""S.settings={main:{name:'جمعية الإصلاح - فرع مدينة عيسى',brand:'#0b7a3e'}};S.activities={a1:{name:'مسابقة القرآن الكريم',topic:'جزء عم',date:'2026-12-03',start:'16:00',end:'18:00',location:'جامع سبيكة النصف',section:'maali',term:'term1',status:'plan'}};saveLocal();UI.tab='acts';render();openPoster('a1')""")
    pg.wait_for_timeout(1200)
    pg.click('[data-a="psLucky"]');pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('details[data-pd=advOpen]').open=true;PS.advOpen=true");pg.click('[data-a="psOpt"][data-v="deco:moon"]');pg.wait_for_timeout(1200)
    pg.evaluate("document.querySelector('#modal .psctl').scrollTop=600");pg.wait_for_timeout(300)
    pg.screenshot(path='/tmp/claude-0/t/ui2.png')
    pg.click('[data-a="psDefSave"]');pg.wait_for_timeout(500);print(pg.evaluate("JSON.stringify(S.settings.main.psDef)"))
    pg.click('[data-a="psTxSave"]');pg.wait_for_timeout(800);print(pg.evaluate("JSON.stringify(S.activities.a1.posterOpt)"))
    print(errs);b.close()
