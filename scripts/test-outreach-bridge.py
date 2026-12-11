import asyncio, json, base64, time, re
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright, expect
ROOT=Path('/tmp/browser/outreach-bridge')
ROOT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=15000)
UID='00000000-0000-4000-8000-000000000009'
USER={'id':UID,'email':'fixture@example.test','aud':'authenticated','role':'authenticated','app_metadata':{},'user_metadata':{},'created_at':'2026-01-01T00:00:00Z'}
def encoded(value): return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip('=')
# Synthetic session, served only to a fully intercepted test service.
TOKEN=encoded({'alg':'HS256','typ':'JWT'})+'.'+encoded({'sub':UID,'exp':int(time.time())+3600,'aud':'authenticated'})+'.fixture'
TABLES={'jobs':[]}
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  context=await browser.new_context(viewport={'width':1280,'height':1800},permissions=['clipboard-read','clipboard-write'])
  failures={'next_save':False}
  async def service(route):
   request=route.request; url=urlparse(request.url)
   headers={'content-type':'application/json','access-control-allow-origin':'*','access-control-expose-headers':'content-range','content-range':'0-0/1'}
   if '/auth/' in url.path:
    await route.fulfill(status=200,headers=headers,body=json.dumps(USER)); return
   table=url.path.rsplit('/',1)[-1]; rows=TABLES.setdefault(table,[]); params=parse_qs(url.query)
   def matches(row):
    return all(not vals[0].startswith('eq.') or str(row.get(key))==vals[0][3:] for key,vals in params.items())
   result=[r for r in rows if matches(r)]
   if table=='jobs' and request.method=='POST' and failures['next_save']:
    failures['next_save']=False
    await route.fulfill(status=500,headers=headers,body=json.dumps({'message':'Fixture save failed'})); return
   if request.method=='POST':
    payload=request.post_data_json; payload=payload if isinstance(payload,list) else [payload]
    result=[{'id':f'fixture-{len(rows)+i}', 'created_at':'2026-12-09T10:00:00Z','sent_at':'2026-12-09T10:00:00Z',**r} for i,r in enumerate(payload)]; rows.extend(result)
   elif request.method=='PATCH':
    for row in result: row.update(request.post_data_json)
   single='application/vnd.pgrst.object+json' in request.headers.get('accept','')
   body=json.dumps((result[0] if result else None) if single else result)
   await route.fulfill(status=200,headers=headers,body='' if request.method=='HEAD' else body)
  TABLES['jobs']=[]
  TABLES['outreach_targets']=[{'id':'contact-fixture','user_id':UID,'company':'Bridge Labs','target_role':'Quality Engineer','contact_name':'Sam','email':'sam@example.test','status':'Replied','priority':'Medium','location':'Pune','notes':'Asked for resume','job_portal_url':'https://example.test/job','created_at':'2026-12-01T10:00:00Z','updated_at':'2026-12-01T10:00:00Z'}]
  TABLES['outreach_log']=[{'id':'cold-fixture','user_id':UID,'target_id':'contact-fixture','company':'Bridge Labs','recipient_name':'Sam','recipient_title':'Recruiter','channel':'Email','status':'Interview','subject':'Interview invitation','purpose':'Job application','notes':'Round not specified','sent_at':'2026-12-01','created_at':'2026-12-01T10:00:00Z'}]
  await context.route('https://*.supabase.co/**',service)
  await context.route('https://example.test/**',lambda route: route.fulfill(status=200,content_type='text/html',body='<h1>Fixture job post</h1>'))
  page=await context.new_page()
  errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda m: m.type=='error' and print('CONSOLE:',m.text))
  try:
   await page.goto('http://localhost:8080/',wait_until='domcontentloaded')
   await page.evaluate('(s)=>localStorage.setItem("huntbro-auth",JSON.stringify(s))',{'access_token':TOKEN,'refresh_token':'fixture','expires_at':int(time.time())+3600,'expires_in':3600,'token_type':'bearer','user':USER})
   await page.goto('http://localhost:8080/outreach',wait_until='domcontentloaded')
   async def ready():
    await expect(page.get_by_text('Draft from outreach',exact=False)).to_be_visible()
    await expect(field('Company').get_by_role('textbox')).to_have_value('Bridge Labs')
   def field(name):
    return page.locator(r'div.space-y-1\.5').filter(has=page.locator('label').filter(has_text=re.compile('^'+re.escape(name)+r'\s*\*?$')))
   await page.get_by_role('link',name='Track application',exact=True).click()
   await ready()
   await expect(field('Job role / title').get_by_role('textbox')).to_have_value('Quality Engineer')
   await expect(field('Notes').get_by_role('textbox')).to_have_value(re.compile('sam@example.test'))
   assert 'sam' not in page.url and 'Bridge' not in page.url
   assert not TABLES['jobs']
   await page.screenshot(path=str(ROOT/'desktop.png'))
   print('check 1 ok: contact handoff uses only an ID, preserves recorded details, saves nothing')
   await field('Job role / title').get_by_role('textbox').fill('Senior Quality Engineer')
   await page.get_by_role('button',name='Save job',exact=True).click()
   await page.get_by_role('button',name='Ignore & save',exact=True).click()
   await expect(page).to_have_url(re.compile(r'/dashboard$'))
   assert len(TABLES['jobs'])==1 and TABLES['jobs'][0]['role']=='Senior Quality Engineer'
   assert TABLES['outreach_targets'][0]['status']=='Replied'
   print('check 2 ok: edited draft saves and leaves the original contact unchanged')
   await page.goto('http://localhost:8080/cold',wait_until='domcontentloaded')
   await page.get_by_role('link',name='Track application',exact=True).click()
   await ready()
   await expect(field('Job role / title').get_by_role('textbox')).to_have_value('Quality Engineer')
   await expect(field('Status').get_by_role('combobox')).to_have_text('Applied')
   await expect(field('Notes').get_by_role('textbox')).to_have_value(re.compile('Cold outreach · Email · Interview'))
   await field('Job role / title').get_by_role('textbox').fill('Senior Quality Engineer')
   await page.get_by_role('button',name='Save job',exact=True).click()
   await page.get_by_role('button',name='Ignore & save',exact=True).click()
   await expect(page.get_by_role('heading',name='Possible duplicate',exact=True)).to_be_visible()
   assert len(TABLES['jobs'])==1
   await page.get_by_role('button',name='Cancel (recommended)',exact=True).click()
   print('check 3 ok: cold message loads linked target role, preserves actual outreach stage in notes, warns on repeats')
   await page.set_viewport_size({'width':390,'height':844})
   await page.goto('http://localhost:8080/outreach',wait_until='domcontentloaded')
   await expect(page.get_by_role('link',name='Track application',exact=True)).to_be_visible()
   await page.screenshot(path=str(ROOT/'phone-contact.png'))
   assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
   await page.get_by_role('link',name='Track application',exact=True).click()
   await ready()
   await page.screenshot(path=str(ROOT/'phone-draft.png'))
   assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
   await page.goto('http://localhost:8080/cold',wait_until='domcontentloaded')
   await page.get_by_role('link',name='Track application',exact=True).click()
   await ready()
   assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
   print('check 4 ok: phone contact, cold-message action and editable form fit the screen')
   await page.goto('http://localhost:8080/jobs/new?outreach=removed',wait_until='domcontentloaded')
   await expect(page.get_by_role('alert').get_by_text("Couldn't load this outreach entry.",exact=False)).to_be_visible()
   await expect(page.get_by_role('button',name='Save job',exact=True)).to_have_count(0)
   await page.get_by_role('button',name='Back to outreach',exact=True).click()
   await expect(page.get_by_role('link',name='Track application',exact=True)).to_be_visible()
   print('check 5 ok: removed entries show recoverable failure, not an empty savable form')
   TABLES['outreach_log'][0]['target_id']=None
   await page.goto('http://localhost:8080/jobs/new?cold=cold-fixture',wait_until='domcontentloaded')
   await ready()
   await expect(field('Job role / title').get_by_role('textbox')).to_have_value('')
   assert TABLES['outreach_log'][0]['status']=='Interview'
   print('check 6 ok: unlinked messages leave role blank and do not modify outreach')
   await field('Job role / title').get_by_role('textbox').fill('Retry Engineer')
   failures['next_save']=True
   await page.get_by_role('button',name='Save job',exact=True).click()
   await page.get_by_role('button',name='Ignore & save',exact=True).click()
   await expect(page.get_by_text('Fixture save failed',exact=True)).to_be_visible()
   await expect(field('Job role / title').get_by_role('textbox')).to_have_value('Retry Engineer')
   assert len(TABLES['jobs'])==1
   await page.get_by_role('button',name='Save job',exact=True).click()
   await expect(page).to_have_url(re.compile(r'/dashboard$'))
   assert len(TABLES['jobs'])==2 and TABLES['jobs'][1]['role']=='Retry Engineer'
   print('check 7 ok: failed save retains the draft, retry saves exactly one application')
   TABLES['outreach_targets'][0]['user_id']='another-user'
   await page.goto('http://localhost:8080/jobs/new?outreach=contact-fixture',wait_until='domcontentloaded')
   await expect(page.get_by_role('alert').get_by_text("Couldn't load this outreach entry.",exact=False)).to_be_visible()
   await expect(page.get_by_role('button',name='Save job',exact=True)).to_have_count(0)
   print('check 8 ok: another account contact cannot populate the application draft')
   assert not errors,errors
  except Exception:
   print(await page.locator('body').aria_snapshot()); await page.screenshot(path=str(ROOT/'failure.png')); raise
  finally: await browser.close()
asyncio.run(main())
