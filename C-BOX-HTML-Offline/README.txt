C-BOX 白底快速出图工作台 V4.2 HTML 离线版

1. 完整解压整个文件夹，保留 index.html、ai.js、assets 和 licenses。
2. 用已安装的新版 Chrome 或 Edge 双击打开 index.html（无需启动后台服务）。
3. 等待“离线 AI 已就绪”后，导入同货号正面、背面图片或选择输入/输出目录。
4. 全部模型文件已在 assets 内，运行时不需要联网，不需要 Python、Node、服务器或额外下载。
5. 目录监听需浏览器授权选择目录，网页需保持打开；关闭页面后监听停止。
6. 每件输出正面、背面、三张细节图，1200×1600 JPG，以及 JSON 记录，支持批量 ZIP 导出。
7. HTML 版采用 BiRefNet Lite 512（MIT，Studio Ludens 浏览器 ONNX 导出版）及浏览器 WebAssembly CPU 主体分割。模型分割输入为 512×512，商品成图仍为 1200×1600。与之前普通 General 权重不同，细节效果及耗时依原图、设备和内存变化。复杂衣物、人台及瑕疵建议抽查。首次读取模型需要等待。不支持 WebAssembly SIMD 的老浏览器或内存不足的电脑可能无法运行。
