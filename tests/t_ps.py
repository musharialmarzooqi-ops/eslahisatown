import base64,sys
html=open('/home/claude/student-activities.html').read()
APP='<!doctype html><html><head><meta charset="utf-8"></head><body>'+html+'</body></html>'
from playwright.sync_api import sync_playwright
combos=sys.argv[1] if len(sys.argv)>1 else 'all'
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1300,'height':950},locale='ar')
    pg.route('http://demo.local/',lambda r:r.fulfill(body=APP,content_type='text/html; charset=utf-8'))
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://demo.local/');pg.wait_for_timeout(4000)
    pg.evaluate("""S.settings={main:{name:'جمعية الإصلاح - فرع مدينة عيسى',siteName:'العمل الطلابي - مدينة عيسى',brand:'#0b7a3e',insta:'@eslah_isa'}};
      S.activities={a1:{name:'رحلة إلى متحف البحرين الوطني',topic:'نتعرف على تاريخ بلادنا',date:'2026-12-03',start:'16:00',end:'19:00',location:'متحف البحرين الوطني',section:'seeds',term:'term1',category:'رحلة',status:'plan',notes:'إحضار وجبة خفيفة\\nالالتزام بلبس الفريق'}};saveLocal();UI.tab='acts';render()""")
    pg.wait_for_timeout(800)
    pg.evaluate("UI.tab='acts';render();openPoster('a1')");pg.wait_for_timeout(1500)
    pg.screenshot(path='/tmp/claude-0/t/ui.png')
    sets=[dict(layout=l) for l in ['ticket','split','circle']]+[dict(layout='ticket',pal='night',deco='moon'),dict(layout='split',pal='sunset',deco='confetti',badge=1),dict(layout='circle',pal='violet',deco='rays',bgm='mesh'),
          dict(layout='classic',deco='stars',bgm='mesh',acc2='#ff8fa3'),dict(layout='type',deco='waves',bgm='duo',pal='sky'),dict(layout='arch',deco='bubbles',pal='ink',tc='acc'),
          dict(layout='ticket',style='light',deco='confetti'),dict(layout='circle',size='story',deco='stars'),{'layout':'split','size':'square','is':120,'ms':130}]
    import json
    urls=pg.evaluate("""async(sets)=>{const out=[];for(const z of sets){const a={...psAct()};const o={...PS,...z};if(z.badge){o.tx={...(o.tx||{}),badge:'للأولاد من ٧ إلى ١٢ سنة'}}const c=await drawPoster(a,o);out.push(c.toDataURL('image/jpeg',.7))}
      const tw=360,th=450,cols=4,rows=Math.ceil(out.length/cols),G=document.createElement('canvas');G.width=cols*tw;G.height=rows*th;const g=G.getContext('2d');
      for(let i=0;i<out.length;i++){const im=new Image();await new Promise(r=>{im.onload=r;im.src=out[i]});const sc=Math.min(tw/im.width,th/im.height);g.drawImage(im,(i%cols)*tw+(tw-im.width*sc)/2,Math.floor(i/cols)*th,im.width*sc,im.height*sc)}
      return G.toDataURL('image/jpeg',.85)}""",sets)
    open('/tmp/claude-0/t/grid.jpg','wb').write(base64.b64decode(urls.split(',')[1]))
    pg.click('[data-a="psLucky"]');pg.wait_for_timeout(1200);pg.click('[data-a="psUndo"]');pg.wait_for_timeout(600)
    print(errs);b.close()
