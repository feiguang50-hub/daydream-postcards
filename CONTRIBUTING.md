# 参与改进

反馈问题时请写下主题名、首页或对话、窗口大小、缩放和是否展开侧栏。标明截图来自离线页面还是客户端。优先用示例对话复现，发图前遮住私有项目、账号和密钥。

## 从哪里动手

| 要改的地方 | 源文件 | 先看哪里 |
| --- | --- | --- |
| 底色、强调色和代码高亮 | [src/palettes.json](src/palettes.json) | `seeds` 决定界面颜色，`syntax` 决定代码颜色。两个包共用这里的值。 |
| 站台、人物、书页与轨道的位置 | [src/render.cjs](src/render.cjs) | `home` 处理首页，`panorama` 处理宽窗，`margin` 和 `windowScene` 处理对话。 |
| 更换插画 | [src/art.cjs](src/art.cjs) 和 [art/](art/) | 每行记录文件名、输出宽高与 WebP 质量。边栏小画需要透明背景。 |
| 离线模拟器 | [preview/](preview/) 和 [scripts/build.cjs](scripts/build.cjs) | HTML 模板里的图标和占位符由构建脚本展开。只修改预览不会改变宿主界面。 |
| 打包与验证 | [scripts/package.py](scripts/package.py) 和 [scripts/audit.py](scripts/audit.py) | 压缩包只收录已检查的静态文件。改动文件结构时同步改测试。 |

例如，把 `rain.seeds.primary` 改成另一种浅色，重新构建后，在同一段示例对话中比较发送按钮与代码块。调色时保留亮暗关系，方便色弱用户区分正文、注释和高亮。

「末班车」有近景和全景两张底图。主区宽高比达到 1.78 时使用全景，窄一些的横屏使用近景。分段缩放只改变中间的远景，人物和站台保持比例。若浏览器不支持 CSS 长度相除，会退回近景。插画换构图时请一起检查切分点。单个 SVG 的 512 KiB 是项目预算。

## 构建与测试

Node.js 22.12+、npm、Python 3.10+。不需要 API 密钥。建议使用 Node.js 24 和 Python 3.13。以下命令从仓库根运行。

```sh
npm ci --ignore-scripts
npm test
npm run format:check
npx playwright install chromium
npm run test:visual
```

- `npm test` 重新构建两个包，检查颜色、许可、WebP 解码、归档内容和 HTML 内嵌资源。`python scripts/package.py --verify` 可只读复核已有产物。
- `npm run test:visual` 会重新构建。若刚运行过 `npm test`，可用 `npm run test:rendered` 直接检查现有预览。离线测试涵盖键盘、裁切、滚动、原画切换、候选配色的像素对比度与非预期网络请求。
- 如果已有 Chrome，在 PowerShell 运行 `$env:BROWSER_CHANNEL = 'chrome'` 后执行视觉测试，无需另装 Chromium。Linux 上建议安装 Noto Sans CJK 字体。
- `npm run docs:images` 从预览重建说明页图片。请确认图片中没有真实的项目名称和账号。`npm run format` 格式化代码。
- 仅修改纯配色时也可单跑 `python scripts/package.py --colors-only`。其最小输入为 `LICENSE`、`package.json`、`src/palettes.json` 及 `scripts/` 中的三个 Python 文件。

这些检查用于发现构图和配色回归。像素检测只估算紫色人物所在区域，换成别的角色或主色时要相应更新测试和人工检查。预览中的 752 像素阅读区及其遮罩是本项目的模拟值。

## 提交改动

在分支上提交范围清楚的改动。涉及视觉效果时，请对照至少一张普通桌面图和一张窄窗口图，写清楚看的是预览还是实机。不要提交 `dist/`、个人配置或下载来的参考原图。新增图片请写明作者、来源、授权范围和生成工具。代码与配色按 [MIT](LICENSE) 贡献，角色图遵守[素材说明](LICENSING.md)。

## 发布检查

1. 修改 `package.json` 的版本并用 `npm install --package-lock-only --ignore-scripts` 同步锁文件，更新 [CHANGELOG.md](CHANGELOG.md)。
2. 在干净检出中运行上面的测试，检查发布包里有署名文件、截图仍对应这次构建。完整插件和纯配色插件必须有不同的 ID。
3. 如有独立的 Antigravity 测试环境，按 [Google 发布前检查表](https://antigravity.google/docs/build-plugins/#pre-publish-checklist-and-common-pitfalls) 做官方校验和加载测试。记下版本与结果。离线模拟不代表实机已通过。
4. 发布附件从同一次构建的 `dist/` 取 `daydream-postcards.zip`、`daydream-colors.zip`、`index.html`、`SHA256SUMS`。工作流只生成检查产物，不会自动发布。相同环境下归档顺序和时间戳固定，不承诺不同系统的图像编码或压缩库逐字节相同。
