"""Browser acceptance for the approved DITS site, loopback only. Requires Playwright."""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "apps/web/src/lib/research/catalog.json"


def check(url, channel, capture):
    if not re.fullmatch(r"http://127\.0\.0\.1:\d{1,5}", url):
        raise ValueError("loopback preview URL required")
    catalog = json.loads(PUBLIC.read_bytes())
    latest = {e["report"]["id"]: e for e in catalog["editions"]}
    completed = [e["report"] for e in latest.values() if e["report"]["status"] == "completed"]
    errors = []
    requests = set()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, channel=channel, args=["--disable-background-networking"])
        ctx = browser.new_context(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce",
                                  service_workers="block")
        page = ctx.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)[:160]))
        page.on("console", lambda m: errors.append(m.text[:160]) if m.type == "error" else None)

        def restrict(route):
            if route.request.url.startswith(url + "/"):
                route.continue_()
            else:
                requests.add(route.request.resource_type)
                route.abort()

        page.route("**/*", restrict)

        def visit(path):
            result = page.goto(url + path, wait_until="networkidle")
            assert result.ok, (path, result.status)
            expect(page.locator("h1:visible")).to_have_count(1)
            assert page.locator('header:visible img').evaluate_all(
                "imgs => imgs.length > 0 && imgs.every(i => i.complete && i.naturalWidth > 0)"
            ), ("missing logo", path)
            if path.startswith("/research"):
                expect(page.locator("[data-research-revision]:visible")).to_have_attribute(
                    "data-research-revision", catalog["revision"])

        def image(name):
            if capture:
                folder = ROOT / "target/site-captures"
                folder.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=str(folder / (name + ".png")), full_page=False)

        def width(w):
            page.set_viewport_size({"width": w, "height": 940})
            page.evaluate("document.fonts.ready")
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (page.url, w)
            header = page.locator("header:visible").first
            assert header.evaluate("e=>e.scrollWidth<=e.clientWidth"), ("header overflow", w)
            assert page.locator("nav[aria-label=Research]:visible a").evaluate_all(
                """links => links.length === 5 && links.every(link => {
                  const box = link.getBoundingClientRect();
                  return link.contains(document.elementFromPoint(box.x + box.width/2, box.y + box.height/2));
                })"""), ("navigation obstructed", page.url, w)

        catalog_result = ctx.request.get(url + "/research/catalog.json")
        assert catalog_result.json() == catalog
        sitemap = ctx.request.get(url + "/sitemap.xml").text()
        for item in catalog["editions"]:
            r = item["report"]
            base = f"/research/{r['id']}/v/{item['version']}"
            assert base in sitemap
            result = ctx.request.get(url + base + "/manifest.json", max_redirects=0)
            if r["status"] == "completed":
                assert result.status == 200 and result.json() == r
                assert hashlib.sha256(result.body()).hexdigest() == item["sha256"]
                assert "attachment" in result.headers["content-disposition"]
            else:
                assert result.status == 404, (base, result.status)
        assert ctx.request.get(url + "/research/DITS-INV-0001/v/999/manifest.json").status == 404
        print("Catalog, sitemap, versioned downloads and missing manifests passed.")

        visit("/research")
        for w in (1440, 1024, 820, 640, 390, 320):
            width(w)
            if w in (1440, 820, 390):
                image(f"research-{w}")
        for w in ((390, 1440) if completed else ()):
            width(w)
            photo = page.get_by_role("button", name="Photo", exact=True)
            photo.focus()
            page.keyboard.press("Enter")
            expect(photo).to_have_attribute("aria-pressed", "true")
            expect(page.locator("figure:visible")).to_contain_text("separate photo")
            page.get_by_role("button", name="8 inputs", exact=True).click()
            expect(page.locator("figure:visible")).to_contain_text("eight deterministic")
            page.evaluate("window.scrollTo(0,0)")

        for path in ("findings", "experiments", "timeline", "roadmap", *latest.keys()):
            visit("/research/" + path)
            for w in (1440, 820, 390, 320):
                width(w)
                if w in (1440, 390) and path in ("findings", "experiments", "DITS-INV-0003"):
                    image(f"{path}-{w}")
            if path in latest:
                item = latest[path]
                report = item["report"]
                expect(page.locator("article[data-report-sha256]:visible")).to_have_attribute(
                    "data-report-sha256", item["sha256"])
                if report["status"] == "proposed":
                    expect(page.locator("article:visible")).to_contain_text(report["question"])
                    expect(page.locator("article:visible table, article:visible a[download]")).to_have_count(0)
                if report["status"] == "completed":
                    expect(page.locator("article:visible tbody tr")).to_have_count(len(report["panel"]))
                    expect(page.locator("article:visible")).to_contain_text(report["result"]["mean_delta"])
                    expect(page.locator("article:visible a[download]")).to_have_count(1)

        visit("/research/findings")
        search = page.get_by_role("searchbox", name="Search findings")
        if completed:
            selected = next((r for r in completed if r["result"]["verdict"] == "rejected"), completed[0])
            verdict = selected["result"]["verdict"]
            label = {"accepted": "Supported", "rejected": "Rejected", "inconclusive": "Inconclusive"}[verdict]
            key = selected["id"]
            search.fill(key + " " + selected["condition"])
            page.get_by_role("button", name=label, exact=True).click()
            expect(page.get_by_role("status").filter(has_text="1 entry")).to_be_visible()
            search.fill("unmatched control string")
            page.get_by_role("button", name="Clear search and filters").click()
            expect(search).to_have_value("")
            search.fill(key)
            page.locator("main:visible li h2 a:visible").first.click()
            page.wait_for_load_state("networkidle")
            expect(page).to_have_url(re.compile(f"/research/{key}/v/[0-9]+#results"))
            if verdict == "rejected":
                expect(page.locator("article:visible")).to_contain_text("Hypothesis rejected")
        else:
            expect(page.get_by_role("status").filter(has_text="0 entries")).to_be_visible()
        visit("/research")
        page.get_by_role("button", name="Open navigation menu").click()
        expect(page.get_by_role("navigation", name="Mobile navigation").get_by_role(
            "link", name="Research", exact=True)).to_be_visible()
        page.keyboard.press("Escape")
        page.set_viewport_size({"width": 1440, "height": 940})
        page.emulate_media(color_scheme="dark")
        visit("/research")
        image("research-dark")
        expect(page.get_by_role("navigation", name="Main navigation").get_by_role(
            "link", name="Research", exact=True)).to_be_visible()
        assert not requests, ("external request categories", requests)
        assert not errors, errors[:4]
        print("Search, filtering, keyboard controls, evidence links, navigation, 320–1440 px and dark mode passed.")
        browser.close()


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("url", nargs="?", help="loopback URL, or omit to run the local standalone build")
    p.add_argument("--channel", choices=["msedge", "chrome", "chromium"])
    p.add_argument("--capture", action="store_true")
    a = p.parse_args()
    if a.url:
        check(a.url, a.channel, a.capture)
    else:
        import sys
        sys.path.insert(0, str(ROOT))
        from research.publication.delivery import WEB, Website
        site = Website()
        build_id = (WEB / ".next/BUILD_ID").read_text().strip()
        site.preview(json.loads(PUBLIC.read_bytes()), build_id,
                     inspect=lambda url: check(url, a.channel, a.capture))
