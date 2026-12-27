"""Opt-in UI smoke test. No real authority, account, data creation or external traffic."""
import os
import secrets
import threading
import unittest

from . import roles, server, test_runtime
from . import control as c


class TestBrowser(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        test_runtime.TestRuntime.setUpClass()
        cls.addClassCleanup(test_runtime.TestRuntime.doClassCleanups)

    def test_operator(self):
        from playwright.sync_api import sync_playwright, expect
        f = test_runtime.TestRuntime()
        f.setUp()
        self.addCleanup(f.doCleanups)
        s = f.proposal()
        from .lab import registration
        from publication import records
        limits = registration.limits("inventory")
        consent = dict(verdict="approve", phase="inventory", bounds=limits, revision=f.revision,
                       predecessor=records.digest({}))
        excluded = c.proposed(f.db, dict(mode="adaptive", ledger=c.trust(f.db)[0], phase="inventory",
            flow=["inventory"], study="DITS-INV-0004", round=roles.ADAPTIVE, run="excluded-dashboard",
            budget=limits, consent=consent, parents={}, code=f.revision, expires=c.now()+600,
            reason="Excluded UI signature fixture. No valid intake or authority to execute."))
        password = secrets.token_urlsafe(30)
        console = server.Console(f.state, password, True, True)
        service = server.LocalHTTP(0, console)
        self.addCleanup(service.server_close)
        self.addCleanup(service.shutdown)
        threading.Thread(target=service.serve_forever, daemon=True).start()
        errors = []
        with sync_playwright() as driver:
            browser = driver.chromium.launch(channel=os.getenv("DITS_BROWSER", "msedge"),
                headless=True, args=["--disable-background-networking", "--disable-sync"])
            ctx = browser.new_context(viewport={"width": 1360, "height": 920}, service_workers="block")
            ctx.route("**/*", lambda route: route.continue_() if
                      route.request.url.startswith(service.origin + "/") else route.abort())
            page = ctx.new_page()
            page.set_default_timeout(45000)
            page.on("pageerror", lambda err: errors.append(type(err).__name__))
            page.on("console", lambda log: errors.append(log.type) if log.type == "error" else None)
            # Fixture decisions only. Provider transport and HTTPS are patched by TestRuntime.
            page.on("dialog", lambda dialog: dialog.accept() if dialog.type == "confirm" else dialog.dismiss())
            page.goto(service.origin + server.BASE)
            page.get_by_label("Console passphrase").fill(password)
            page.get_by_role("button", name="Unlock console").click()
            page.get_by_text("review.md", exact=True).wait_for()
            page.get_by_text("review.md", exact=True).click()
            expect(page.locator("article")).to_contain_text("Reviewer unassigned", timeout=30000)
            page.get_by_text("Offline phases", exact=True).wait_for()
            page.get_by_text("Phase order and verified units", exact=True).click()
            expect(page.get_by_text("0 of 11 verified", exact=True)).to_be_visible()
            expect(page.locator("details ol li")).to_have_count(11)
            page.get_by_text("Approvals", exact=True).click()
            expect(page.get_by_role("button", name="start", exact=True)).to_be_disabled()
            for action in ("review", "implementation"):
                page.get_by_role("button", name=action, exact=True).click()
                page.get_by_role("button", name="Prepare "+action+" decision").click()
                with page.expect_download() as download:
                    page.get_by_role("button", name="Download exact bytes").click()
                message = download.value.path().read_bytes()
                download.value.delete()
                self.assertEqual(message, c.challenge(f.db, excluded, action))
                page.get_by_label("Detached SSH signature").fill(f.signature(c.SIGNERS[action], message).decode())
                page.get_by_role("button", name="Verify and record "+action).click()
                page.get_by_text(action+" · epoch 0", exact=True).wait_for()
                expect(page.get_by_role("button", name="start", exact=True)).to_be_disabled()
            self.assertFalse(f.db.execute("SELECT 1 FROM jobs").fetchone())
            self.assertFalse(f.calls)
            for width, height in ((1360, 920), (390, 844)):
                page.set_viewport_size(dict(width=width, height=height))
                self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
                page.screenshot(path=str(c.ROOT / f"target/excluded-dashboard-{width}.png"))
            page.set_viewport_size(dict(width=1360, height=920))
            page.get_by_text("Protocol", exact=True).click()
            page.locator("aside button").filter(has_text=roles.ARCHIVE[2]).click()
            page.get_by_text("rejected", exact=True).first.wait_for()
            page.get_by_text("Approvals", exact=True).click()
            page.get_by_text("Signed decisions", exact=True).wait_for()
            for action in ("review", "budget", "execute"):
                page.get_by_role("button", name=action, exact=True).click()
                page.get_by_role("button", name="Prepare "+action+" decision").click()
                with page.expect_download() as downloaded:
                    page.get_by_role("button", name="Download exact bytes").click()
                challenge = downloaded.value.path().read_bytes()
                downloaded.value.delete()
                self.assertEqual(challenge, c.challenge(f.db, s, action))
                signature = f.signature(c.SIGNERS[action], challenge)
                page.get_by_label("Detached SSH signature").fill(signature.decode("ascii"))
                page.get_by_role("button", name="Verify and record "+action).click()
                page.get_by_text(action+" · epoch 0", exact=True).wait_for()
                self.assertFalse(f.calls)
            page.get_by_role("button", name="start", exact=True).click()
            page.get_by_text("Execution & evidence", exact=True).click()
            page.get_by_text("complete", exact=True).wait_for()
            page.get_by_text("Evidence chain", exact=True).wait_for()
            expect(page.locator("section ol li")).to_have_count(len(roles.FLOW))
            expect(page.get_by_role("progressbar")).to_have_attribute("aria-valuenow", str(len(roles.FLOW)))
            for width, height in ((1360, 920), (390, 844)):
                page.set_viewport_size(dict(width=width, height=height))
                page.evaluate("window.scrollTo(0, 0)")
                self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
                page.screenshot(path=str(c.ROOT / f"target/operator-{width}.png"))
            page.get_by_text("Usage", exact=True).click()
            page.get_by_text("Unmatched", exact=True).first.wait_for()
            self.assertEqual(len(f.calls), 14)
            self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
            page.get_by_role("button", name="Lock console").click()
            page.get_by_text("Unlock console", exact=True).wait_for()
            self.assertEqual(page.evaluate("localStorage.length+sessionStorage.length"), 0)
            self.assertFalse(ctx.cookies())
            self.assertFalse(errors, errors)
            page.close()
            ctx.close()
            browser.close()


class TestCompletedFixture(unittest.TestCase):
    @unittest.skipUnless(os.getenv("DITS_EXCLUDED_FIXTURE_ID"), "requires a completed excluded walkthrough")
    def test_receipts_and_resources(self):
        from playwright.sync_api import sync_playwright, expect
        from .fixtures import matrix
        from publication import records as r
        root = matrix.checked_root(os.environ[matrix.VARIABLE])
        receipt = r.parse((root/"result.json").read_bytes())
        self.assertEqual(receipt["scope"], matrix.DOMAIN)
        self.assertIs(receipt["study_data"], False)
        secret = secrets.token_urlsafe(32)
        service = server.LocalHTTP(0, server.Console(root/"operator", secret))
        self.addCleanup(service.server_close)
        self.addCleanup(service.shutdown)
        threading.Thread(target=service.serve_forever, daemon=True).start()
        with sync_playwright() as driver:
            browser = driver.chromium.launch(channel=os.getenv("DITS_BROWSER", "msedge"),
                headless=True, args=["--disable-background-networking", "--disable-sync"])
            ctx = browser.new_context(viewport=dict(width=1360, height=920), service_workers="block")
            ctx.route("**/*", lambda route: route.continue_() if
                      route.request.url.startswith(service.origin + "/") else route.abort())
            page = ctx.new_page()
            page.set_default_timeout(30000)
            page.goto(service.origin + server.BASE)
            page.get_by_label("Console passphrase").fill(secret)
            page.get_by_role("button", name="Unlock console").click()
            page.get_by_text("11 of 11 verified", exact=True).wait_for()
            expect(page.get_by_text("Read only", exact=True)).to_be_visible()
            expect(page.get_by_text("Excluded software fixture", exact=False)).to_be_visible()
            page.get_by_text("Phase order and verified units", exact=True).click()
            page.get_by_role("button", name="1. inventory", exact=True).click()
            first = receipt["attempts"][0]
            page.locator("summary").filter(has_text=first["attempt"]).click()
            expect(page.get_by_text("Outcome SHA-256 "+first["manifest"], exact=True)).to_be_visible()
            expect(page.locator("summary").filter(has_text="retry eligible")).to_have_count(0)
            page.get_by_role("button", name="8. timing", exact=True).click()
            timing, = [row for row in receipt["attempts"] if row["attempt"] == "excluded-timing-A1"]
            page.locator("summary").filter(has_text=timing["attempt"]).click()
            expect(page.get_by_text("Outcome SHA-256 "+timing["manifest"], exact=True)).to_be_visible()
            expect(page.get_by_text("Worker CPU", exact=False)).to_be_visible()
            page.get_by_text("Local resource charges across attempts", exact=True).click()
            for width, height in ((1360, 920), (390, 844)):
                page.set_viewport_size(dict(width=width, height=height))
                page.get_by_text("Offline phases", exact=True).evaluate("e => e.scrollIntoView()")
                self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
                page.screenshot(path=str(c.ROOT / f"target/excluded-receipts-{width}.png"))
            page.get_by_text("Execution & evidence", exact=True).click()
            page.get_by_text("Evidence chain", exact=True).wait_for()
            page.get_by_role("button", name="Lock console").click()
            page.get_by_text("Unlock console", exact=True).wait_for()
            self.assertEqual(page.evaluate("localStorage.length+sessionStorage.length"), 0)
            self.assertFalse(ctx.cookies())
            ctx.close()
            browser.close()


if __name__ == "__main__":
    unittest.main()
