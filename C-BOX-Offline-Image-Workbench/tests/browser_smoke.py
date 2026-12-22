"""Use the real packaged service and actual UI export, with synthetic garment images."""
import json, os, subprocess, tempfile, time, urllib.request, zipfile
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
root = Path(__file__).resolve().parents[1]
exe = Path(os.environ.get("CBOX_APP_EXECUTABLE", str(root / "dist/C-BOX 白底快速出图工作台.app/Contents/MacOS/CBOXV42")))
env = dict(os.environ, CBOX_TEST_NO_BROWSER="1")
proc = subprocess.Popen([str(exe)], env=env)
try:
    for _ in range(300):
        try:
            h=json.load(urllib.request.urlopen("http://127.0.0.1:8765/health",timeout=2))
            break
        except Exception:
            if proc.poll() is not None: raise RuntimeError("Packaged app stopped")
            time.sleep(1)
    else: raise RuntimeError("Health timeout")
    assert h["model_ready"], h
    with tempfile.TemporaryDirectory() as td, sync_playwright() as p:
        folder=Path(td)
        for side in ("正面","背面"):
            im=Image.new("RGB",(600,800),"white")
            d=ImageDraw.Draw(im)
            d.polygon([(190,110),(250,85),(350,85),(410,110),(510,235),(435,285),(410,240),(410,670),(190,670),(190,240),(165,285),(90,235)], fill=(32,77,152))
            d.line([(252,90),(285,120),(315,120),(348,90)],fill=(20,40,70),width=8)
            if side=="正面": d.rectangle((320,220,365,270),fill=(52,98,171))
            im.save(folder/f"CBTEST01_{side}.png")
        browser=p.chromium.launch(headless=True)
        ctx=browser.new_context(accept_downloads=True)
        ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith("http://127.0.0.1:8765/") else r.abort())
        page=ctx.new_page()
        page.goto("http://127.0.0.1:8765/")
        page.locator("#preset").select_option("hang")
        page.locator("#files").set_input_files([str(x) for x in folder.glob("*.png")])
        page.wait_for_function("document.querySelector('#status').textContent.includes('已完成 1 件')",timeout=900000)
        assert page.locator("#tabs button").count()==5
        with page.expect_download(timeout=120000) as download:
            page.locator("#pack").click()
        zpath=folder/"result.zip"; download.value.save_as(zpath)
        with zipfile.ZipFile(zpath) as z:
            assert z.testzip() is None
            jpg=[n for n in z.namelist() if n.lower().endswith((".jpg",".jpeg"))]
            assert len(jpg)==5, z.namelist()
            for name in jpg:
                with z.open(name) as f:
                    im=Image.open(f); assert im.size==(1200,1600),(name,im.size); im.load()
            assert any(n.endswith("批次记录.json") for n in z.namelist())
        browser.close()
        print("PASS: original UI imports front/back, runs bundled model, exports 5 JPGs and batch JSON in valid ZIP.")
finally:
    proc.terminate()
    try: proc.wait(timeout=15)
    except subprocess.TimeoutExpired: proc.kill()
