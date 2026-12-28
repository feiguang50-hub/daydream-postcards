# 走神 · Daydream Postcards

**[下载最新版](https://github.com/feiguang50-hub/daydream-postcards/releases/latest)**　·　[English](README.en.md)　·　[安装与还原](docs/INSTALL.md)　·　[参与改进](CONTRIBUTING.md)　·　[许可与署名](LICENSING.md)

[![末班车全景。雨落在远山和小站之间，她靠在车窗边，玻璃上有只手指画的猫。](docs/images/panorama.webp)](docs/images/rain-home.webp)

**给 Antigravity App 桌面版的三套主题。** 想画她没在回答问题的那几分钟。

「末班车」有两幅首页画。把窗口拉宽，站台和她之间会露出一段山。打开对话时，她已经下车了。试试在[空座上找那张车票](docs/images/rain-chat.webp)。

三套主题保留应用的原生布局，只提供配色、代码高亮和静态壁纸。另有一份不带插画的 MIT 纯配色包。

## 三张明信片

点击画面查看完整首页。右栏是对应的对话页。所有截图都来自项目自带的离线模拟预览。

| 首页 | 对话 |
| --- | --- |
| [![末班车。女孩倚在窗边，撑伞的人正走过站台。](docs/images/rain-detail.webp)](docs/images/rain-home.webp) | **末班车 · 深色**<br>雨蓝和旧黄铜。<br>[看空座与车票 →](docs/images/rain-chat.webp) |
| [![没睡。铅笔在纸上画出一只猫，她枕着袖口。](docs/images/doze-detail.webp)](docs/images/doze-home.webp) | **没睡 · 浅色**<br>暖纸、红铅笔与树影。<br>[看睡进速写本的猫 →](docs/images/doze-chat.webp) |
| [![失重。她倒着看一颗被光环绕住的星。](docs/images/flip-detail.webp)](docs/images/flip-home.webp) | **失重 · 深色**<br>靛蓝、淡紫和印刷网点。<br>[看她把星星抱走 →](docs/images/flip-chat.webp) |

**角色原设 [ZipZipPipe](https://www.pixiv.net/artworks/148186519)。插画仅供署名、非商业使用。** 插画使用 ImageGen 生成与修订。本项目为非官方同人作品。

## 直接用

点击表中的文件名即可下载，也可以查看[全部版本](https://github.com/feiguang50-hub/daydream-postcards/releases)。GitHub 自动生成的 Source code ZIP 是源码快照，不能直接当成插件安装。

| 文件 | 用途 |
| --- | --- |
| [`index.html`](https://github.com/feiguang50-hub/daydream-postcards/releases/latest/download/index.html) | 双击即可离线看三套主题，无需安装或登录 |
| [`daydream-postcards.zip`](https://github.com/feiguang50-hub/daydream-postcards/releases/latest/download/daydream-postcards.zip) | 三套主题、九幅插画，附署名及使用条件 |
| [`daydream-colors.zip`](https://github.com/feiguang50-hub/daydream-postcards/releases/latest/download/daydream-colors.zip) | 同一套颜色和代码高亮，无插画，MIT |
| [`SHA256SUMS`](https://github.com/feiguang50-hub/daydream-postcards/releases/latest/download/SHA256SUMS) | 核对上述文件的 SHA-256 |

安装需要 [Antigravity App 桌面版 2.42.0 或更新版本](https://antigravity.google/docs/themes/)。将 ZIP 里的插件文件夹解压到 `~/.gemini/config/plugins/`，Windows 对应 `%USERPROFILE%\.gemini\config\plugins\`。在 **Plugins → Installed** 启用后，选 **Themes → Apply**。旧包名为 `gemini-daydream`，迁移和还原见[安装说明](docs/INSTALL.md)。

只想看效果时，打开离线预览即可。按 `1` `2` `3` 或方向键换主题，`H` 回首页，`C` 看对话，`W` 看原画，`F` 全屏。「末班车」的原画可切换近景和全景。点击任一示例对话后，切换主题会保留这段文字，便于比较。输入框只供预览。

## 本地构建

完整构建需要 Node.js 22.12+、npm 和 Python 3.10+。在仓库根目录运行以下命令，若系统只提供 `python3`，请将下文单独运行的 `python` 换成 `python3`。

```sh
npm ci --ignore-scripts
npm run build
```

产物在 `dist/`。构建只写项目目录，不读写 Antigravity 设置，不调用应用或模型。安装依赖后可离线构建。

只要纯配色时，使用 Python 标准库即可，连图片都不用准备。

```sh
python scripts/package.py --colors-only
```

从 [palettes.json](src/palettes.json) 改颜色，从 [render.cjs](src/render.cjs) 调构图。每个预设分首页、对话和阅读栏三层。聊天区窄于 920 像素时会收起部分装饰，给正文留空间。更详细的尺寸、测试与发布步骤见[开发指南](CONTRIBUTING.md)。

## 验证边界

[![Build and verify](https://github.com/feiguang50-hub/daydream-postcards/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/feiguang50-hub/daydream-postcards/actions/workflows/check.yml)

`npm test` 检查归档、资源、预览一致性和纯配色构建。`npm run test:visual` 通过 Playwright 在离线页面检查 40 种窗口尺寸下的六个页面，并对 18 种面板尺寸的文字背景采样。前者需要先安装依赖，后者还需要 Chromium 或 Chrome。

目前在 Windows 上用 Chrome 完成了离线验证，未在 Antigravity 客户端实装，也未在 Marketplace 上架。真实客户端的字体、缩放和裁切可能有差异。

## 许可

[MIT](LICENSE) 适用于代码、配色与文档文字。角色相关图像及含图内容按[单独的使用说明](LICENSING.md)分享。预览内保留 Lucide 和 Feather 的许可文本。
