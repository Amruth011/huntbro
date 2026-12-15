import asyncio, json, base64, time, re
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright, expect

ROOT = Path('/tmp/browser/contacts-routine')
ROOT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=15000)
UID = '00000000-0000-4000-8000-000000000009'
JID = '00000000-0000-4000-8000-000000000010'
USER = {'id': UID, 'email': 'fixture@example.test', 'aud': 'authenticated', 'role': 'authenticated', 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-01-01T00:00:00Z'}
def encoded(value):
    return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip('=')
TOKEN = encoded({'alg': 'HS256', 'typ': 'JWT'}) + '.' + encoded({'sub': UID, 'exp': int(time.time()) + 3600, 'aud': 'authenticated'}) + '.fixture'
TABLES = {
    'jobs': [{'id': JID, 'user_id': UID, 'company': 'Fixture Labs', 'role': 'Test Engineer', 'status': 'Applied', 'applied_date': '2026-12-01', 'created_at': '2026-12-01T10:00:00Z', 'updated_at': '2026-12-01T10:00:00Z', 'notes': 'Recorded test context', 'jd_text': 'React TypeScript APIs'}],
    'wins_vents': [{'id': 'interview-fixture', 'user_id': UID, 'kind': 'interview', 'company': 'Fixture Labs', 'content': json.dumps({'role': 'Test Engineer', 'date': '2026-12-02', 'outcome': 'Waiting', 'rounds': 'Technical', 'topics': 'React', 'questions': 'Explain hooks', 'tips': 'Use a concrete example', 'rehire': '', 'mastered': []}), 'created_at': '2026-12-02T10:00:00Z', 'updated_at': '2026-12-02T10:00:00Z'}],
    'job_events': [],
    'saved_jobs': [],
    'outreach_targets': [{'id': 'contact-priya', 'user_id': UID, 'company': ' fixture  labs ', 'contact_name': 'Priya Recruiter', 'contact_title': 'Talent Partner', 'contact_role': None, 'email': 'priya@example.test', 'linkedin_url': 'https://example.test/priya', 'status': 'Replied', 'contacted_at': '2026-12-10T10:00:00Z', 'notes': f'Application: /jobs/{JID}', 'created_at': '2026-12-10T10:00:00Z', 'updated_at': '2026-12-10T10:00:00Z'}],
}

def form_input(page, label):
    return page.locator('form label').filter(has_text=re.compile(r'^' + re.escape(label))).locator('..').locator('input')

def form_textarea(page, label):
    return page.locator('form label').filter(has_text=re.compile(r'^' + re.escape(label))).locator('..').locator('textarea')

async def ignore_optional(page):
    dialog = page.get_by_role('alertdialog')
    await expect(dialog).to_be_visible()
    await dialog.get_by_role('button', name='Ignore & save', exact=True).click()

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={'width': 1280, 'height': 1800}, permissions=['clipboard-read', 'clipboard-write'])
        async def service(route):
            request = route.request
            url = urlparse(request.url)
            headers = {'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range', 'content-range': '0-0/1'}
            if '/auth/' in url.path:
                await route.fulfill(status=200, headers=headers, body=json.dumps(USER))
                return
            table = url.path.rsplit('/', 1)[-1]
            rows = TABLES.setdefault(table, [])
            params = parse_qs(url.query)
            def matches(row):
                return all(not vals[0].startswith('eq.') or str(row.get(key)) == vals[0][3:] for key, vals in params.items())
            result = [r for r in rows if matches(r)]
            if request.method == 'POST':
                payload = request.post_data_json
                payload = payload if isinstance(payload, list) else [payload]
                result = [{'id': f'fixture-{table}-{len(rows) + i}', 'created_at': '2026-12-15T10:00:00Z', 'updated_at': '2026-12-15T10:00:00Z', 'sent_at': '2026-12-15T10:00:00Z', **r} for i, r in enumerate(payload)]
                rows.extend(result)
            elif request.method == 'PATCH':
                for row in result:
                    row.update(request.post_data_json)
            single = 'application/vnd.pgrst.object+json' in request.headers.get('accept', '')
            body = json.dumps((result[0] if result else None) if single else result)
            await route.fulfill(status=200, headers=headers, body='' if request.method == 'HEAD' else body)
        await context.route('https://*.supabase.co/**', service)
        await context.route('https://example.test/**', lambda route: route.fulfill(status=200, content_type='text/html', body='<h1>Fixture link</h1>'))
        page = await context.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: print('BROWSER', m.text) if m.type == 'error' else None)
        try:
            await page.goto('http://localhost:8080/', wait_until='domcontentloaded')
            await page.evaluate('(s) => localStorage.setItem("huntbro-auth", JSON.stringify(s))', {'access_token': TOKEN, 'refresh_token': 'fixture', 'expires_at': int(time.time()) + 3600, 'expires_in': 3600, 'token_type': 'bearer', 'user': USER})
            await page.goto('http://localhost:8080/dashboard', wait_until='domcontentloaded')
            routine = page.locator('[aria-label="Daily hunt routine"]')
            await expect(routine).to_contain_text('Routine 0/3')
            await routine.screenshot(path=str(ROOT / 'routine-start.png'))
            await routine.get_by_role('link', name='Log or update 1 application', exact=True).click()
            await expect(page.get_by_role('heading', name='Add a job', exact=True)).to_be_visible()
            await form_input(page, 'Job role / title').fill('New Engineer')
            await form_input(page, 'Company').fill('New Labs')
            await page.get_by_role('button', name='Save job', exact=True).click()
            await ignore_optional(page)
            await expect(page).to_have_url(re.compile(r'/dashboard$'))
            await expect(routine).to_contain_text('Routine 1/3')
            await expect(routine.get_by_role('button', name='Done: Log or update 1 application', exact=True)).to_have_attribute('aria-pressed', 'true')
            assert any(row['company'] == 'New Labs' and row['role'] == 'New Engineer' for row in TABLES['jobs'])
            print('check 1 ok: routine opens add form and completes only after a successful insert')

            await page.goto('http://localhost:8080/jobs/' + JID, wait_until='domcontentloaded')
            people = page.locator('section').filter(has=page.get_by_role('heading', name='People at Fixture Labs', exact=True))
            await expect(people).to_contain_text('Priya Recruiter · Talent Partner')
            await expect(people).to_contain_text('Replied · contacted 2026-12-10')
            await expect(people.get_by_role('link', name='Email Priya Recruiter', exact=True)).to_have_attribute('href', 'mailto:priya@example.test')
            await expect(people.get_by_role('link', name='LinkedIn profile of Priya Recruiter', exact=True)).to_have_attribute('href', 'https://example.test/priya')
            await page.get_by_role('button', name='Message a new contact', exact=True).click()
            dialog = page.get_by_role('dialog')
            await expect(dialog.get_by_role('heading', name='Reach out / Follow-up', exact=True)).to_be_visible()
            await dialog.get_by_label('Contact name (optional)', exact=True).fill('Alex Manager')
            await dialog.get_by_label('Contact email (optional)', exact=True).fill('alex@example.test')
            await dialog.get_by_role('button', name='Save contact', exact=True).click()
            await expect(dialog.get_by_role('button', name='Contact saved', exact=True)).to_be_disabled()
            assert len(TABLES['outreach_targets']) == 2
            assert TABLES['outreach_targets'][1]['contact_name'] == 'Alex Manager'
            await page.keyboard.press('Escape')
            await expect(dialog).to_have_count(0)
            await expect(people).to_contain_text('Alex Manager')
            await people.screenshot(path=str(ROOT / 'application-contacts.png'))
            print('check 2 ok: recorded contacts and inline contact saving stay on the application')

            await form_textarea(page, 'Notes').fill('Updated during verification')
            await page.get_by_role('button', name='Update job', exact=True).click()
            await ignore_optional(page)
            await expect(page).to_have_url(re.compile(r'/dashboard$'))
            await expect(routine).to_contain_text('Routine 1/3')
            assert TABLES['jobs'][0]['notes'] == 'Updated during verification'
            saved = await page.evaluate('JSON.parse(localStorage.getItem("huntbro_daily_routine")).done')
            assert saved == ['pipeline'], saved
            print('check 3 ok: update saves and routine stays idempotent')

            await routine.get_by_role('button', name='Check 1 follow-up', exact=True).click()
            panel = page.locator('#action-center-panel')
            await expect(panel.get_by_text('Test Engineer · Fixture Labs', exact=True)).to_be_visible()
            await panel.get_by_role('button', name='Followed up', exact=True).click()
            await expect(routine).to_contain_text('Routine 2/3')
            await routine.get_by_role('link', name='Practise 1 interview question', exact=True).click()
            await expect(page.get_by_role('heading', name='Interview Prep', exact=True)).to_be_visible()
            await page.get_by_role('button', name='🎯 Practice mode', exact=True).click()
            await page.get_by_role('button', name='Flip to notes', exact=True).click()
            await page.get_by_role('button', name='Got it', exact=True).click()
            await expect(page.get_by_text('1 of 1 mastered', exact=True)).to_be_visible()
            await page.goto('http://localhost:8080/dashboard', wait_until='domcontentloaded')
            await expect(routine).to_contain_text('Routine 3/3')
            saved = await page.evaluate('JSON.parse(localStorage.getItem("huntbro_daily_routine")).done')
            assert set(saved) == {'pipeline', 'followup', 'practice'}, saved
            print('check 4 ok: follow-up and saved practice rating complete their own routine steps')

            await page.set_viewport_size({'width': 390, 'height': 844})
            await expect(routine).to_contain_text('Routine 3/3')
            assert await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            await routine.screenshot(path=str(ROOT / 'routine-phone.png'))
            await page.goto('http://localhost:8080/briefing/' + JID, wait_until='domcontentloaded')
            section = page.locator('section').filter(has=page.get_by_role('heading', name='People you know at Fixture Labs', exact=True))
            await expect(section).to_contain_text('Priya Recruiter · Talent Partner')
            await expect(section).to_contain_text('priya@example.test')
            await expect(section).to_contain_text('Alex Manager')
            await expect(section.get_by_role('link', name='Email Priya Recruiter', exact=True)).to_have_count(0)
            assert await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            await section.screenshot(path=str(ROOT / 'briefing-contacts-phone.png'))
            await page.set_viewport_size({'width': 1280, 'height': 1800})
            await section.screenshot(path=str(ROOT / 'briefing-contacts-desktop.png'))
            assert not errors, errors
            print('check 5 ok: printable briefing includes recorded contacts; desktop and phone have no overflow or runtime errors')
        except Exception:
            print(await page.locator('body').aria_snapshot())
            await page.screenshot(path=str(ROOT / 'failure.png'))
            raise
        finally:
            await browser.close()

asyncio.run(main())
