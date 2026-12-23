"""Exercise the generated site across desktop and mobile viewport sizes."""

import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


BROWSERS = ("chromium", "firefox", "webkit")
VIEWPORTS = (
    (320, 568, 100),
    (320, 568, 200),
    (568, 250, 100),
    (667, 375, 100),
    (768, 1024, 100),
    (1080, 1920, 100),
    (1366, 768, 100),
    (1920, 1080, 100),
    (3440, 1440, 100),
    (3840, 2160, 100),
    (5120, 1440, 100),
)


class PreviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, base_path, **kwargs):
        self.base_path = base_path
        super().__init__(*args, **kwargs)

    def translate_path(self, path):
        path = urlsplit(path).path
        if self.base_path and path.startswith(self.base_path + "/"):
            path = path.removeprefix(self.base_path)
        return super().translate_path(path)

    def log_message(self, *_):
        pass

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except ConnectionError:
            # Navigating between pages can cancel an in-flight asset request.
            pass


def responsive_check(browser, origin, paths, home):
    page = browser.new_page(reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(origin + "/") else route.abort())
    try:
        for width, height, text_size in VIEWPORTS:
            page.set_viewport_size({"width": width, "height": height})
            for path in paths:
                context = f"{browser.browser_type.name} {width}×{height} at {text_size}% text {path}"
                response = page.goto(origin + path, wait_until="domcontentloaded")
                if not response or not (response.ok or response.status == 304):
                    raise RuntimeError(f"{context}: could not load the generated page")

                if text_size != 100:
                    page.add_style_tag(content=f":root {{ font-size: {text_size}%; }}")
                page.evaluate("document.fonts.ready")
                dimensions = page.evaluate("""() => {
                    const root = document.documentElement;
                    const footer = document.querySelector('#site-footer').getBoundingClientRect();
                    return { client: root.clientWidth, scroll: root.scrollWidth,
                        footerLeft: footer.left, footerRight: footer.right };
                }""")
                if dimensions["scroll"] > dimensions["client"]:
                    raise RuntimeError(f"{context}: horizontal overflow {dimensions}")
                if abs(dimensions["footerLeft"]) > 1 or abs(dimensions["footerRight"] - dimensions["client"]) > 1:
                    raise RuntimeError(f"{context}: footer does not span the visible width {dimensions}")
                if errors:
                    raise RuntimeError(f"{context}: browser errors {errors}")

                if path == home:
                    content = page.locator(".ds-hero-content").bounding_box()
                    hint = page.locator(".ds-hero-scroll-hint").bounding_box()
                    if not content or not hint or hint["y"] - content["y"] - content["height"] < 12:
                        raise RuntimeError(f"{context}: the hero controls overlap")
                    if height <= 375 and content["y"] + content["height"] > height:
                        raise RuntimeError(f"{context}: the hero actions are below the visible screen")

                if height <= 375 and path == home:
                    page.get_by_role("button", name="Search", exact=True).click()
                    page.get_by_role("searchbox").wait_for()
                    dialog = page.locator(".site-search").bounding_box()
                    if not dialog or dialog["y"] < 0 or dialog["y"] + dialog["height"] > height + 1:
                        raise RuntimeError(f"{context}: search extends beyond the visible screen")
                    page.keyboard.press("Escape")

            print(f"{browser.browser_type.name} {width}x{height} at {text_size}% text: checked {len(paths)} routes", flush=True)

        if home + "about/" in paths:
            preview_check(page, origin + home + "about/")
    finally:
        page.close()


def preview_check(page, url):
    page.emulate_media(reduced_motion="no-preference")
    for width, height in ((390, 844), (667, 375), (768, 1024), (3440, 1440)):
        page.set_viewport_size({"width": width, "height": height})
        page.goto(url, wait_until="domcontentloaded")
        media = page.locator(".pf-media:has(video[data-src])").first
        if not media.count():
            return
        media.evaluate("""element => {
            const rect = element.getBoundingClientRect();
            const top = document.querySelector('.site-header').getBoundingClientRect().bottom;
            const center = (top + document.documentElement.clientHeight) / 2;
            scrollTo({top: scrollY + rect.top + rect.height / 2 - center, behavior: 'instant'});
        }""")
        before = media.bounding_box()
        expect(media.locator("video")).to_have_attribute("src", media.locator("video").get_attribute("data-src"))
        expect(page.locator(".pf-media.pf-playing")).to_have_count(1)
        after = media.bounding_box()
        if not before or not after or abs(before["width"] - after["width"]) > .5 or abs(before["height"] - after["height"]) > .5:
            raise RuntimeError(f"{width}×{height}: the preview changed the card size")
        page.evaluate("scrollTo({top: 0, behavior: 'instant'})")
        expect(page.locator(".pf-media.pf-playing")).to_have_count(0)
    print("About previews activate in view, preserve card size, and pause offscreen.", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path, help="Hugo output directory")
    parser.add_argument("--base-url", default="", help="Use the build's base URL when it includes a path prefix")
    parser.add_argument("--browser", action="append", choices=BROWSERS, help="Run only the selected browser engines")
    parser.add_argument("--chromium-channel", help="Optionally use an installed Chromium channel such as chrome")
    args = parser.parse_args()
    base_path = urlsplit(args.base_url).path.rstrip("/")
    home = base_path + "/"
    indexed = json.loads((args.destination / "index.json").read_text(encoding="utf-8"))
    routes = list(dict.fromkeys([home, home + "posts/", home + "posts/series/", *(page["url"] for page in indexed)]))
    handler = partial(PreviewHandler, directory=args.destination.resolve(), base_path=base_path)

    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        origin = f"http://127.0.0.1:{server.server_port}"
        try:
            with sync_playwright() as playwright:
                for name in args.browser or BROWSERS:
                    options = {"channel": args.chromium_channel} if name == "chromium" and args.chromium_channel else {}
                    browser = getattr(playwright, name).launch(**options)
                    try:
                        responsive_check(browser, origin, routes, home)
                    finally:
                        browser.close()
        finally:
            server.shutdown()
            thread.join()


if __name__ == "__main__":
    main()
