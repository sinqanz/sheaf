#!/bin/zsh
# Turns the 1024 px icon into every file Tauri needs: PNGs for Linux, icon.icns for macOS, icon.ico for Windows.
#   swift tools/make_icon.swift build/icon.png && tools/make_icons.sh build/icon.png
set -euo pipefail
src=$1
out=src-tauri/icons
mkdir -p $out
sips -z 32 32 $src --out $out/32x32.png >/dev/null
sips -z 128 128 $src --out $out/128x128.png >/dev/null
sips -z 256 256 $src --out $out/128x128@2x.png >/dev/null
sips -z 512 512 $src --out $out/icon.png >/dev/null
set=$(mktemp -d)/icon.iconset
mkdir -p $set
for s in 16 32 128 256 512; do
  sips -z $s $s $src --out $set/icon_${s}x${s}.png >/dev/null
  sips -z $((s*2)) $((s*2)) $src --out $set/icon_${s}x${s}@2x.png >/dev/null
done
iconutil -c icns $set -o $out/icon.icns
# A Windows .ico holding PNGs from 16 to 256 px.
python3 - $src $out/icon.ico <<'PY'
import struct, subprocess, sys, tempfile, os
src, dst = sys.argv[1], sys.argv[2]
sizes = [16, 24, 32, 48, 64, 128, 256]
images = []
for s in sizes:
    path = os.path.join(tempfile.mkdtemp(), f"{s}.png")
    subprocess.run(["sips", "-z", str(s), str(s), src, "--out", path], check=True, capture_output=True)
    images.append(open(path, "rb").read())
header = struct.pack("<HHH", 0, 1, len(sizes))
offset = 6 + 16 * len(sizes)
entries, data = b"", b""
for s, png in zip(sizes, images):
    entries += struct.pack("<BBBBHHII", s % 256, s % 256, 0, 0, 1, 32, len(png), offset + len(data))
    data += png
open(dst, "wb").write(header + entries + data)
PY
echo "✓ icons in $out"
