# C-BOX 白底快速出图工作台 V4.2 · macOS Intel

本目录保存 V4.2 Intel 离线桌面版的构建工程。目标平台：macOS Intel x86_64。

**重要：此目录当前是构建工程，不是最终 DMG。** 最终安装包必须由原生 Intel macOS runner 构建，并通过真实图片推理及断网验收后才能发布。

## 目标
- 安装包内置 Python 运行时、依赖、BiRefNet General ONNX 模型及前端。
- 用户启动时不运行 pip、不编译 OpenCV、不访问 PyPI/Hugging Face/GitHub、不下载模型。
- 保留原 V4.1.1 的正反面配对、白底合成、九宫格细节裁切、目录监听和批量 ZIP 导出。

## 构建
GitHub Actions：`.github/workflows/build-macos-intel.yml`，使用 `macos-15-intel` 原生 Intel runner。

## 模型与授权
默认模型为 BiRefNet General。随包保留上游 MIT 许可证及第三方依赖许可证清单。U-Net Garment Segmentation 实验模式不进入正式生产包。

## 验收底线
未在 Intel macOS runner 完成 `.app`/DMG 构建、打包后真实图片推理、断网推理和安装启动测试前，不得标记为正式版。