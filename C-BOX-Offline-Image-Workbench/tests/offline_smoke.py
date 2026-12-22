"""Build-runner acceptance checks. The model is bundled and network access is disabled."""
import os, sys, time, json, hashlib, urllib.request, subprocess, tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
model = root / 'models' / 'birefnet-general.onnx'
assert model.is_file() and model.stat().st_size > 100_000_000, 'model missing or implausibly small'
digest = hashlib.md5()
with model.open('rb') as f:
    for chunk in iter(lambda: f.read(8 * 1024 * 1024), b''):
        digest.update(chunk)
md5 = digest.hexdigest()
assert md5 == '7a35a0141cbbc80de11d9c9a28f52697', md5

# Import and create the exact rembg session using only the bundled model directory.
os.environ['U2NET_HOME'] = str(model.parent)
os.environ['MODEL_CHECKSUM_DISABLED'] = '0'
os.environ['HF_HUB_OFFLINE'] = '1'
os.environ['TRANSFORMERS_OFFLINE'] = '1'
# Missing-model guard must fail before importing or initializing rembg (and before any network access).
sys.path.insert(0, str(root))
import server
original_model_path = server.MODEL_PATH
server.MODEL_PATH = model.parent / 'definitely-missing-model.onnx'
try:
    server.verify_model()
    raise AssertionError('missing model was not rejected')
except RuntimeError as exc:
    assert '离线模型文件缺失' in str(exc)
finally:
    server.MODEL_PATH = original_model_path

from PIL import Image, ImageDraw
from io import BytesIO
server.load_model()
assert server.session is not None, server.model_error
im = Image.new("RGB", (512, 512), "white")
ImageDraw.Draw(im).polygon([(160,90),(220,65),(292,65),(352,90),(420,160),(365,210),(340,180),(340,440),(172,440),(172,180),(147,210),(92,160)], fill=(30,90,180))
buf = BytesIO(); im.save(buf, format="PNG")
result = server.predict_image(buf.getvalue(), server.session)
assert result.size == im.size
low, high = result.getchannel("A").getextrema()
assert low < 32 and high > 223, (low, high)
print("PASS: verified local model and actual inference", low, high)
