#!/usr/bin/env python3
"""
NEXUS TV — Official Samsung Orsay SDK 3.5 Widget Packager
Generates:
  1. Valid PNG Smart Hub icons in nexus-tv/assets/icons/
  2. NexusTV_1.0.0_Europe.zip (authentic flat widget root required by Orsay Smart Hub Sync)
  3. widgetlist.xml (for Samsung Smart Hub 'develop' Port-80 User Application Sync)
  4. manifest.json (with exact byte size, SHA-256 & CRC32 for NEXUS TV Installer & Update Manager)
"""

import binascii
import hashlib
import json
import os
import struct
import zipfile
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
WIDGET_SRC = ROOT_DIR / "nexus-tv"
DIST_DIR = ROOT_DIR / "tools" / "dist"


def make_solid_brand_png(width: int, height: int) -> bytes:
    """Generates a tiny valid RGB PNG icon with a crisp cyan 'N' monogram (~400 bytes, zero external deps)."""
    raw_rows = bytearray()
    for y in range(height):
        raw_rows.append(0)  # Filter type 0 (None)
        for x in range(width):
            border = x < 3 or x >= width - 3 or y < 3 or y >= height - 3
            # Draw geometric 'N' in the center
            nx0, nx1 = int(width * 0.26), int(width * 0.74)
            ny0, ny1 = int(height * 0.22), int(height * 0.78)
            stroke = max(4, width // 11)
            in_left = nx0 <= x < nx0 + stroke and ny0 <= y <= ny1
            in_right = nx1 - stroke < x <= nx1 and ny0 <= y <= ny1
            diag_x = nx0 + int(((y - ny0) / max(1, (ny1 - ny0))) * (nx1 - nx0 - stroke))
            in_diag = ny0 <= y <= ny1 and diag_x <= x < diag_x + stroke

            if border or in_left or in_right or in_diag:
                raw_rows.extend((6, 182, 212))   # NEXUS Cyan #06b6d4
            else:
                raw_rows.extend((11, 17, 28))    # Deep Slate #0b111c

    import zlib

    def png_chunk(chunk_type: bytes, data: bytes) -> bytes:
        crc = binascii.crc32(chunk_type + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    idat = zlib.compress(bytes(raw_rows), level=9)
    return (
        b"\x89PNG\r\n\x1a\n"
        + png_chunk(b"IHDR", ihdr)
        + png_chunk(b"IDAT", idat)
        + png_chunk(b"IEND", b"")
    )


def ensure_icons() -> None:
    icons_dir = WIDGET_SRC / "assets" / "icons"
    icons_dir.mkdir(parents=True, exist_ok=True)
    specs = [
        ("icon_115.png", 115, 95),
        ("icon_106.png", 106, 87),
        ("icon_95.png", 95, 78),
        ("icon_85.png", 85, 70),
    ]
    for name, w, h in specs:
        (icons_dir / name).write_bytes(make_solid_brand_png(w, h))


def build_package(server_ip: str = "192.168.1.100") -> dict:
    ensure_icons()
    DIST_DIR.mkdir(parents=True, exist_ok=True)

    zip_name = "NexusTV_1.0.0_Europe.zip"
    zip_path = DIST_DIR / zip_name

    # Orsay Smart Hub requires config.xml and index.html directly at the root of the .zip!
    # Use deterministic ZipInfo metadata so builds produce reproducible SHA-256 checksums.
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for file_path in sorted(WIDGET_SRC.rglob("*")):
            if file_path.is_file():
                rel = file_path.relative_to(WIDGET_SRC).as_posix()
                zi = zipfile.ZipInfo(filename=rel, date_time=(2026, 11, 28, 0, 0, 0))
                zi.compress_type = zipfile.ZIP_DEFLATED
                zi.external_attr = 0o644 << 16
                zf.writestr(zi, file_path.read_bytes())

    zip_bytes = zip_path.read_bytes()
    size_bytes = len(zip_bytes)
    sha256_hex = hashlib.sha256(zip_bytes).hexdigest()
    crc32_hex = format(binascii.crc32(zip_bytes) & 0xFFFFFFFF, "08x")

    widgetlist_xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<rsp stat="ok">
    <list>
        <widget id="NexusTV">
            <title>NEXUS TV</title>
            <compression size="{size_bytes}" type="zip"/>
            <description>Lightweight Smart TV Environment for Samsung UE40ES7507U (Orsay)</description>
            <download>http://{server_ip}/{zip_name}</download>
        </widget>
    </list>
</rsp>
"""
    (DIST_DIR / "widgetlist.xml").write_text(widgetlist_xml, encoding="utf-8")

    manifest = {
        "widgetId": "NexusTV",
        "name": "NEXUS TV",
        "version": "1.0.0",
        "targetPlatform": "Samsung-Orsay",
        "targetModel": "UE40ES7507U",
        "compatibleFirmwareBranch": "T-ECPDEUC",
        "packageFileName": zip_name,
        "sizeBytes": size_bytes,
        "sha256": sha256_hex,
        "crc32": crc32_hex,
        "buildDate": "2026-11-28",
        "requiresPort80SmartHubSync": True,
    }
    (DIST_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    return manifest


if __name__ == "__main__":
    info = build_package()
    print(json.dumps(info, indent=2))
