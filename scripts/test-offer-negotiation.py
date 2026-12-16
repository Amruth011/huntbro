import asyncio, json, base64, time, re
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright, expect

ROOT = Path('/tmp/browser/offer-negotiation')
ROOT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=15000)
UID = '00000000-0000-4000-8000-000000000009'
JID = '00000000-0000-4000-8000-000000000010'
USER = {'id': UID, 'email': 'fixture@example.test', 'aud': 'authenticated', 'role': 'authenticated', 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-01-01T00:00:00Z'}
def encoded(value):
    return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip('=')
TOKEN = encoded({'alg': 'HS256', 'typ': 'JWT'}) + '.' + encoded({'sub': UID, 'exp': int(time.time()) + 3600, 'aud': 'authenticated'}) + '.fixture'
TABLES = {
    'jobs': [{'id': JID, 'user_id': UID, 'company': 'Fixture Labs', 'role': 'Test Engineer', 'status': 'Offer', 'offered_ctc': 1200000, 'offered_ctc_max': None, 'ctc_currency': 'INR', 'ctc_period': 'Annual', 'applied_date': '2026-12-01', 'created_at': '2026-12-01T10:00:00Z', 'updated_at': '2026-12-01T10:00:00Z', 'notes': 'Recorded test context', 'jd_text': 'React TypeScript APIs'}],
    'wins_vents': [{'id': 'interview-fixture', 'user_id': UID, 'kind': 'interview', 'company': 'Fixture Labs', 'content': json.dumps({'role': 'Test Engineer', 'date': '2026-12-02', 'outcome': 'Waiting', 'rounds': 'Technical', 'topics': 'React', 'questions': 'Explain hooks', 'tips': 'Use a concrete example', 'rehire': '', 'mastered': []}), 'created_at': '2026-12-02T10:00:00Z', 'updated_at': '2026-12-02T10:00:00Z'}],
    'job_events': [],
    'saved_jobs': [],
    'outreach_targets': [{'id': 'contact-priya', 'user_id': UID, 'company': ' fixture  labs ', 'contact_name': 'Priya Recruiter', 'contact_title': 'Talent Partner', 'contact_role': None, 'email': 'priya@example.test', 'linkedin_url': 'https://example.test/priya', 'status': 'Replied', 'contacted_at': '2026-12-10T10:00:00Z', 'notes': f'Application: /jobs/{JID}', 'created_at': '2026-12-10T10:00:00Z', 'updated_at': '2026-12-10T10:00:00Z'}],
}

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
            TABLES['jobs'].append({**TABLES['jobs'][0], 'id': 'other-job', 'company': 'Other Labs', 'offered_ctc': 45000, 'ctc_period': 'Monthly', 'ctc_currency': 'USD'})
            await page.goto('http://localhost:8080/', wait_until='domcontentloaded')
            await page.evaluate('(s) => localStorage.setItem("huntbro-auth", JSON.stringify(s))', {'access_token': TOKEN, 'refresh_token': 'fixture', 'expires_at': int(time.time()) + 3600, 'expires_in': 3600, 'token_type': 'bearer', 'user': USER})
            await page.goto('http://localhost:8080/jobs/' + JID, wait_until='domcontentloaded')
            await expect(page.get_by_role('button', name='Review & negotiate offer', exact=True)).to_be_enabled()
            await page.get_by_role('button', name='Review & negotiate offer', exact=True).click()
            dialog = page.get_by_role('dialog')
            await expect(dialog.get_by_role('heading', name='Offer & CTC comparison', exact=True)).to_be_visible()
            offer1 = dialog.get_by_role('region', name='Offer 1', exact=True)
            await expect(offer1.get_by_label('Company', exact=True)).to_have_value('Fixture Labs')
            base = offer1.get_by_label('Base salary (INR, annual)', exact=True)
            await expect(base).to_have_value('')
            await expect(dialog.get_by_label('Email draft', exact=True)).to_contain_text('raise the base by around 10%')
            page.once('dialog', lambda d: d.dismiss())
            await offer1.get_by_role('button', name='Use package as base — confirm first', exact=True).click()
            await expect(base).to_have_value('')
            page.once('dialog', lambda d: d.accept())
            await offer1.get_by_role('button', name='Use package as base — confirm first', exact=True).click()
            await expect(base).to_have_value('1200000')
            await dialog.get_by_role('button', name='+15%', exact=True).click()
            await expect(dialog.get_by_label('Email draft', exact=True)).to_contain_text('₹13,80,000 per year')
            print('check 1 ok: selected application and explicit base confirmation produce accurate annual counter')

            await dialog.get_by_role('combobox', name='Address it to', exact=True).click()
            await page.get_by_role('option', name='Priya Recruiter', exact=True).click()
            draft = dialog.get_by_label('Email draft', exact=True)
            await expect(draft).to_contain_text('Hi Priya,')
            link = dialog.get_by_role('link', name='Open in email', exact=True)
            await expect(link).to_have_attribute('href', re.compile(r'^mailto:priya%40example.test\?'))
            href = await link.get_attribute('href')
            mail = parse_qs(urlparse(href).query)
            assert mail['body'][0] == await draft.inner_text()
            assert 'Fixture Labs' in mail['subject'][0]
            await dialog.get_by_role('button', name='Copy', exact=True).click()
            await expect(page.get_by_text('Copied', exact=True)).to_be_visible()
            assert await page.evaluate('navigator.clipboard.readText()') == await draft.inner_text()
            print('check 2 ok: saved contact, copy and mail link contain the displayed draft; nothing sent')

            offer2 = dialog.get_by_role('region', name='Offer 2', exact=True)
            await offer2.get_by_role('combobox', name='Application for offer 2', exact=True).click()
            await page.get_by_role('option', name='Other Labs · Test Engineer', exact=True).click()
            page.once('dialog', lambda d: d.accept())
            await offer2.get_by_role('button', name='Use package as base — confirm first', exact=True).click()
            group = dialog.get_by_role('group', name='Offer to write about', exact=True)
            await group.get_by_role('button', name='Other Labs', exact=True).click()
            await expect(draft).to_contain_text('$51,800 per month')
            await expect(draft).to_contain_text('Hi,')
            await expect(dialog.get_by_role('combobox', name='Address it to', exact=True)).to_have_count(0)
            await expect(link).to_have_attribute('href', re.compile(r'^mailto:\?'))
            assert 'also considering' not in await draft.inner_text()
            await group.get_by_role('button', name='Fixture Labs', exact=True).click()
            await expect(draft).to_contain_text('Hi,')
            print('check 3 ok: monthly units and contact isolation survive changing the selected offer')

            await dialog.get_by_label('Custom %', exact=True).fill('0')
            await expect(dialog.get_by_label('Custom %', exact=True)).to_have_attribute('aria-invalid', 'true')
            await expect(dialog.get_by_text('Enter a whole number from 1 to 100. The email uses 10% until then.', exact=True)).to_be_visible()
            await dialog.get_by_label('Custom %', exact=True).fill('12')
            await expect(draft).to_contain_text('₹13,44,000 per year')
            await dialog.get_by_role('button', name='More time', exact=True).click()
            await expect(draft).to_contain_text('3–5 additional business days')
            await dialog.get_by_role('button', name='Accept', exact=True).click()
            await expect(draft).to_contain_text('accept the Test Engineer offer at Fixture Labs')
            await expect(link).to_have_attribute('href', re.compile('Accepting%20the%20offer'))
            await dialog.get_by_role('button', name='Ask for more', exact=True).click()
            await draft.screenshot(path=str(ROOT / 'email-desktop.png'))
            await dialog.screenshot(path=str(ROOT / 'comparison-desktop.png'))
            print('check 4 ok: custom percentages and email types update without modifying the application')

            await page.set_viewport_size({'width': 390, 'height': 844})
            await expect(draft).to_contain_text('₹13,44,000 per year')
            await draft.screenshot(path=str(ROOT / 'email-phone.png'))
            await dialog.screenshot(path=str(ROOT / 'comparison-phone.png'))
            assert await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            assert await dialog.evaluate('(el) => el.scrollWidth <= el.clientWidth')
            await dialog.get_by_role('button', name='Close', exact=True).click()
            await expect(dialog).to_have_count(0)
            await page.get_by_role('button', name='Review & negotiate offer', exact=True).click()
            await expect(page.get_by_role('dialog').get_by_role('region', name='Offer 1', exact=True).get_by_label('Base salary (INR, annual)', exact=True)).to_have_value('1200000')
            print('check 5 ok: phone layout has no overflow and comparison figures remain when reopened')
            assert not errors, errors
        except Exception:
            print('FAILED at', page.url)
            print(await page.locator('body').aria_snapshot())
            await page.screenshot(path=str(ROOT / 'failure.png'))
            raise
        await browser.close()

asyncio.run(main())
