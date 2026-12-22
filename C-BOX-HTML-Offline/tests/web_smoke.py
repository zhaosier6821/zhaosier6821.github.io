"""Execute real local file:// browser inference, pairing, preview, export and monitoring logic."""
import json, os, sys, tempfile, time, zipfile
sys.stdout.reconfigure(encoding="utf-8",errors="replace")
sys.stderr.reconfigure(encoding="utf-8",errors="replace")
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
entry=(root/"dist"/"C-BOX_V4.4_HTML_Offline"/"index.html").resolve()
assert entry.is_file(),entry
with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
    fixture=Path(td)
    for side in ("正面","背面"):
        im=Image.new("RGB",(600,800),(222,228,229))
        d=ImageDraw.Draw(im)
        d.polygon([(190,110),(250,85),(350,85),(410,110),(510,235),(435,285),(410,240),(410,670),(190,670),(190,240),(165,285),(90,235)],fill=(32,77,152))
        d.line([(252,90),(285,120),(315,120),(348,90)],fill=(20,40,70),width=8)
        if side=="正面":d.rectangle((320,220,365,270),fill=(52,98,171))
        im.save(fixture/f"CBTEST01_{side}.png")
    channel=os.getenv("CBOX_BROWSER_CHANNEL")
    browser=pw.chromium.launch(headless=True,**({"executable_path":os.environ["CBOX_CHROMIUM"]} if os.getenv("CBOX_CHROMIUM") else {"channel":channel} if channel else {}))
    ctx=browser.new_context(accept_downloads=True)
    network=[]
    def reject(r):
        if r.request.url.startswith(("http://","https://")):
            network.append(r.request.url);r.abort()
        else:r.continue_()
    ctx.route("**/*",reject)
    ctx.set_offline(True)
    page=ctx.new_page()
    page.on("console",lambda m:print("BROWSER",m.type,m.text[:300],flush=True) if m.type in ("error","warning") else None)
    page.on("pageerror",lambda e:print("PAGEERROR",e,flush=True))
    start=time.monotonic()
    page.goto(entry.as_uri(),wait_until="load")
    page.wait_for_function("document.querySelector('#status').textContent.includes('离线 AI 已就绪') || document.querySelector('#status').textContent.includes('加载失败')",timeout=300000)
    assert "离线 AI 已就绪" in page.locator("#status").inner_text(),page.locator("#status").inner_text()
    print("MODEL READY",time.monotonic()-start,flush=True)
    assert page.evaluate("window.isSecureContext && typeof showDirectoryPicker==='function'"),"directory API unavailable"
    page.locator("#preset").select_option("hang")
    page.locator("#files").set_input_files([str(x) for x in fixture.glob("*.png")])
    page.wait_for_function("document.querySelector('#status').textContent.includes('已完成 1 件') || document.querySelector('#status').textContent.includes('已完成 0 件')",timeout=900000)
    assert page.locator("#tabs button").count()==5,page.locator("#log").inner_text()
    print("PAIR READY",time.monotonic()-start,page.locator("#timing").inner_text(),flush=True)
    with page.expect_download(timeout=120000) as download:
        page.locator("#pack").click()
    zpath=fixture/"result.zip";download.value.save_as(zpath)
    with zipfile.ZipFile(zpath) as z:
        assert z.testzip() is None
        jpg=[n for n in z.namelist() if n.lower().endswith(".jpg")]
        assert len(jpg)==5,z.namelist()
        for name in jpg:
            with z.open(name) as f:
                im=Image.open(f);assert im.size==(1200,1600),(name,im.size);im.load()
                # JPEG output must have true white background and colored foreground.
                if name.endswith(("front.jpg","back.jpg")):
                    assert all(v>=245 for v in im.getpixel((0,0))),name
                    assert min(im.getpixel((600,800)))<180,name
        assert any(n.endswith("批次记录.json") for n in z.namelist())
    assert not network,network
    browser.close()
    print("PASS: file://, network disabled, real ONNX, pair, 5 JPEGs 1200x1600, ZIP/JSON, directory API")
