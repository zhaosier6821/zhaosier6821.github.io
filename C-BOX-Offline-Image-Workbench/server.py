from pathlib import Path
from io import BytesIO
from threading import Lock, Timer
import os, sys, hashlib, logging, socket, webbrowser, subprocess

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.responses import FileResponse, Response
from PIL import Image, ImageOps
import numpy as np
import onnxruntime as ort


def resource_root() -> Path:
    if getattr(sys, "frozen", False):
        return Path(getattr(sys, "_MEIPASS", Path(sys.executable).resolve().parent))
    return Path(__file__).resolve().parent

ROOT = resource_root()
MODEL_DIR = ROOT / "models"
MODEL_PATH = MODEL_DIR / "birefnet-general.onnx"
MODEL_MD5 = "7a35a0141cbbc80de11d9c9a28f52697"
os.environ["U2NET_HOME"] = str(MODEL_DIR)
os.environ["MODEL_CHECKSUM_DISABLED"] = "0"
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
os.environ["NO_PROXY"] = "*"
os.environ["no_proxy"] = "*"

LOG_DIR = Path.home() / "Library" / "Logs" / "CBOX"
LOG_DIR.mkdir(parents=True, exist_ok=True)
logging.basicConfig(filename=LOG_DIR / "cbox-v42.log", level=logging.INFO,
                    format="%(asctime)s %(levelname)s %(message)s")
app = FastAPI(title="C-BOX Offline Garment Image Processor", docs_url=None, redoc_url=None)
model_lock = Lock()
session = None
model_error = None


def verify_model():
    if not MODEL_PATH.is_file():
        raise RuntimeError("离线模型文件缺失：models/birefnet-general.onnx。请重新安装完整软件包。")
    md5 = hashlib.md5()
    with MODEL_PATH.open("rb") as f:
        for chunk in iter(lambda: f.read(8 * 1024 * 1024), b""):
            md5.update(chunk)
    if md5.hexdigest().lower() != MODEL_MD5:
        raise RuntimeError("BiRefNet 模型校验失败，文件可能损坏。请重新安装完整软件包。")


@app.on_event("startup")
def load_model():
    global session, model_error
    try:
        verify_model()
        ort.disable_telemetry_events()
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = min(4, os.cpu_count() or 1)
        opts.inter_op_num_threads = 1
        session = ort.InferenceSession(str(MODEL_PATH), sess_options=opts, providers=["CPUExecutionProvider"])
        model_error = None
        logging.info("BiRefNet model loaded; offline mode enabled")
    except Exception as exc:
        model_error = f"{type(exc).__name__}: {exc}"
        logging.exception("Model startup failed")
    Timer(1.0, open_ui).start()


def open_ui():
    if os.environ.get("CBOX_TEST_NO_BROWSER") == "1":
        return
    url = "http://127.0.0.1:8765"
    # The existing UI uses showDirectoryPicker; Chrome/Edge provide this API on localhost.
    for browser in [
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    ]:
        if Path(browser).exists():
            try:
                subprocess.Popen([browser, "--app=" + url], stdout=subprocess.DEVNULL,
                                 stderr=subprocess.DEVNULL)
                return
            except Exception:
                pass
    webbrowser.open(url)


@app.get("/")
def home():
    return FileResponse(ROOT / "index.html")


@app.get("/health")
def health():
    return {"model_ready": session is not None, "model": "birefnet-general",
            "offline": True, "error": model_error}


def predict_image(raw, engine):
    # Local BiRefNet General: ImageNet normalization and sigmoid segmentation.
    with Image.open(BytesIO(raw)) as original:
        image = original.convert("RGB")
    resized = np.asarray(image.resize((1024, 1024), Image.Resampling.LANCZOS),
                         dtype=np.float32)
    resized /= max(float(resized.max()), 1.0)
    resized -= np.array([0.485, 0.456, 0.406], dtype=np.float32)
    resized /= np.array([0.229, 0.224, 0.225], dtype=np.float32)
    tensor = np.ascontiguousarray(resized.transpose(2, 0, 1)[None])
    logits = engine.run(None, {engine.get_inputs()[0].name: tensor})[0]
    prob = 1.0 / (1.0 + np.exp(-np.clip(logits[0, 0], -80, 80)))
    if not np.isfinite(prob).all():
        raise RuntimeError("模型输出无效")
    lo, hi = float(prob.min()), float(prob.max())
    if hi - lo > 1e-7:
        prob = (prob - lo) / (hi - lo)
    mask = Image.fromarray(np.uint8(np.clip(prob, 0, 1) * 255)).resize(
        image.size, Image.Resampling.LANCZOS)
    image.putalpha(mask)
    return image


@app.post("/remove")
async def remove_background(file: UploadFile = File(...)):
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="上传文件为空")
    if len(raw) > 80 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="单张照片超过 80MB")
    try:
        with model_lock:
            if session is None:
                raise RuntimeError(model_error or "BiRefNet 模型尚未加载")
            im = predict_image(raw, session)
        out = BytesIO()
        im.save(out, format="PNG", optimize=False)
        return Response(content=out.getvalue(), media_type="image/png",
                        headers={"Cache-Control": "no-store"})
    except Exception as exc:
        logging.exception("Background removal failed")
        raise HTTPException(status_code=500,
                            detail=f"BiRefNet 分割失败：{type(exc).__name__}: {exc}")


def main():
    import uvicorn
    with socket.socket() as s:
        try:
            s.bind(("127.0.0.1", 8765))
        except OSError:
            raise SystemExit("端口 8765 已被占用。请先退出旧版 C-BOX，再启动 V4.2。")
    uvicorn.run(app, host="127.0.0.1", port=8765, log_level="warning")


if __name__ == "__main__":
    main()
