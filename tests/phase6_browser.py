import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
 c=b.new_context(viewport={'width':390,'height':844})
 t=c.new_page()
 t.set_default_timeout(4500)
 t.on('pageerror',lambda e:print('ERROR',e))
 t.add_init_script('window.pulses=[];navigator.vibrate=ms=>{pulses.push(ms);return true}')
 ext_fonts=[]
 t.on('request',lambda req:ext_fonts.append(req.url) if 'fonts.googleapis.com' in req.url or 'fonts.gstatic.com' in req.url else None)
 t.goto('http://127.0.0.1:5173')
 t.click('#btn-lang-en')
 t.wait_for_selector('#btn-open-module-position_time_graph')
 assert t.locator('[id^=btn-open-module]').count()==3
 for s in ['0.75','1','1.25','1.5']:
  t.select_option('.dw-access select',s)
  t.reload()
  assert t.input_value('.dw-access select')==s
 t.click('#btn-lang-en')
 assert not t.is_checked('.dw-access input')
 # Verify Preview vibration works BEFORE opting in (TalkBack-aware haptic requirement).
 t.get_by_text('Preview vibration').click()
 assert t.evaluate('pulses')==[35]
 t.check('.dw-access input')
 t.click('#btn-open-module-position_time_graph')
 t.click('#btn-overview-point-p3')
 t.click('#btn-speak-math-coords')
 assert '60 metres' in t.locator('[aria-live=polite]').all_text_contents()[-1]
 t.get_by_text('Zoom selected region').click()
 assert 'scale(2)' in t.locator('.canvas-stage-wrapper').get_attribute('style')
 print('dev ok')
 # Temporary silent audio exercises real HTMLMediaElement behaviour.
 import io,wave,tempfile
 from pathlib import Path
 buf=io.BytesIO()
 with wave.open(buf,'wb') as w:
  w.setparams((1,2,8000,0,'NONE','none'))
  w.writeframes(bytes(160000))
 t.route('**/clips/*.wav',lambda r:r.fulfill(body=buf.getvalue(),content_type='audio/wav'))
 with tempfile.TemporaryDirectory(dir='.') as root:
  base=Path(root)
  (base/'fixture.html').write_text('<div id="root"></div><script type="module" src="./fixture.tsx"></script>')
  (base/'fixture.tsx').write_text("""import {createRoot} from 'react-dom/client';
import {Access,Clip} from '../src/components/Access.tsx';
createRoot(document.getElementById('root')!).render(<><Access lang="en"/><Clip lang="en" file="a.wav" label="A"/><Clip lang="en" file="b.wav" label="B"/></>)""")
  t.goto('http://127.0.0.1:5173/'+base.name+'/fixture.html')
  t.wait_for_selector('audio',state='attached')
  t.wait_for_selector('audio',state='attached')
  assert t.evaluate('[...document.querySelectorAll("audio")].every(a=>a.paused)')
  t.get_by_role('button',name='Play A',exact=True).click()
  t.wait_for_function('document.querySelector("audio").currentTime>0.1')
  for s in ['0.75','1','1.25','1.5']:
   t.select_option('select',s)
   assert t.evaluate('document.querySelector("audio").playbackRate')==float(s)
  t.get_by_role('button',name='Pause A').click()
  assert t.evaluate('document.querySelector("audio").paused')
  t.get_by_role('button',name='Replay A').click()
  t.wait_for_function('!document.querySelector("audio").paused')
  t.get_by_role('button',name='Play B',exact=True).click()
  t.wait_for_function('document.querySelectorAll("audio")[1].currentTime>0')
  assert t.evaluate('document.querySelector("audio").paused')
  # External pause (OS/headset/TalkBack focus loss) must reset button label back to Play.
  t.evaluate('document.querySelectorAll("audio")[1].pause()')
  t.get_by_role('button',name='Play B',exact=True).wait_for()
  print('playback ok')
 t.unroute_all()
 t.goto('http://127.0.0.1:4173')
 t.click('#btn-lang-en')
 t.get_by_text('App saved.',exact=False).wait_for()
 assert not t.locator('.dw-access input').count()
 c.set_offline(True)
 t.reload()
 t.wait_for_selector('#btn-lang-ta')
 assert 'Mukta Malar' in t.locator('#btn-lang-ta').evaluate('(el) => getComputedStyle(el).fontFamily')
 for weight in [400, 600, 700]:
  assert t.evaluate("""async weight => {
    const faces = await document.fonts.load(weight + ' 24px "Mukta Malar"', 'தமிழ் வரைபடம்');
    return faces.some(face => face.status === 'loaded' && Number(face.weight) === weight);
  }""", weight), f'Missing offline Tamil font weight {weight}'
 print('offline Mukta Malar 400, 600 and 700 ok')
 t.click('#btn-lang-en')
 t.get_by_text('App saved.',exact=False).wait_for()
 print('offline reload ok')
 t.evaluate("async()=>{let cache=await caches.open((await caches.keys())[0]);await cache.delete('/icon.svg')}")
 t.reload()
 t.click('#btn-lang-en')
 t.get_by_text('Offline files could not be verified').wait_for()
 print('missing cached file detected')
 assert not ext_fonts, f'Unexpected external font requests: {ext_fonts}'
 print('zero external font requests ok')
 b.close()
