"""Browser check for the site. Exit 0 = pass. See SKILL.md."""
import argparse, functools, http.server, pathlib, shutil, sys, tempfile, threading, urllib.request
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[3]
LIVE = "https://bench.wall.cloud"
PAGES = {"/": "#title", "/explore/": "main", "/experiments/": "main", "/methodology/": "main"}
VIEWS = {"phone": (390, 844), "desktop": (1280, 900)}


def handler(data_dir):
    cache, lock = {}, threading.Lock()

    class Site(http.server.SimpleHTTPRequestHandler):
        def do_GET(self):
            path = self.path.split("?")[0]
            local = ROOT / "site" / path.lstrip("/")
            if not path.startswith("/data/") or local.is_file():
                return super().do_GET()
            try:
                if data_dir:
                    root = data_dir.resolve()
                    target = (root / path[6:]).resolve()
                    if root not in target.parents:
                        raise FileNotFoundError(path)
                    body = target.read_bytes()
                else:
                    with lock:
                        if path not in cache:
                            req = urllib.request.Request(LIVE + path, headers={"User-Agent": "bench-verify"})
                            cache[path] = urllib.request.urlopen(req, timeout=60).read()
                    body = cache[path]
            except Exception as e:
                print("data error:", path, e)
                return self.send_error(404)
            self.send_response(200)
            self.send_header("Content-Type", "application/json" if path.endswith(".json") else "application/octet-stream")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *a):
            pass

    return functools.partial(Site, directory=str(ROOT / "site"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", type=pathlib.Path, help="a built data folder (default: the live site's data)")
    args = ap.parse_args()
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler(args.data))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    out = pathlib.Path(tempfile.mkdtemp(prefix="bench-verify-"))
    fails = []
    chrome = shutil.which("google-chrome") or shutil.which("chromium")
    with sync_playwright() as p:
        browser = p.chromium.launch(**({"executable_path": chrome} if chrome else {}))
        for view, (w, h) in VIEWS.items():
            for theme in ("light", "dark"):
                for path, ready in PAGES.items():
                    name = f"{view} {theme} {path}"
                    ctx = browser.new_context(viewport={"width": w, "height": h}, color_scheme=theme)
                    page = ctx.new_page()
                    page.on("pageerror", lambda e, n=name: fails.append(f"{n}: script error: {e}"))
                    page.on("response", lambda r, n=name: fails.append(f"{n}: {r.status} {r.url[len(base):]}")
                            if r.status >= 400 and r.url.startswith(base) else None)
                    page.route(lambda u: not u.startswith((base, "data:", "blob:")), lambda r: r.abort())
                    page.goto(base + path, wait_until="domcontentloaded")
                    page.wait_for_selector(ready)
                    if path == "/":
                        try:
                            page.wait_for_function("!document.getElementById('title').textContent.includes('Loading')"
                                                   " && document.getElementById('board').innerText.length > 100", timeout=60000)
                            before = page.inner_text("#title") + page.inner_text("#board")
                            page.click('#classes button[data-tier="ensemble"]')
                            page.wait_for_timeout(1000)
                            if page.inner_text("#title") + page.inner_text("#board") == before:
                                fails.append(f"{name}: Ensemble tab changed nothing")
                            page.click('#classes button[data-tier="raw"]')
                        except Exception as e:
                            fails.append(f"{name}: ranking did not load ({type(e).__name__})")
                    page.wait_for_timeout(2500)
                    over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
                    if over > 2:
                        fails.append(f"{name}: scrolls sideways by {over}px")
                    text = page.inner_text("body")
                    for bad in ("undefined", "NaN", "[object Object]"):
                        if bad in text and path != "/methodology/":
                            fails.append(f"{name}: shows '{bad}'")
                    slug = path.strip("/") or "overview"
                    page.screenshot(path=str(out / f"{view}-{theme}-{slug}.png"), full_page=True)
                    ctx.close()
        browser.close()
    server.shutdown()
    print("Screenshots:", out)
    for f in dict.fromkeys(fails):
        print("FAIL", f)
    print("FAIL" if fails else "PASS", f"({len(VIEWS) * 2 * len(PAGES)} page loads)")
    return bool(fails)


if __name__ == "__main__":
    sys.exit(main())
