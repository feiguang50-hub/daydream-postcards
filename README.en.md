# Daydream Postcards · 走神

**[Download the latest release](https://github.com/feiguang50-hub/daydream-postcards/releases/latest)** · [简体中文](README.md) · [Contributing](CONTRIBUTING.md) · [Licensing and credits](LICENSING.md)

[![A rainy platform reflected in the window of the last train](docs/images/panorama.webp)](docs/images/rain-home.webp)

Three themes for the [Antigravity desktop app](https://antigravity.google/docs/themes/). They change colors, syntax highlighting and static wallpaper while keeping the app's layout. Each home illustration has a second scene in chat.

| Theme | Home | Chat |
| --- | --- | --- |
| Last Train · 末班车 | [A small station in the rain](docs/images/rain-home.webp) | [An empty seat and a ticket](docs/images/rain-chat.webp) |
| Still Awake · 没睡 | [A cat drawn in red pencil](docs/images/doze-home.webp) | [Two naps in the margins](docs/images/doze-chat.webp) |
| Weightless · 失重 | [An upside-down gaze](docs/images/flip-home.webp) | [The missing star](docs/images/flip-chat.webp) |

**Character design by [ZipZipPipe](https://www.pixiv.net/artworks/148186519). Art requires attribution and is for non-commercial use only.** The illustrations were generated and revised with ImageGen. This unofficial fan project is independent of Google and the original artist.

## Try it

Open the standalone [`index.html`](https://github.com/feiguang50-hub/daydream-postcards/releases/latest/download/index.html) in a browser. The offline preview uses Chinese sample conversations. Press `1`, `2` or `3` to switch themes, `H` for home, `C` for chat, `W` for the art and `F` for full screen. Select a sample thread to keep its text while comparing palettes.

Choose [`daydream-postcards.zip`](https://github.com/feiguang50-hub/daydream-postcards/releases/latest/download/daydream-postcards.zip) for the illustrated edition or [`daydream-colors.zip`](https://github.com/feiguang50-hub/daydream-postcards/releases/latest/download/daydream-colors.zip) for the MIT-only palettes. Both packages contain static files. Verify the downloaded files against [`SHA256SUMS`](https://github.com/feiguang50-hub/daydream-postcards/releases/latest/download/SHA256SUMS). If you have the source archive, build the packages first.

1. Use Antigravity App 2.42.0 or later on desktop. Extract the plugin folder into `~/.gemini/config/plugins/` (Windows `%USERPROFILE%\.gemini\config\plugins\`). The manifest belongs directly inside the plugin folder.
2. Enable **走神 · Gemini 娘** (illustrated) or **走神 · 纯配色** (colors only) under **Plugins → Installed** and choose **Themes → Apply**. If you previously used `gemini-daydream`, disable the old plugin first to avoid duplicate labels.
3. Restore **Settings → Appearance → Preset → Default** before disabling or removing the plugin.

## Build

[![Build and verify](https://github.com/feiguang50-hub/daydream-postcards/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/feiguang50-hub/daydream-postcards/actions/workflows/check.yml)

Use Node.js 22.12+, npm and Python 3.10+ on PATH. Use `python3` in place of `python` if needed.

```sh
npm ci --ignore-scripts
npm run build
npm test
npx playwright install chromium
npm run test:visual
```

Output goes to `dist/`. To build just the MIT palette package, run `python scripts/package.py --colors-only` with the Python standard library. No Node, artwork or host application is required for that build.

The screenshots are from the offline HTML simulation. Local testing covered Chrome on Windows, 240 layout cases and contrast samples at 18 panel sizes. In-app rendering and Marketplace distribution have not been tested.

The [MIT license](LICENSE) covers code, documentation text and color definitions. See [artwork terms and third-party notices](LICENSING.md) for the illustrated edition.
