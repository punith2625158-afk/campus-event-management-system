"""Optional end-to-end test using a temporary database and local Chromium."""
import tempfile
import threading
from playwright.sync_api import sync_playwright, expect
import server

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    server.DB = tmp + '/demo.db'
    server.ledger.initialize(server.DB)
    http = server.Server(('127.0.0.1', 0), server.Handler)
    threading.Thread(target=http.serve_forever, daemon=True).start()
    browser = p.chromium.launch()
    a = browser.new_page()
    b = browser.new_page(viewport={'width': 360, 'height': 760})
    for page in [a, b]:
        page.goto(f'http://127.0.0.1:{http.server_port}')
        expect(page.locator('#map button')).to_have_count(48)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    b.locator('#map button').first.click()
    b.locator('#map button').nth(1).click()
    a.get_by_text('A1', exact=True).click()
    a.locator('#hold').click()
    expect(b.locator('#selection')).to_contain_text('Unavailable: A1')
    expect(b.locator('#hold')).to_be_disabled()
    b.locator('#clear').click()
    expect(b.locator('#map button').first).to_be_disabled()
    a.get_by_text('Release', exact=True).click()
    expect(b.locator('#map button').first).to_be_enabled()
    b.locator('#map button').first.click()
    b.locator('#hold').click()
    b.get_by_text('Confirm', exact=True).click()
    b.get_by_text('Booked #').wait_for(timeout=5000)
    b.reload()
    expect(b.locator('#tickets')).to_contain_text('Booked #')
    expect(a.locator('#map button').first).to_have_class('confirmed')
    a.locator('#auto').click()
    expect(a.locator('#tickets')).to_contain_text('₹700')
    expect(a.locator('#map .mine')).to_have_count(2)
    browser.close()
    http.shutdown()
    http.server_close()
    print('Two-session checkout passed')
