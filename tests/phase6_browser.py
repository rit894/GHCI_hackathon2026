"""Production-release browser regression suite for Diagram Walkthrough (DW-08).

Runs against the built production bundle served at `/GHCI_hackathon2026/`
(defaulting to a local static server over `dist/`, or `APP_URL` for live checks).

Covers:
- Public landing page (`#/`) and guest entry (`#btn-lp-hero-guest`).
- Redesigned Reading Settings `<dialog>` (`#btn-settings` / `#read-settings`).
- Real bundled MP3 playback, all four speeds (`0.75/1/1.25/1.5`), persistence,
  and rapid alternating clips leaving at most one audio element playing.
- Skip-to-main-content preserves current route & moves focus to `#main-app-content` (DW-02).
- Back/Forward resume position matches the last displayed stop (DW-06).
- Zero horizontal page overflow at 320px/360px/390px/412px/768px/1280px in EN+TA,
  High Contrast, 130% text on the mathematical graph table (DW-07 / A11Y-03).
- Bilingual numbered legend on science diagrams with no English-only SVG labels in TA mode (A11Y-01/02).
- Offline cold-cache readiness (`data-state="ready"`), offline reload, bundled Mukta Malar
  weights (400/600/700), zero external Google Fonts requests.
- Bounded digest-verified cache recovery for missing/corrupt icon, font, and MP3 entries (DW-03).
"""

from __future__ import annotations

import functools
import http.server
import os
import socketserver
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE_PATH = "/GHCI_hackathon2026"
DIST_DIR = Path(__file__).resolve().parents[1] / "dist"


class SubpathHandler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path: str) -> str:
        clean = path.split("?", 1)[0].split("#", 1)[0]
        if clean == BASE_PATH or clean == BASE_PATH + "/":
            return str(DIST_DIR / "index.html")
        if clean.startswith(BASE_PATH + "/"):
            rel = clean[len(BASE_PATH) + 1 :]
            return str(DIST_DIR / rel)
        return str(DIST_DIR / "404.html")

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        return


def start_local_server() -> tuple[socketserver.TCPServer, int]:
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), SubpathHandler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def find_chrome() -> str | None:
    env_bin = os.getenv("CHROME_BIN")
    if env_bin and Path(env_bin).is_file():
        return env_bin
    for candidate in (
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
    ):
        if Path(candidate).is_file():
            return candidate
    return None


