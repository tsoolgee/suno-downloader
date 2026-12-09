"""Build extension + Tampermonkey userscript + zip from src/.

python build.py  ->  extension/   (load in chrome://extensions)
                     userscript/suno-downloader.user.js
                     dist/suno-downloader-extension.zip
"""
import json, shutil, struct, zipfile, zlib
from pathlib import Path

ROOT = Path(__file__).parent
SRC  = ROOT / "src"
EXT  = ROOT / "extension"

BUNDLE = [
    "vendor/lame.min.js",
    "capture.js",
    "mp3.js",
    "ui.js",
    "main.js",
]


def read(name):
    return (SRC / name).read_text(encoding="utf-8").strip() + "\n"


def bundle(version):
    body = "\n".join(read(n) for n in BUNDLE)
    indented = "\n".join(("  " + ln) if ln.strip() else "" for ln in body.splitlines())
    return (
        f"(() => {{\n  'use strict';\n"
        f"  if (window.__tsSunoDl) return;\n  window.__tsSunoDl = true;\n\n"
        f"{indented}\n}})();\n"
    )


# --- Icons: green circle on transparent background ---
def make_icon(size):
    rows = []
    cx, cy, r = size / 2, size / 2, size * 0.42
    ar = size * 0.15  # arrow size
    for y in range(size):
        row = b"\x00"
        for x in range(size):
            dx, dy = x - cx + 0.5, y - cy + 0.5
            in_circle = dx * dx + dy * dy <= r * r
            # white down-arrow inside circle
            in_arrow = False
            if in_circle:
                ax, ay = dx / ar, (dy + ar * 0.15) / ar
                in_arrow = (-0.3 <= ax <= 0.3 and -0.7 <= ay <= 0.3) or \
                           (-0.7 <= ax <= 0.7 and 0.0 <= ay <= 0.7 and abs(ax) <= 0.7 - ay)
            if in_arrow:
                row += b"\xff\xff\xff\xff"
            elif in_circle:
                row += b"\x16\xa3\x4a\xff"
            else:
                row += b"\x00\x00\x00\x00"
        rows.append(row)
    raw = b"".join(rows)

    def chunk(tag, data):
        c = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", c)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", ihdr)
            + chunk(b"IDAT", zlib.compress(raw, 9))
            + chunk(b"IEND", b""))


def build_extension(version):
    if EXT.exists():
        shutil.rmtree(EXT)
    EXT.mkdir()
    shutil.copy(SRC / "manifest.json", EXT / "manifest.json")
    icons = EXT / "icons"
    icons.mkdir()
    for sz in (16, 48, 128):
        (icons / f"icon{sz}.png").write_bytes(make_icon(sz))
    note = "// built by build.py from src/ – do not edit\n"
    (EXT / "main.js").write_text(note + bundle(version), encoding="utf-8")
    return EXT


def build_userscript(version):
    header = f"""// ==UserScript==
// @name         Suno Downloader
// @author       TSOOLGEE.UK
// @homepageURL  https://github.com/tsoolgee/suno-downloader
// @downloadURL  https://raw.githubusercontent.com/tsoolgee/suno-downloader/main/userscript/suno-downloader.user.js
// @updateURL    https://raw.githubusercontent.com/tsoolgee/suno-downloader/main/userscript/suno-downloader.user.js
// @namespace    https://github.com/tsoolgee/suno-downloader
// @version      {version}
// @description  M4A / MP3 download button for Suno songs
// @match        *://suno.com/*
// @match        *://*.suno.com/*
// @run-at       document-start
// @grant        none
// @noframes
// ==/UserScript==

// built by build.py from src/ – do not edit
"""
    out = ROOT / "userscript" / "suno-downloader.user.js"
    out.parent.mkdir(exist_ok=True)
    out.write_text(header + bundle(version), encoding="utf-8")
    return out


def build_zip():
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    out = dist / "suno-downloader-extension.zip"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(EXT.rglob("*")):
            if f.is_file():
                z.write(f, "suno-downloader/" + f.relative_to(EXT).as_posix())
    return out


if __name__ == "__main__":
    version = json.loads(read("manifest.json"))["version"]
    print(build_extension(version))
    print(build_userscript(version))
    print(build_zip())
