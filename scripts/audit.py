"""Check the static plugin and its offline preview without launching the app."""

import base64
import json
import re
import stat
import sys
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree as ET

DIST = Path(__file__).resolve().parents[1] / "dist"
NAME = "daydream-postcards"
LOGO = "assets/postmark.svg"
PRESETS = {
    "doze": ("light", "走神 · 没睡"),
    "rain": ("dark", "走神 · 末班车"),
    "flip": ("dark", "走神 · 失重"),
}
SURFACES = {"home": "home", "chat": "chat", "chatColumn": "column"}
CORE = set("background foreground primary primaryForeground codeForeground".split())
EXTRA = set(("sidebar card homeGlow border cardBorder link success warning error "
             "sidebarStrong cardStrong borderStrong cardBorderStrong").split())
SYNTAX = set(("comment punctuation property deleted inserted tag constant number string "
              "attrName builtin operator variable attrValue keyword function className regex").split())
SVG = "{http://www.w3.org/2000/svg}"
SVG_ELEMENTS = set(("svg defs style g image use linearGradient radialGradient stop mask clipPath "
                    "rect path circle ellipse line polyline polygon title desc").split())


def check(condition, message):
    if not condition:
        raise ValueError(message)


def unique_object(pairs):
    obj = dict(pairs)
    check(len(pairs) == len(obj), "duplicate JSON key")
    return obj


def parse(text):
    return json.loads(text, object_pairs_hook=unique_object,
                      parse_constant=lambda s: check(False, "invalid number " + s))


def local_path(path, directory=False):
    info = path.lstat()
    expected = stat.S_ISDIR if directory else stat.S_ISREG
    # Also reject Windows junctions, which need not report themselves as symlinks.
    check(expected(info.st_mode) and not (getattr(info, "st_file_attributes", 0)
                                         & stat.FILE_ATTRIBUTE_REPARSE_POINT)
          and path.resolve() == path, f"redirected or unexpected path: {path}")
    return info.st_size


def read_local(path, limit):
    check(0 < local_path(path) <= limit, f"empty or oversized file: {path.name}")
    return path.read_bytes()


def snapshot(dist):
    """Only read known files. Manifest and theme strings never become filesystem paths."""
    local_path(dist, directory=True)
    root = dist / NAME
    layout = {
        "": {"plugin.json", "README.md", "LICENSE.md"},
        "themes": {f"{NAME}-{key}.json" for key in PRESETS},
        "assets": {"postmark.svg"} | {
            f"{key}-{part}.svg" for key in PRESETS for part in SURFACES.values()
        },
    }
    files = {}
    for folder, names in layout.items():
        parent = root / folder
        local_path(parent, directory=True)
        expected = names if folder else names | {"themes", "assets"}
        diff = {p.name for p in parent.iterdir()} ^ expected
        check(not diff, f"missing or unexpected entries in {parent.name}: {sorted(diff)}")
        for name in sorted(names):
            path = parent / name
            limit = 512 * 1024 if folder == "assets" else 64 * 1024
            files[path.relative_to(root).as_posix()] = read_local(path, limit)
    return files


def manifest(data):
    check(isinstance(data, dict) and data.keys() ==
          {"$schema", "name", "displayName", "version", "description", "logo"},
          "unexpected plugin manifest fields")
    check(data["$schema"] == "https://antigravity.google/schemas/v1/plugin.json"
          and data["name"] == NAME and data["displayName"] == "走神 · Gemini 娘"
          and data["logo"] == LOGO, "unexpected plugin identity or logo")
    check(isinstance(data["version"], str) and re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", data["version"])
          and isinstance(data["description"], str) and data["description"].strip(),
          "invalid version or description")


def webp(uri):
    """Check WebP container boundaries, not decoded pixels."""
    header, _, payload = uri.partition(",")
    check(header == "data:image/webp;base64", "expected an embedded WebP data URI")
    data = base64.b64decode(payload, validate=True)
    check(data[:4] == b"RIFF" and data[8:12] == b"WEBP"
          and int.from_bytes(data[4:8], "little") + 8 == len(data)
          and data[12:16] in (b"VP8 ", b"VP8L", b"VP8X"), "invalid WebP header")
    offset = 12
    found = False
    while offset < len(data):
        chunk = data[offset:offset + 4]
        size = int.from_bytes(data[offset + 4:offset + 8], "little")
        if chunk in (b"VP8 ", b"VP8L"):
            check(size >= (10 if chunk == b"VP8 " else 5), "empty WebP frame")
            found = True
        offset += 8 + size + (size % 2)
    check(offset == len(data) and found, "missing or truncated WebP frame")


