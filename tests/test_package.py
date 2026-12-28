"""Exercise release checks using tiny, temporary fixtures. No generated art required."""

import base64
import hashlib
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from zipfile import BadZipFile, ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts.audit import NAME, PRESETS, SURFACES, audit, svg
from scripts.package import ZIP_DATE, package, write_zip


LOGO = b'<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>'
# A tiny lossless WebP keeps these tests independent of the project's artwork.
ART = (b'<svg xmlns="http://www.w3.org/2000/svg"><image href="data:image/webp;base64,'
       b'UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA=="/></svg>')
CSP = ("default-src 'none'; img-src data:; style-src 'unsafe-inline'; "
       "script-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'")


def uri(data):
    return "data:image/svg+xml;base64," + base64.b64encode(data).decode("ascii")


def fixture(dist):
    root = dist / NAME
    (root / "themes").mkdir(parents=True)
    (root / "assets").mkdir()
    for name in ("README.md", "LICENSE.md"):
        (root / name).write_text("Fixture", encoding="utf-8")
    (root / "plugin.json").write_text(json.dumps({
        "$schema": "https://antigravity.google/schemas/v1/plugin.json",
        "name": NAME, "displayName": "走神 · Gemini 娘", "version": "1.0.0",
        "logo": "assets/postmark.svg", "description": "Fixture",
    }), encoding="utf-8")
    (root / "assets/postmark.svg").write_bytes(LOGO)
    presets = {}
    for key, (mode, label) in PRESETS.items():
        walls = {}
        for surface, part in SURFACES.items():
            name = f"assets/{key}-{part}.svg"
            (root / name).write_bytes(LOGO if surface == "chatColumn" else ART)
            walls[surface] = {"src": name, "opacity": 1}
        presets[key] = {
            "id": f"{NAME}-{key}", "mode": mode, "label": label,
            "seeds": {"background": "#fff", "card": "#fff", "primaryForeground": "#fff",
                      "foreground": "#000", "primary": "#000", "codeForeground": "#000",
                      "link": "#000", "success": "#000", "warning": "#000", "error": "#000"},
            "syntax": {"comment": "#000"}, "wallpapers": walls,
        }
        (root / f"themes/{NAME}-{key}.json").write_text(json.dumps(presets[key]), encoding="utf-8")
        for spec in walls.values():
            spec["url"] = uri((root / spec["src"]).read_bytes())
    html = (f'<meta http-equiv="Content-Security-Policy" content="{CSP}">'
            f'<img src="{uri(LOGO)}"><script>\nconst presets = {json.dumps(presets)} ;\n</script>')
    (dist / "index.html").write_text(html, encoding="utf-8")


class PackageTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.dist = Path(temp.name).resolve()
        self.root = self.dist / NAME
        self.archive = self.dist / f"{NAME}.zip"
        self.preview = self.dist / "index.html"
        self.theme = self.root / f"themes/{NAME}-doze.json"
        fixture(self.dist)

    def test_deterministic_release_and_checksums(self):
        package(self.dist)
        original = self.archive.read_bytes()
        os.utime(self.theme, (1000000000, 1000000000))
        package(self.dist)
        self.assertEqual(original, self.archive.read_bytes())
        with ZipFile(self.archive) as archive:
            self.assertEqual(len(archive.namelist()), 16)
            self.assertEqual(archive.namelist(), sorted(archive.namelist()))
            for entry in archive.infolist():
                self.assertTrue(entry.filename.startswith(NAME + "/"))
                self.assertEqual(entry.date_time, ZIP_DATE)
                self.assertEqual(archive.read(entry), (self.dist / entry.filename).read_bytes())
        expected = "".join(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n"
                           for p in (self.preview, self.archive, self.dist / "daydream-colors.zip"))
        self.assertEqual((self.dist / "SHA256SUMS").read_bytes(), expected.encode("ascii"))
        package(self.dist, verify_only=True)

    def test_verify_does_not_repair_damaged_release(self):
        package(self.dist)
        sums = self.dist / "SHA256SUMS"
        sums.write_bytes(b"wrong")
        with self.assertRaisesRegex(ValueError, "SHA256SUMS"):
            package(self.dist, verify_only=True)
        self.assertEqual(sums.read_bytes(), b"wrong")
        self.archive.write_bytes(b"broken")
        with self.assertRaises(BadZipFile):
            package(self.dist, verify_only=True)
        self.assertEqual(self.archive.read_bytes(), b"broken")

    def test_full_release_requires_matching_color_files_even_with_new_hash(self):
        package(self.dist)
        colors = self.dist / "daydream-colors.zip"
        sums = self.dist / "SHA256SUMS"
        lines = sums.read_bytes().splitlines(keepends=True)
        sums.write_bytes(b"".join(lines[:-1]))
        with self.assertRaisesRegex(ValueError, "SHA256SUMS"):
            package(self.dist, verify_only=True)
        write_zip(colors, {"daydream-colors/plugin.json": b"{}"})
        digest = hashlib.sha256(colors.read_bytes()).hexdigest()
        sums.write_bytes(b"".join(lines[:-1]) + f"{digest}  daydream-colors.zip\n".encode("ascii"))
        with self.assertRaisesRegex(ValueError, "ZIP entries"):
            package(self.dist, verify_only=True)

    def test_reject_extra_file_and_manifest_commands(self):
        extra = self.root / "assets/extra.js"
        extra.write_bytes(b"")
        with self.assertRaisesRegex(ValueError, "unexpected entries"):
            audit(self.dist)
        extra.unlink()
        path = self.root / "plugin.json"
        data = json.loads(path.read_bytes())
        data["skills"] = ["skills/example"]
        path.write_text(json.dumps(data), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "manifest fields"):
            audit(self.dist)

    def test_disallow_redirected_assets_folder(self):
        path = self.root / "assets"
        target = self.dist / "outside"
        path.rename(target)
        if os.name == "nt":
            # Windows junctions need no developer-mode or administrator rights.
            import _winapi
            _winapi.CreateJunction(str(target), str(path))
            self.addCleanup(path.rmdir)
        else:
            path.symlink_to(target, target_is_directory=True)
        with self.assertRaisesRegex(ValueError, "redirected"):
            audit(self.dist)

    def test_reject_nonlocal_paths_before_access(self):
        data = json.loads(self.theme.read_bytes())
        for path in ("../other.svg", "C:/art.svg", r"..\art.svg", "/etc/art.svg",
                     "assets/%2e%2e/art.svg", "https://example.org/art.svg"):
            with self.subTest(path=path):
                data["wallpapers"]["home"]["src"] = path
                self.theme.write_text(json.dumps(data), encoding="utf-8")
                with self.assertRaisesRegex(ValueError, "local wallpaper"):
                    audit(self.dist)
                with self.assertRaisesRegex(ValueError, "unsafe archive path"):
                    write_zip(self.archive, {path: b"image"})
        self.assertFalse(self.archive.exists())

    def test_reject_duplicate_keys_bad_opacity_contrast_and_size(self):
        theme = self.theme.read_bytes()
        for bad, error in ((theme.replace(b'"opacity": 1', b'"opacity": 1, "opacity": 1'), "duplicate"),
                           (theme.replace(b'"opacity": 1', b'"opacity": true'), "opacity"),
                           (theme.replace(b'"foreground": "#000"', b'"foreground": "#fff"'), "contrast"),
                           (theme + b" " * 65536, "oversized")):
            with self.subTest(error=error):
                self.theme.write_bytes(bad)
                with self.assertRaisesRegex(ValueError, error):
                    audit(self.dist)

    def test_reject_active_or_malformed_svg(self):
        for element in (b'<script/>', b'<g onclick="alert(1)"/>', b'<foreignObject/>',
                        b'<set attributeName="href"/>', b'<image href="file:///secret"/>',
                        b'<image href="data:image/webp;base64,AAAA"/>',
                        b'<style>@import "https://example.org/a.css";</style>',
                        b'<rect fill="url(https://example.org/paint)"/>', b'<use href="#absent"/>',
                        b'<path id="a"/><path id="a"/>'):
            with self.subTest(element=element):
                with self.assertRaises(ValueError):
                    svg(LOGO.replace(b"</svg>", element + b"</svg>"), False)
        with self.assertRaisesRegex(ValueError, "XML directive"):
            svg(b'<!DOCTYPE svg>' + ART, True)
        with self.assertRaisesRegex(ValueError, "WebP"):
            svg(LOGO, True)
        path = self.root / "assets/doze-home.svg"
        path.write_bytes(ART[:-6])
        with self.assertRaisesRegex(ValueError, "doze-home.svg"):
            audit(self.dist)
        path.write_bytes(ART + b" " * (512 * 1024))
        with self.assertRaisesRegex(ValueError, "oversized"):
            audit(self.dist)

    def test_reject_preview_drift_and_external_scripts(self):
        package(self.dist)
        original = self.archive.read_bytes()
        html = self.preview.read_bytes()
        for bad in (html.replace(b"#fff", b"#abc", 1),
                    html.replace(uri(ART).encode(), uri(LOGO).encode(), 1),
                    html + b'<script src="https://example.org/a.js"></script>',
                    html.replace(b"default-src 'none'", b"default-src *")):
            self.preview.write_bytes(bad)
            with self.assertRaises(ValueError):
                package(self.dist)
            self.assertEqual(self.archive.read_bytes(), original)


if __name__ == "__main__":
    unittest.main()
