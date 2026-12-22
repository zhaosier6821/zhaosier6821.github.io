from PyInstaller.utils.hooks import collect_all
from pathlib import Path
root = Path.cwd()
datas = [
    (str(root / 'index.html'), '.'),
    (str(root / 'models' / 'birefnet-general.onnx'), 'models'),
    (str(root / 'models' / 'MODEL-MANIFEST.txt'), 'models'),
    (str(root / 'licenses' / 'BiRefNet-MIT.txt'), 'licenses'),
    (str(root / 'licenses' / 'THIRD_PARTY_DEPENDENCIES.txt'), 'licenses'),
]
binaries = []
hiddenimports = []
for package in ['rembg', 'onnxruntime', 'PIL', 'cv2', 'uvicorn', 'fastapi', 'multipart',
                'pooch', 'pymatting', 'skimage', 'scipy', 'tqdm', 'jsonschema',
                'platformdirs', 'networkx', 'imageio', 'tifffile', 'lazy_loader',
                'packaging', 'coloredlogs', 'flatbuffers', 'sympy']:
    d, b, h = collect_all(package)
    datas += d
    binaries += b
    hiddenimports += h
a = Analysis(['server.py'], pathex=[str(root)], binaries=binaries, datas=datas,
             hiddenimports=hiddenimports, hookspath=[], hooksconfig={}, runtime_hooks=[],
             excludes=['torch', 'torchvision', 'tensorflow', 'transformers', 'huggingface_hub'],
             noarchive=False, optimize=1)
pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, [], exclude_binaries=True, name='CBOXV42',
          debug=False, bootloader_ignore_signals=False, strip=False, upx=False,
          console=False, disable_windowed_traceback=False, argv_emulation=False,
          target_arch='x86_64', codesign_identity=None, entitlements_file=None)
coll = COLLECT(exe, a.binaries, a.datas, strip=False, upx=False, name='CBOXV42')
app = BUNDLE(coll, name='C-BOX 白底快速出图工作台.app', icon=None,
             bundle_identifier='com.cbox.garmentimage.v42', info_plist={
               'NSHighResolutionCapable': True,
               'LSMinimumSystemVersion': '10.15',
               'CFBundleDisplayName': 'C-BOX 白底快速出图工作台',
             })