def css(text, ids):
    """Permit local paint references, no URL imports or escaped CSS tokens."""
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    check(not re.search(r"@import|javascript\s*:|expression\s*\(|image-set\s*\(|\\", text, re.I),
          "unsupported CSS construct")

    def local(match):
        check(match[2] in ids, f"unknown SVG fragment #{match[2]}")
        return ""

    text = re.sub(r"""url\(\s*(['"]?)#([\w.-]+)\1\s*\)""", local, text, flags=re.I)
    check(not re.search(r"url\s*\(", text, re.I), "unsupported CSS URL")


def svg(data, wallpaper):
    text = data.decode("utf-8-sig")
    check(not re.search(r"<!DOCTYPE|<!ENTITY|<\?(?!xml\s)", text, re.I), "XML directive")
    root = ET.fromstring(text)
    check(root.tag == SVG + "svg", "missing SVG root or namespace")
    ids = {node.get("id") for node in root.iter() if node.get("id")}
    check(len(ids) == sum("id" in node.attrib for node in root.iter()), "duplicate or empty SVG id")
    embedded = False
    for node in root.iter():
        kind = node.tag.removeprefix(SVG)
        check(node.tag.startswith(SVG) and kind in SVG_ELEMENTS, "unexpected SVG element " + kind)
        if kind == "style":
            css("".join(node.itertext()), ids)
        for key, value in node.attrib.items():
            attr = key.split("}")[-1].lower()
            check(not attr.startswith("on") and attr not in {"base", "src"}, "active SVG attribute " + attr)
            if attr != "href":
                css(value, ids)
            elif kind == "image":
                webp(value)
                embedded = True
            else:
                check(value.startswith("#") and value[1:] in ids, "invalid SVG fragment reference")
    if wallpaper:
        check("viewBox" not in root.attrib, "expected responsive wallpaper without a root viewBox")
        check(embedded, "missing embedded WebP")


def rgb(code):
    raw = code[1:]
    if len(raw) == 3:
        raw = "".join(c * 2 for c in raw)
    return [byte / 255 for byte in bytes.fromhex(raw)]


def blend(top, bottom):
    alpha = top[3] if len(top) == 4 else 1
    return [a * alpha + b * (1 - alpha) for a, b in zip(top[:3], bottom[:3])]


