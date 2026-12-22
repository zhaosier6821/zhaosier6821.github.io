"""Create a file:// compatible offline distribution from verified upstream assets."""
import base64, hashlib, json, shutil, sys
from pathlib import Path

ROOT=Path(__file__).resolve().parent
dist=ROOT/"dist"/"C-BOX_V4.3_HTML_Offline"
npm=Path(sys.argv[1]).resolve()
model=Path(sys.argv[2]).resolve()
DIST=npm/"dist"
assert hashlib.file_digest(model.open("rb"),"sha256").hexdigest()=="1cb0fb360dadd15af77c639085d77a9df67db0c64315560c3de005f676345ac2", "model checksum mismatch"
if dist.exists():shutil.rmtree(dist)
assets=dist/"assets";assets.mkdir(parents=True)
for file in ["index.html","ai.js","edge.js","README.txt"]:shutil.copy2(ROOT/file,dist/file)
ort=DIST/"ort.wasm.min.js"
if ort.exists():
    glue=DIST/"ort-wasm-simd-threaded.mjs"
    wasm=DIST/"ort-wasm-simd-threaded.wasm"
else:
    ort=DIST/"ort.min.js"
    glue=DIST/"ort-wasm-simd-threaded.jsep.mjs"
    wasm=DIST/"ort-wasm-simd-threaded.jsep.wasm"
for f in [ort,glue,wasm]:assert f.is_file(), f
worker=ort.read_text(encoding="utf-8")+"\n"+(ROOT/"worker.js").read_text(encoding="utf-8")
(assets/"engine.js").write_text("globalThis.CBOX_WORKER_SOURCE="+json.dumps(worker,ensure_ascii=True)+";\n",encoding="utf-8")
def split(file,key):
    result={"size":file.stat().st_size,"parts":[]}
    hash=hashlib.sha256()
    with file.open("rb") as f:
        for i,chunk in enumerate(iter(lambda:f.read(4*1024*1024),b"")):
            hash.update(chunk)
            name=f"{key}-{i:04d}.js"
            (assets/name).write_bytes(b'globalThis.CBOX_PAYLOAD="'+base64.b64encode(chunk)+b'";\n')
            result["parts"].append(name)
    result["sha256"]=hash.hexdigest()
    return result
manifest={"format":1,"modelName":"BiRefNet Lite 512","runtime":"onnxruntime-web@1.22.0","model":split(model,"model"),"glue":split(glue,"glue"),"wasm":split(wasm,"wasm")}
(assets/"manifest.js").write_text("globalThis.CBOX_MANIFEST="+json.dumps(manifest)+";\n",encoding="utf-8")
licenses=dist/"licenses"; licenses.mkdir()
shutil.copy2(ROOT/"BiRefNet-MIT.txt",licenses/"BiRefNet-MIT.txt")
for f in npm.iterdir():
    if f.is_file() and any(x in f.name.lower() for x in ("license","notice")):shutil.copy2(f,licenses/f.name)
assert any("license" in f.name.lower() and "birefnet" not in f.name.lower() for f in licenses.iterdir()), "ORT license missing"
(licenses/"MODEL-MANIFEST.json").write_text(json.dumps({"source":"https://huggingface.co/studioludens/birefnet-lite-512/resolve/18d56c586d2b29bb33a1a38a3a8bdaeec5c08e36/onnx/model.onnx","license":"MIT","authorModelCard":"https://huggingface.co/ZhengPeng7/BiRefNet_lite","exporterModelCard":"https://huggingface.co/studioludens/birefnet-lite-512","inputSize":[512,512],"verifiedSHA256":"1cb0fb360dadd15af77c639085d77a9df67db0c64315560c3de005f676345ac2",**manifest},indent=2),encoding="utf-8")
print("Created",dist,manifest["model"]["size"],"model bytes")