def main() -> None:
    external_url = os.getenv("APP_URL", "").strip()
    httpd = None
    if external_url:
        app_url = external_url.rstrip("/") + "/"
    else:
        if not (DIST_DIR / "index.html").is_file():
            raise SystemExit("dist/index.html missing. Run `npm run build:release` first.")
        httpd, port = start_local_server()
        app_url = f"http://127.0.0.1:{port}{BASE_PATH}/"

    chrome_bin = find_chrome()
    page_errors: list[str] = []
    ext_fonts: list[str] = []

    try:
        with sync_playwright() as p:
            launch_kwargs = {"headless": True}
            if chrome_bin:
                launch_kwargs["executable_path"] = chrome_bin
            browser = p.chromium.launch(**launch_kwargs)
            context = browser.new_context(viewport={"width": 390, "height": 844})
            page = context.new_page()
            page.set_default_timeout(15000)
            page.on("pageerror", lambda err: page_errors.append(str(err)))
            page.on(
                "request",
                lambda req: ext_fonts.append(req.url)
                if ("fonts.googleapis.com" in req.url or "fonts.gstatic.com" in req.url)
                else None,
            )

            # 1. Landing page + Guest entry
            page.goto(app_url, wait_until="domcontentloaded")
            page.wait_for_selector("#btn-lp-hero-guest")
            page.click("#btn-lp-hero-guest")
            page.wait_for_selector("#btn-open-module-position_time_graph")
            assert page.locator("[id^=btn-open-module-]").count() == 3
            assert page.locator(".dw-access input[type=checkbox]").count() == 0, (
                "Optional haptics must remain stripped from default production build"
            )
            print("landing + guest entry ok")

            # 2. Wait for genuine cold-cache SW readiness (up to 180s for 130 MP3s)
            t0 = time.monotonic()
            page.wait_for_function(
                'document.querySelector(".offline-pill")?.getAttribute("data-state") === "ready"',
                timeout=180000,
            )
            print(f"cold-cache ready in {time.monotonic() - t0:.1f}s")

            # 3. Reading Settings dialog (theme + font scale) & language switch
            page.click("#btn-lang-en")
            page.click("#btn-settings")
            page.wait_for_selector("#read-settings[open]")
            page.click("#btn-contrast-high")
            page.click("#btn-font-130")
            page.click("#close-settings")
            assert page.evaluate("document.documentElement.getAttribute('data-contrast')") == "high-contrast"
            assert page.evaluate("document.documentElement.getAttribute('data-font-scale')") == "130"
            print("reading settings dialog ok")

            # 4. Audio speed persistence & real MP3 playback (incl. rapid switch check)
            for s in ("0.75", "1", "1.25", "1.5"):
                page.select_option(".dw-access select", s)
                page.reload(wait_until="domcontentloaded")
                page.wait_for_selector(".dw-access select")
                assert page.input_value(".dw-access select") == s
            page.select_option(".dw-access select", "1")
            page.click("#btn-open-module-reflex_arc")
            page.wait_for_selector("#btn-start-guided-route")
            audios = page.locator("audio")
            assert audios.count() >= 1
            first_src = audios.first.get_attribute("src") or ""
            assert first_src.endswith(".mp3"), f"Expected real MP3 clip, got {first_src}"
            page.get_by_role("button", name="Play", exact=False).first.click()
            page.wait_for_function(
                "[...document.querySelectorAll('audio')].some(a => !a.paused && a.currentTime > 0)",
                timeout=10000,
            )
            page.click("#btn-start-guided-route")
            page.wait_for_selector("#btn-guided-next")
            playing_count = page.evaluate(
                "[...document.querySelectorAll('audio')].filter(a => !a.paused).length"
            )
            assert playing_count <= 1, f"Expected <=1 playing audio, got {playing_count}"
            print("real MP3 + speed persistence ok")

            # 5. Bilingual numbered legend (no English-only SVG text in TA mode, A11Y-01/02)
            page.click("#btn-lang-ta")
            page.wait_for_selector(".diagram-legend")
            ta_legend_text = page.locator(".diagram-legend").inner_text()
            assert any("\u0b80" <= ch <= "\u0bff" for ch in ta_legend_text), (
                f"Expected Tamil legend text, got: {ta_legend_text!r}"
            )
            assert page.locator("svg[aria-hidden='true'] text").count() >= 8
            # Verify all SVG texts inside science stage are numeric badges only (zero text overlap)
            non_numeric = page.evaluate(
                """[...document.querySelectorAll('.canvas-stage-wrapper svg text')]
                    .map(el => el.textContent?.trim() || '')
                    .filter(t => !/^\\d+$/.test(t))"""
            )
            assert not non_numeric, f"Unexpected science SVG text labels: {non_numeric}"
            page.click("#btn-lang-en")
            print("bilingual science diagram legend ok")

            # 6. Skip-link preserves lesson route (DW-02) + math overflow across widths (DW-07)
            page.goto(app_url + "#/lessons/position_time_graph?stop=p3", wait_until="domcontentloaded")
            page.wait_for_selector("#btn-speak-math-coords")
            before_hash = page.evaluate("window.location.hash")
            page.locator(".skip-link").focus()
            page.keyboard.press("Enter")
            assert page.evaluate("window.location.hash") == before_hash, (
                f"Skip link exited route: {before_hash} -> {page.evaluate('window.location.hash')}"
            )
            assert page.evaluate("document.activeElement?.id") == "main-app-content"
            print("skip link route preservation ok")

            for lang_btn in ("#btn-lang-en", "#btn-lang-ta"):
                page.click(lang_btn)
                for width in (320, 360, 390, 412, 768, 1280):
                    page.set_viewport_size({"width": width, "height": 844})
                    overflow = page.evaluate(
                        "document.documentElement.scrollWidth - window.innerWidth"
                    )
                    assert overflow <= 0, f"Horizontal overflow {overflow}px at {width}px ({lang_btn})"
            page.set_viewport_size({"width": 390, "height": 844})
            page.click("#btn-lang-en")
            print("math graph responsive overflow checks (320-1280 EN/TA, HC, 130%) ok")

            # 7. Back/Forward resume position (DW-06)
            page.goto(app_url + "#/lessons", wait_until="domcontentloaded")
            page.click("#btn-open-module-position_time_graph")
            page.wait_for_selector("#btn-overview-point-p3")
            page.click("#btn-overview-point-p3")
            page.wait_for_selector("#btn-next-math-point")
            page.click("#btn-next-math-point")  # advances to p4
            page.wait_for_function("window.location.hash.includes('stop=p4')")
            page.go_back()  # back to p3
            page.wait_for_function("window.location.hash.includes('stop=p3')")
            page.click("#btn-nav-dashboard")
            page.wait_for_selector("#btn-resume-learning")
            page.click("#btn-resume-learning")
            page.wait_for_function("window.location.hash.includes('stop=p3')")
            print("Back/Forward resume position ok")

            # 8. Offline reload + bundled Tamil fonts + zero external fonts
            context.set_offline(True)
            page.reload(wait_until="domcontentloaded")
            page.wait_for_selector(".offline-pill[data-state='ready']")
            assert "Mukta Malar" in page.locator("#btn-lang-ta").evaluate(
                "(el) => getComputedStyle(el).fontFamily"
            )
            for weight in (400, 600, 700):
                loaded = page.evaluate(
                    """async weight => {
                        const faces = await document.fonts.load(weight + ' 24px "Mukta Malar"', 'தமிழ் வரைபடம்');
                        return faces.some(face => face.status === 'loaded' && Number(face.weight) === weight);
                    }""",
                    weight,
                )
                assert loaded, f"Missing offline Tamil font weight {weight}"
            print("offline reload + Mukta Malar 400/600/700 ok")

            # 9. Bounded digest-verified cache recovery (DW-03): delete icon, font, & MP3
            deleted = page.evaluate(
                """async () => {
                    const keys = await caches.keys();
                    const cache = await caches.open(keys[0]);
                    const entries = await cache.keys();
                    const fontReq = entries.find(r => r.url.endsWith('.woff2'));
                    const mp3Req = entries.find(r => r.url.includes('/clips/') && r.url.endsWith('.mp3'));
                    const targets = ['/icon.svg', fontReq && new URL(fontReq.url).pathname, mp3Req && new URL(mp3Req.url).pathname].filter(Boolean);
                    for (const t of targets) await cache.delete(t);
                    return targets;
                }"""
            )
            assert len(deleted) == 3, f"Expected 3 cache deletion targets, got {deleted}"
            # Still offline: verification MUST honestly report failed.
            page.reload(wait_until="domcontentloaded")
            page.wait_for_selector(".offline-pill[data-state='failed']", timeout=20000)
            # Reconnect online: bounded repair MUST recover all 3 missing assets & return to ready!
            context.set_offline(False)
            page.wait_for_selector(".offline-pill[data-state='ready']", timeout=60000)
            # Go offline again, reload, and verify all deleted entries are restored!
            context.set_offline(True)
            page.reload(wait_until="domcontentloaded")
            page.wait_for_selector(".offline-pill[data-state='ready']", timeout=20000)
            restored_ok = page.evaluate(
                """async (targets) => {
                    const cache = await caches.open((await caches.keys())[0]);
                    for (const t of targets) {
                        if (!(await cache.match(t))) return t;
                    }
                    return 'ok';
                }""",
                deleted,
            )
            assert restored_ok == "ok", f"Asset not restored in cache: {restored_ok}"
            print(f"DW-03 bounded cache repair verified for {len(deleted)} assets (icon/font/mp3)")

            assert not ext_fonts, f"Unexpected external font requests: {ext_fonts}"
            assert not page_errors, f"Unexpected page errors: {page_errors}"
            print("zero external font requests & zero page errors ok")
            browser.close()
    finally:
        if httpd is not None:
            httpd.shutdown()


if __name__ == "__main__":
    main()
