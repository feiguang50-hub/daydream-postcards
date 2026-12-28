"""Build the release ZIP, or verify existing release files with --verify."""

import argparse
import hashlib
import re
import sys
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import BadZipFile, ZipFile, ZipInfo, ZIP_DEFLATED

if __package__:
    from .colors import color_files
    from .audit import DIST, NAME, audit, check, read_local
else:
    from colors import color_files
    from audit import DIST, NAME, audit, check, read_local


ZIP_DATE = (1980, 1, 1, 0, 0, 0)


def write_file(path, data):
    """Keep the previous release intact if writing its replacement fails."""
    path = Path(path)
    temp = NamedTemporaryFile(dir=path.parent, delete=False)
    staging = Path(temp.name)
    try:
        with temp:
            temp.write(data)
        staging.replace(path)
    finally:
        staging.unlink(missing_ok=True)


def verify_zip(data, files):
    with ZipFile(BytesIO(data)) as archive:
        check(archive.namelist() == sorted(files), "unexpected ZIP entries or ordering")
        for entry in archive.infolist():
            check(entry.date_time == ZIP_DATE and entry.external_attr == (0o100644 << 16)
                  and entry.compress_type == ZIP_DEFLATED, f"bad ZIP metadata: {entry.filename}")
            expected = files[entry.filename]
            # Reading also validates the CRC. Bound the size before decompressing.
            check(entry.file_size == len(expected) and archive.read(entry) == expected,
                  f"ZIP differs from source: {entry.filename}")


def write_zip(path, files):
    """Write sorted {archive_path: bytes} entries with normalized metadata."""
    buffer = BytesIO()
    with ZipFile(buffer, "w") as archive:
        for name, data in sorted(files.items()):
            check(all(re.fullmatch(r"[A-Za-z0-9_-][A-Za-z0-9_.-]*", part)
                      and not part.endswith(".") for part in name.split("/")),
                  f"unsafe archive path: {name}")
            entry = ZipInfo(name, ZIP_DATE)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    data = buffer.getvalue()
    verify_zip(data, files)
    write_file(path, data)


def checksum(filename, data):
    return f"{hashlib.sha256(data).hexdigest()}  {filename}\n".encode("ascii")


def colors_only(dist=DIST):
    dist.mkdir(parents=True, exist_ok=True)
    target = dist / "daydream-colors.zip"
    write_zip(target, color_files())
    sums = dist / "SHA256SUMS"
    lines = sums.read_bytes().splitlines(keepends=True) if sums.exists() else []
    body = b"".join(line for line in lines if not line.rstrip().endswith(b"  daydream-colors.zip"))
    write_file(sums, body + checksum(target.name, target.read_bytes()))


def package(dist=DIST, *, verify_only=False):
    dist = Path(dist).absolute()
    plugin, html = audit(dist)
    archives = {
        f"{NAME}.zip": {f"{NAME}/{name}": data for name, data in plugin.items()},
        "daydream-colors.zip": color_files(),
    }
    expected = checksum("index.html", html)
    for filename, files in archives.items():
        path = dist / filename
        if not verify_only:
            write_zip(path, files)
        data = read_local(path, 10 * 1024 * 1024)
        verify_zip(data, files)
        expected += checksum(filename, data)
    sums = dist / "SHA256SUMS"
    if not verify_only:
        write_file(sums, expected)
    check(read_local(sums, 4096) == expected, "SHA256SUMS does not match the release files")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--verify", action="store_true", help="verify both archives without writing")
    mode.add_argument("--colors-only", action="store_true", help="build the MIT-only palette pack")
    args = parser.parse_args()
    try:
        if args.colors_only:
            colors_only()
            print("Built daydream-colors.zip")
        else:
            package(verify_only=args.verify)
            print("Verified both plugins, index.html and SHA256SUMS.")
    except (OSError, ValueError, BadZipFile) as exc:
        sys.exit(f"FAIL: {exc}")
