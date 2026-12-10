import asyncio, json, base64, time, re
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright, expect
ROOT=Path('/tmp/browser/command-workflows')
ROOT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=15000)
UID='00000000-0000-4000-8000-000000000009'
JID='00000000-0000-4000-8000-000000000010'
USER={'id':UID,'email':'fixture@example.test','aud':'authenticated','role':'authenticated','app_metadata':{},'user_metadata':{},'created_at':'2026-01-01T00:00:00Z'}
def encoded(value): return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip('=')
# Synthetic session, served only to a fully intercepted test service.
TOKEN=encoded({'alg':'HS256','typ':'JWT'})+'.'+encoded({'sub':UID,'exp':int(time.time())+3600,'aud':'authenticated'})+'.fixture'
TABLES={'jobs':[{'id':JID,'user_id':UID,'company':'Fixture Labs','role':'Test Engineer','status':'Applied','applied_date':'2026-12-01','created_at':'2026-12-01T10:00:00Z','updated_at':'2026-12-01T10:00:00Z','notes':'Recorded test context','job_description':'Testing APIs'}], 'wins_vents':[], 'job_events':[], 'saved_jobs':[{'id':'saved-fixture','user_id':UID,'title':'Saved Engineer','company':'Saved Labs','status':'Saved','priority':'Normal','url':'https://example.test/job','created_at':'2026-12-01T10:00:00Z','updated_at':'2026-12-01T10:00:00Z'}]}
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
    result=[{'id':f'fixture-{len(rows)+i}', 'created_at':'2026-12-09T10:00:00Z',**r} for i,r in enumerate(payload)]; rows.extend(result)
   elif request.method=='PATCH':
    for row in result: row.update(request.post_data_json)
   single='application/vnd.pgrst.object+json' in request.headers.get('accept','')
   body=json.dumps((result[0] if result else None) if single else result)
   await route.fulfill(status=200,headers=headers,body='' if request.method=='HEAD' else body)
  await context.route('https://*.supabase.co/**',service)
  await context.route('https://example.test/**',lambda route: route.fulfill(status=200,content_type='text/html',body='<h1>Fixture job post</h1>'))
  page=await context.new_page()
  errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
  try:
   await page.goto('http://localhost:8080/',wait_until='domcontentloaded')
   await page.evaluate('(s)=>localStorage.setItem("huntbro-auth",JSON.stringify(s))',{'access_token':TOKEN,'refresh_token':'fixture','expires_at':int(time.time())+3600,'expires_in':3600,'token_type':'bearer','user':USER})
   await page.goto('http://localhost:8080/dashboard',wait_until='domcontentloaded')
   async def select_job():
    await page.get_by_role('button',name=('Search' if page.viewport_size['width']<768 else 'Open command palette'),exact=True).filter(visible=True).click()
    await expect(page.get_by_role('combobox')).to_be_visible()
    await page.get_by_role('combobox').fill('Fixture Labs')
    await page.get_by_role('option',name=re.compile('Test Engineer')).click()
    await expect(page.get_by_role('option',name='Write a follow-up',exact=True)).to_be_visible()
   await select_job()
   await page.get_by_role('option',name='Write a follow-up',exact=True).click()
   await expect(page.get_by_label('Subject',exact=True)).to_have_value(re.compile('Test Engineer'))
   await page.get_by_role('button',name='Copy',exact=True).click()
   await expect(page.get_by_text("Follow-up recorded on Fixture Labs's timeline",exact=True)).to_be_visible()
   assert TABLES['job_events'][-1]['job_id']==JID
   await expect(page.get_by_role('heading',name='Write a follow-up',exact=True)).to_have_count(0)
   print('check 1 ok: follow-up handoff and saved event target the selected job')
   await select_job()
   await page.get_by_role('option',name='Debrief interview',exact=True).click()
   await page.get_by_label('Which round?',exact=True).fill('Technical round 1')
   await page.get_by_label('Questions they asked',exact=True).fill('How do you test APIs?')
   await page.get_by_role('button',name='Save debrief',exact=True).click()
   await expect(page.get_by_role('heading',name='Debrief this round',exact=True)).to_have_count(0)
   assert 'How do you test APIs?' in TABLES['wins_vents'][0]['content']
   print('check 2 ok: debrief saves linked interview notes and closes')
   await select_job()
   await page.get_by_role('option',name='Log activity',exact=True).click()
   await page.get_by_label('What happened?',exact=True).fill('Recruiter replied')
   await page.get_by_label('Stage after this (optional)',exact=True).select_option('Interview R1')
   await page.get_by_role('button',name='Save to timeline',exact=True).click()
   await expect(page.get_by_role('heading',name='Log activity',exact=True)).to_have_count(0)
   assert TABLES['jobs'][0]['status']=='Interview R1'
   assert TABLES['job_events'][-1]['title']=='Recruiter replied'
   await select_job()
   await expect(page.get_by_text(' · Fixture Labs · Interview R1',exact=True)).to_be_visible()
   print('check 3 ok: activity save updates stage and reopened search refreshes it')
   await page.get_by_role('option',name='Interview briefing',exact=True).click()
   await expect(page.get_by_role('heading',name='Fixture Labs · Test Engineer',exact=True)).to_be_visible()
   assert page.url.endswith('/briefing/'+JID)
   print('check 4 ok: briefing opens the selected application')
   await page.set_viewport_size({'width':390,'height':844})
   await select_job()
   await page.get_by_role('option',name='Debrief interview',exact=True).click()
   await expect(page.get_by_label('Which round?',exact=True)).to_be_visible()
   await page.get_by_role('dialog').screenshot(path=str(ROOT/'mobile.png'))
   assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
   await page.get_by_role('button',name='Cancel',exact=True).click()
   await select_job()
   await page.get_by_role('option',name='Log activity',exact=True).click()
   await expect(page.get_by_label('What happened?',exact=True)).to_have_value('')
   await page.get_by_role('button',name='Cancel',exact=True).click()
   async def select_saved():
    await page.get_by_role('button',name=('Search' if page.viewport_size['width']<768 else 'Open command palette'),exact=True).filter(visible=True).click()
    await page.get_by_role('combobox').fill('Saved Engineer')
    await page.get_by_role('option',name=re.compile('Saved Engineer')).click()
    await expect(page.get_by_role('option',name='Apply now',exact=True)).to_be_visible()
   await select_saved()
   await page.get_by_role('option',name='Apply now',exact=True).click()
   await expect(page.get_by_role('heading',name='Mark as Applied',exact=True)).to_be_visible()
   await expect(page.get_by_role('dialog').get_by_text(re.compile(r'^Saved Engineer @ Saved Labs\s*Everything below is optional'))).to_be_visible()
   await page.get_by_role('button',name='Cancel',exact=True).click()
   assert TABLES['saved_jobs'][0]['status']=='Saved'
   await page.get_by_role('button',name='Apply now',exact=True).click()
   await expect(page.get_by_role('heading',name='Mark as Applied',exact=True)).to_be_visible()
   await page.get_by_role('dialog').screenshot(path=str(ROOT/'saved-mobile.png'))
   await page.get_by_role('button',name='Cancel',exact=True).click()
   print('check 6 ok: phone quick-search and card open the same application dialog without premature save')
   await page.set_viewport_size({'width':1280,'height':1800})
   await select_saved()
   await page.get_by_role('option',name='Remind in 3 days',exact=True).click()
   await expect(page.get_by_text('Reminder set for 3 days from now',exact=True)).to_be_visible()
   from datetime import datetime, timezone
   delta=(datetime.fromisoformat(TABLES['saved_jobs'][0]['reminder_at'].replace('Z','+00:00'))-datetime.now(timezone.utc)).total_seconds()
   assert 259100 < delta <= 259200
   await select_saved()
   async with page.expect_popup() as popup:
    await page.get_by_role('option',name='Open job post',exact=True).click()
   opened=await popup.value
   await expect(opened).to_have_url('https://example.test/job')
   await opened.close()
   await select_saved()
   await page.get_by_role('option',name='View in Saved jobs',exact=True).click()
   await expect(page.get_by_role('searchbox',name='Search saved jobs',exact=True)).to_have_value('Saved Engineer')
   await page.screenshot(path=str(ROOT/'saved-desktop.png'))
   print('check 7 ok: saved reminder persists, post opens, and filtered view targets the selected role')
   assert not errors,errors
   print('check 5 ok: mobile handoff, cancel, clean reopen and no runtime errors')
  except Exception:
   print(await page.locator('body').aria_snapshot()); await page.screenshot(path=str(ROOT/'failure.png')); raise
  finally: await browser.close()
asyncio.run(main())
