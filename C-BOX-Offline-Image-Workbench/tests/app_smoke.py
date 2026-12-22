"""Launch the packaged .app executable and test the real local HTTP + inference path."""
import os, sys, time, subprocess, urllib.request, urllib.error
from pathlib import Path
from io import BytesIO
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
exe = root / 'dist' / 'C-BOX 白底快速出图工作台.app' / 'Contents' / 'MacOS' / 'CBOXV42'
assert exe.is_file(), f'packaged executable missing: {exe}'
env = os.environ.copy()
env['CBOX_TEST_NO_BROWSER'] = '1'
proc = subprocess.Popen([str(exe)], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    health = None
    for _ in range(300):
        try:
            with urllib.request.urlopen('http://127.0.0.1:8765/health', timeout=2) as r:
                health = __import__('json').loads(r.read().decode())
            break
        except Exception:
            time.sleep(1)
    assert health is not None, 'packaged app did not start local server within 180 seconds'
    assert health.get('model_ready') is True, f'model not ready in packaged app: {health}'
    assert health.get('offline') is True, f'offline flag missing: {health}'

    im = Image.new('RGB', (512, 512), 'white')
    d = ImageDraw.Draw(im); d.polygon([(160,90),(220,65),(292,65),(352,90),(420,160),(365,210),(340,180),(340,440),(172,440),(172,180),(147,210),(92,160)], fill=(30,90,180))
    buf = BytesIO(); im.save(buf, format='PNG'); raw = buf.getvalue()
    boundary = '----CBOXV42OfflineAcceptanceBoundary'
    body = (f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="intel-smoke.png"\r\n'
            'Content-Type: image/png\r\n\r\n').encode() + raw + f'\r\n--{boundary}--\r\n'.encode()
    req = urllib.request.Request('http://127.0.0.1:8765/remove', data=body, method='POST',
                                 headers={'Content-Type': f'multipart/form-data; boundary={boundary}'})
    with urllib.request.urlopen(req, timeout=600) as r:
        result = Image.open(BytesIO(r.read())).convert('RGBA')
    assert result.size == (512, 512), result.size
    assert result.getchannel('A').getextrema()[0] < 32 and result.getchannel('A').getextrema()[1] > 223, 'mask has no transparency'
    print('PASS: packaged Intel app booted, bundled model loaded, local inference returned RGBA PNG.')
finally:
    proc.terminate()
    try: proc.wait(timeout=15)
    except subprocess.TimeoutExpired: proc.kill()
