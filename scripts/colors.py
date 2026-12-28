"""Build the MIT palette plugin using only Python and the standard library."""
import json
from pathlib import Path

if __package__:
    from .audit import PRESETS, check, palette, parse
else:
    from audit import PRESETS, check, palette, parse

ROOT = Path(__file__).resolve().parents[1]
ID = "daydream-colors"


def encode(obj):
    return (json.dumps(obj, indent=2, ensure_ascii=False) + "\n").encode("utf8")


def color_files():
    data = parse((ROOT / "src/palettes.json").read_text(encoding="utf8"))
    version = parse((ROOT / "package.json").read_text(encoding="utf8"))["version"]
    check(list(data) == list(PRESETS), "unexpected palette IDs")
    files = {
        f"{ID}/plugin.json": encode({
            "$schema": "https://antigravity.google/schemas/v1/plugin.json",
            "name": ID,
            "displayName": "走神 · 纯配色",
            "description": "没睡、末班车、失重三套纯配色与语法高亮。",
            "version": version,
        }),
        f"{ID}/LICENSE.md": (ROOT / "LICENSE").read_bytes(),
        f"{ID}/README.md": (
            "# Daydream Colors · 走神纯配色\n\n"
            "解压后把 daydream-colors 放在 ~/.gemini/config/plugins/ 下。\n"
            "In Antigravity App 2.42.0+, open Plugins → Installed, enable this plugin "
            "and choose Themes → Apply. Restore Default under Settings → Appearance → Preset.\n\n"
            "https://antigravity.google/docs/themes/\n"
        ).encode("utf8"),
    }
    for key, (mode, label) in PRESETS.items():
        theme = data[key]
        check(set(theme) == {"label", "mode", "seeds", "syntax"}, "unexpected palette fields")
        check(theme["mode"] == mode and theme["label"] == label, "unexpected preset")
        palette(theme["seeds"], theme["syntax"])
        slug = f"{ID}-{key}"
        files[f"{ID}/themes/{slug}.json"] = encode({
            "id": slug, **theme, "label": label + " · 纯色",
        })
    return files
