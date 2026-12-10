import asyncio, json, base64, time, re
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright, expect
ROOT=Path('/tmp/browser/resume-intelligence')
ROOT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=15000)
UID='00000000-0000-4000-8000-000000000009'
JID='00000000-0000-4000-8000-000000000010'
USER={'id':UID,'email':'fixture@example.test','aud':'authenticated','role':'authenticated','app_metadata':{},'user_metadata':{},'created_at':'2026-01-01T00:00:00Z'}
def encoded(value): return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip('=')
# Synthetic session, served only to a fully intercepted test service.
TOKEN=encoded({'alg':'HS256','typ':'JWT'})+'.'+encoded({'sub':UID,'exp':int(time.time())+3600,'aud':'authenticated'})+'.fixture'
TABLES={'jobs':[{'id':JID,'user_id':UID,'company':'Fixture Labs','role':'Test Engineer','status':'Applied','applied_date':'2026-12-01','created_at':'2026-12-01T10:00:00Z','updated_at':'2026-12-01T10:00:00Z','notes':'Recorded test context','job_description':'Testing APIs'}], 'wins_vents':[], 'job_events':[], 'saved_jobs':[{'id':'saved-fixture','user_id':UID,'title':'Saved Engineer','company':'Saved Labs','status':'Saved','priority':'Normal','url':'https://example.test/job','created_at':'2026-12-01T10:00:00Z','updated_at':'2026-12-01T10:00:00Z'}]}
TABLES['jobs'][0].update({'resume_id':'resume-fixture','resume_version':None,'jd_text':'React TypeScript APIs'})
TABLES['jobs'].append({'id':'legacy-app','user_id':UID,'company':'Legacy Labs','role':'Engineer','status':'Offer','resume_id':None,'resume_version':' frontend V3 ','jd_text':None,'applied_date':'2026-12-01'})
TABLES['resumes']=[{'id':'resume-fixture','user_id':UID,'name':'Frontend v3','kind':'resume','source_type':'paste','content_text':'React TypeScript APIs','created_at':'2026-12-01'}, {'id':'unused-resume','user_id':UID,'name':'Unused version','kind':'resume','source_type':'paste','content_text':'Python','created_at':'2026-12-01'}]
for rows in TABLES.values():
 for row in rows:
  row.setdefault('created_at','2026-12-01T10:00:00Z')
  row.setdefault('updated_at','2026-12-01T10:00:00Z')
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  context=await browser.new_context(viewport={'width':1280,'height':1800},permissions=['clipboard-read','clipboard-write'])
  async def service(route):
   request=route.request; url=urlparse(request.url)
   headers={'content-type':'application/json','access-control-allow-origin':'*','access-control-expose-headers':'content-range','content-range':'0-0/1'}
   if '/auth/' in url.path:
    await route.fulfill(status=200,headers=headers,body=json.dumps(USER)); return
   table=url.path.rsplit('/',1)[-1]; rows=TABLES.setdefault(table,[]); params=parse_qs(url.query)
   def matches(row):
    return all(not vals[0].startswith('eq.') or str(row.get(key))==vals[0][3:] for key,vals in params.items())
   result=[r for r in rows if matches(r)]
   if request.method=='POST':
    payload=request.post_data_json; payload=payload if isinstance(payload,list) else [payload]
    result=[{'id':f'fixture-{len(rows)+i}', 'created_at':'2026-12-09T10:00:00Z','sent_at':'2026-12-09T10:00:00Z',**r} for i,r in enumerate(payload)]; rows.extend(result)
   elif request.method=='PATCH':
    for row in result: row.update(request.post_data_json)
   single='application/vnd.pgrst.object+json' in request.headers.get('accept','')
   body=json.dumps((result[0] if result else None) if single else result)
   await route.fulfill(status=200,headers=headers,body='' if request.method=='HEAD' else body)
  await context.route('https://*.supabase.co/**',service)
  await context.route('https://example.test/**',lambda route: route.fulfill(status=200,content_type='text/html',body='<h1>Fixture job post</h1>'))
  page=await context.new_page()
  errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda m: print('BROWSER',m.text) if m.type=='error' else None)
  try:
   await page.goto('http://localhost:8080/',wait_until='domcontentloaded')
   await page.evaluate('(s)=>localStorage.setItem("huntbro-auth",JSON.stringify(s))',{'access_token':TOKEN,'refresh_token':'fixture','expires_at':int(time.time())+3600,'expires_in':3600,'token_type':'bearer','user':USER})
   await page.goto('http://localhost:8080/dashboard',wait_until='domcontentloaded')
   await page.goto('http://localhost:8080/resumes',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='Resumes & cover letters',exact=True)).to_be_visible()
   await page.get_by_text('Used in 2 applications',exact=True).click()
   links=page.get_by_role('list',name='Applications using Frontend v3',exact=True)
   await expect(links.get_by_role('link',name='Fixture Labs · Test Engineer',exact=True)).to_have_attribute('href','/jobs/'+JID)
   await expect(links.get_by_text('Applied',exact=True)).to_be_visible()
   await expect(links.get_by_role('link',name='Legacy Labs · Engineer',exact=True)).to_be_visible()
   await expect(page.get_by_text('Not linked to any applications',exact=True)).to_be_visible()
   print('check 1 ok: exact and legacy links, stages and unused resume state')
   await page.get_by_role('combobox',name='Load description from application',exact=True).click()
   await page.get_by_role('option',name='Fixture Labs · Test Engineer',exact=True).click()
   await expect(page.get_by_label('Job description',exact=True)).to_have_value('React TypeScript APIs')
   await page.get_by_role('combobox',name='Use a saved resume',exact=True).click()
   await page.get_by_role('option',name='Frontend v3',exact=True).click()
   await expect(page.get_by_label('Your resume text',exact=True)).to_have_value('React TypeScript APIs')
   await expect(page.get_by_label('100% keyword overlap',exact=True)).to_be_visible()
   print('check 2 ok: recorded description and resume load into keyword matching')
   await page.get_by_label('Job description',exact=True).fill('Manually edited description')
   await expect(page.get_by_role('combobox',name='Load description from application',exact=True)).to_have_text('Pasted / edited description')
   await expect(page.get_by_label('Your resume text',exact=True)).to_have_value('React TypeScript APIs')
   await page.get_by_role('combobox',name='Load description from application',exact=True).click()
   await expect(page.get_by_role('option',name='Legacy Labs · Engineer',exact=True)).to_have_count(0)
   await page.keyboard.press('Escape')
   print('check 3 ok: editing keeps resume intact and blank descriptions are excluded')
   await page.screenshot(path=str(ROOT/'desktop.png'))
   await page.set_viewport_size({'width':390,'height':844})
   await expect(links.get_by_role('link',name='Legacy Labs · Engineer',exact=True)).to_be_visible()
   assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
   await page.screenshot(path=str(ROOT/'phone.png'))
   await links.get_by_role('link',name='Fixture Labs · Test Engineer',exact=True).click()
   await expect(page.get_by_role('heading',name='Fixture Labs · Test Engineer',exact=True)).to_be_visible()
   print('check 4 ok: phone layout and linked application navigation')
   await page.goto('http://localhost:8080/resumes',wait_until='domcontentloaded')
   await expect(page.get_by_text('Used in 2 applications',exact=True)).to_be_visible()
   assert TABLES['jobs'][0]['jd_text']=='React TypeScript APIs'
   assert TABLES['resumes'][0]['content_text']=='React TypeScript APIs'
   assert not errors,errors
   print('check 5 ok: reload preserves links and matching does not alter saved content')
  except Exception:
   print(await page.locator('body').aria_snapshot()); await page.screenshot(path=str(ROOT/'failure.png')); raise
  finally: await browser.close()
asyncio.run(main())
