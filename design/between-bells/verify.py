"""Run with Python Playwright and Chromium: python verify.py."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

DIR = Path(__file__).resolve().parent
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN") or None)
    page = browser.new_page(viewport={"width":1280,"height":960})
    errors=[]
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((DIR/"index.html").as_uri())
    routes=page.get_by_role("group",name="Choose a route")
    search=page.get_by_role("button",name="Find routes")
    expect(routes.get_by_role("button")).to_have_count(3)
    expect(page.locator("#fit")).to_have_text("4 min to spare")
    page.screenshot(path=DIR/"desktop.png", full_page=True)
    page.get_by_label("Step-free only").check()
    search.press("Enter")
    expect(routes.get_by_role("button")).to_have_count(2)
    expect(page.locator("#fit")).to_have_text("1 min to spare")
    routes.get_by_role("button",name="Covered arcade",exact=False).press("Enter")
    expect(routes.get_by_role("button",name="Covered arcade",exact=False)).to_have_attribute("aria-pressed","true")
    expect(page.locator("#fit")).to_have_text("2 min over your time")
    page.get_by_label("Mostly covered only").check()
    search.click()
    expect(routes.get_by_role("button")).to_have_count(1)
    expect(page.get_by_role("status")).to_contain_text("1 route")
    page.get_by_label("To",exact=True).select_option("uni")
    search.click()
    expect(page.locator("#error")).to_have_text("No route matches your selected needs. Try a different destination or, if suitable, change a filter.")
    expect(page.locator("#details")).not_to_be_visible()
    page.get_by_label("To",exact=True).select_option("lib")
    search.click()
    expect(page.get_by_role("status")).to_have_text("Choose two different places.")
    expect(page.locator("#map-path")).to_have_attribute("d","")
    page.set_viewport_size({"width":360,"height":800})
    page.reload()
    assert page.evaluate("document.documentElement.scrollWidth === window.innerWidth")
    expect(page.get_by_role("button",name="Find routes")).to_be_visible()
    page.screenshot(path=DIR/"mobile.png",full_page=True)
    assert not errors, errors
    print("PASS: default ranking, step-free filtering, keyboard activation, late arrival, covered-only filtering, empty results, same-place recovery, 360px layout and no JavaScript exceptions")
