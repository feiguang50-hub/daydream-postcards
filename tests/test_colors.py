"""Prove that the MIT-only build needs neither Node, artwork nor a previous release."""
import hashlib
import json
import shutil
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile


class ColorsOnlyTest(unittest.TestCase):
    def test_build_without_art(self):
        root = Path(__file__).resolve().parents[1]
        with TemporaryDirectory() as tmp:
            checkout = Path(tmp) / "clean checkout"
            for item in ("package.json", "LICENSE", "src/palettes.json",
                         "scripts/colors.py", "scripts/package.py", "scripts/audit.py"):
                dest = checkout / item
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(root / item, dest)
            cmd = [sys.executable, "-B", str(checkout / "scripts/package.py"), "--colors-only"]
            archive = checkout / "dist/daydream-colors.zip"
            for run in range(2):
                subprocess.run(cmd, cwd=tmp, check=True, capture_output=True)
                digest = hashlib.sha256(archive.read_bytes()).hexdigest()
                if not run:
                    expected = digest
                self.assertEqual(digest, expected)
                sums = (checkout / "dist/SHA256SUMS").read_text("ascii")
                self.assertEqual(sums, f"{digest}  daydream-colors.zip\n")
            palettes = json.loads((checkout / "src/palettes.json").read_text(encoding="utf8"))
            with ZipFile(archive) as package:
                names = package.namelist()
                self.assertEqual(len(names), 6)
                self.assertTrue(all(n.endswith((".json", ".md")) for n in names))
                self.assertEqual(package.read("daydream-colors/LICENSE.md"),
                                 (checkout / "LICENSE").read_bytes())
                for key, colors in palettes.items():
                    theme = json.loads(package.read(f"daydream-colors/themes/daydream-colors-{key}.json"))
                    self.assertEqual(set(theme), {"mode", "id", "label", "seeds", "syntax"})
                    for field in ("mode", "seeds", "syntax"):
                        self.assertEqual(theme[field], colors[field])