def luminance(color):
    def linear(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return sum(w * linear(c) for w, c in zip((0.2126, 0.7152, 0.0722), color))


def contrast(top, bottom):
    a, b = sorted((luminance(blend(top, bottom)), luminance(bottom)))
    return (b + 0.05) / (a + 0.05)


def palette(seeds, syntax):
    for group, allowed in ((seeds, CORE | EXTRA), (syntax, SYNTAX)):
        check(isinstance(group, dict), "expected palette object")
        check(not group.keys() - allowed, f"unknown colors {group.keys() - allowed}")
        for key, value in group.items():
            sizes = {4, 7} if key in CORE else {4, 7, 9}
            check(isinstance(value, str) and len(value) in sizes and
                  re.fullmatch(r"#[0-9a-fA-F]+", value), "invalid color " + key)
    required = CORE | {"card", "link", "success", "warning", "error"}
    check(required <= seeds.keys(), f"missing project colors {required - seeds.keys()}")
    check("comment" in syntax, "expected syntax.comment for contrast check")
    colors = {k: rgb(v) for k, v in seeds.items()}
    bg = colors["background"]
    surfaces = {"background": bg}
    for key in ("card", "cardStrong", "sidebar", "sidebarStrong"):
        if key in colors:
            surfaces[key] = blend(colors[key], bg)
    body = min(contrast(colors["foreground"], b) for b in surfaces.values())
    button = contrast(colors["primaryForeground"], colors["primary"])
    accents = {k: colors[k] for k in ("codeForeground", "link", "success", "warning", "error")}
    accents.update({"syntax." + k: rgb(v) for k, v in syntax.items()})
    accent = min(contrast(value, b) for value in accents.values()
                 for s, b in surfaces.items() if not s.startswith("sidebar"))
    check(body >= 4.5 and button >= 4.5 and accent >= 3,
          f"contrast below target: body {body:.2f}, button {button:.2f}, accent {accent:.2f}")


def data_uri(data):
    return "data:image/svg+xml;base64," + base64.b64encode(data).decode("ascii")


def theme(key, files):
    """Validate the plugin theme and construct its expected preview representation."""
    data = parse(files[f"themes/{NAME}-{key}.json"].decode("utf-8-sig"))
    fields = {"id", "label", "mode", "seeds", "syntax", "wallpapers"}
    check(isinstance(data, dict) and data.keys() == fields, "unexpected or missing theme fields")
    check(data["id"] == f"{NAME}-{key}" and (data["mode"], data["label"]) == PRESETS[key],
          "unexpected theme id, mode or label")
    palette(data["seeds"], data["syntax"])
    walls = data["wallpapers"]
    check(isinstance(walls, dict) and walls.keys() == SURFACES.keys(), "missing or unexpected surface")
    for surface, spec in walls.items():
        check(isinstance(spec, dict) and {"src"} <= spec.keys() <= {"src", "rendering", "opacity"},
              surface + " wallpaper fields")
        check(spec.get("rendering", "auto") in ("auto", "pixelated"), surface + " rendering")
        opacity = spec.get("opacity", 1)
        check(type(opacity) in (int, float) and 0 < opacity <= 1, surface + " opacity")
        name = f"assets/{key}-{SURFACES[surface]}.svg"
        check(spec["src"] == name, f"expected local wallpaper {name}")
        spec["url"] = data_uri(files[name])
    return data


class Preview(HTMLParser):
    """Read the generated page without evaluating its JavaScript."""

    def __init__(self, logo):
        super().__init__()
        self.logo = logo
        self.found_logo = False
        self.has_policy = False
        self.presets = None

    def handle_starttag(self, tag, attrs):
        check(tag not in {"base", "embed", "iframe", "object", "form"}, "unexpected HTML element " + tag)
        if tag == "meta" and dict(attrs).get("http-equiv", "").lower() == "content-security-policy":
            directives = {" ".join(s.split()) for s in dict(attrs).get("content", "").split(";") if s.strip()}
            check(directives == {"default-src 'none'", "img-src data:", "style-src 'unsafe-inline'",
                                 "script-src 'unsafe-inline'", "connect-src 'none'", "base-uri 'none'",
                                 "form-action 'none'"}, "unexpected preview CSP")
            self.has_policy = True
        if tag == "script":
            check(self.has_policy and not attrs, "expected inline script after preview CSP")
        for attr, value in attrs:
            check(not attr.startswith("on") and attr not in {"srcset", "srcdoc"},
                  "unexpected HTML attribute " + attr)
            if attr in {"href", "xlink:href", "src"}:
                if tag in {"img", "link"} and value == self.logo:
                    self.found_logo = True
                else:
                    check(tag == "use" and value and value.startswith("#"),
                          "external or mismatched preview resource")

    def handle_data(self, data):
        if self.lasttag == "style":
            css(data, set())
        if self.lasttag == "script":
            match = re.fullmatch(r"\s*const\s+presets\s*=\s*(\{.*\})\s*;?\s*", data, re.S)
            if match:
                check(self.presets is None, "duplicate preview presets")
                self.presets = parse(match[1])


def audit(dist=DIST):
    """Return the exact input bytes validated for packaging and hashing."""
    dist = Path(dist).absolute()
    files = snapshot(dist)
    manifest(parse(files["plugin.json"].decode("utf-8-sig")))
    for name, data in files.items():
        if name.endswith(".svg"):
            try:
                svg(data, name.endswith(("-home.svg", "-chat.svg")))
            except (ValueError, ET.ParseError) as exc:
                raise ValueError(f"{name}: {exc}") from exc
    expected = {key: theme(key, files) for key in PRESETS}
    html = read_local(dist / "index.html", 10 * 1024 * 1024)
    preview = Preview(data_uri(files[LOGO]))
    preview.feed(html.decode("utf-8-sig"))
    preview.close()
    check(preview.found_logo, "missing preview logo")
    check(isinstance(preview.presets, dict) and list(preview.presets) == list(PRESETS),
          "missing or out-of-order preview presets")
    for key, data in expected.items():
        check(preview.presets[key] == data, f"preview differs from packaged theme: {key}")
    return files, html


if __name__ == "__main__":
    try:
        audit()
    except (OSError, ValueError) as exc:
        sys.exit(f"FAIL: {exc}")
    print("PASS: 3 themes, 10 SVG assets and matching offline preview. Static checks only.")
