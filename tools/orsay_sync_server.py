#!/usr/bin/env python3
"""
NEXUS TV — Dual-Port Local Server for Samsung UE40ES7507U:
  1. Port 80 (Smart Hub 'develop' App Sync): dynamically serves /widgetlist.xml with the host's real LAN IP
     and streams /NexusTV_1.0.0_Europe.zip to the TV.
  2. Port 8787 (NEXUS LAN Bridge & Backup Companion):
     - Bridges HTTP requests from Orsay WebKit 534.7 (TLS 1.0) to modern HTTPS TLS 1.3 endpoints
       (official YouTube Data API v3, HTTPS M3U8/XMLTV).
     - Receives & stores configuration backups from NEXUS TV (/api/backup/upload).
"""

import argparse
import json
import os
import socket
import threading
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

from build_orsay_package import DIST_DIR, build_package

BACKUPS_DIR = DIST_DIR / "backups"


def detect_lan_ip() -> str:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


class OrsaySyncAndBridgeHandler(BaseHTTPRequestHandler):
    youtube_api_key = os.environ.get("YOUTUBE_API_KEY", "") if "os" in globals() else ""

    def _send_bytes(self, status: int, content_type: str, data: bytes) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self) -> None:
        self._send_bytes(200, "text/plain", b"OK")

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        host_header = self.headers.get("Host", detect_lan_ip()).split(":")[0]

        if parsed.path == "/widgetlist.xml":
            manifest = build_package(server_ip=host_header)
            xml_bytes = (DIST_DIR / "widgetlist.xml").read_bytes()
            print(f"[SYNC] TV requested /widgetlist.xml -> serving {manifest['packageFileName']} ({manifest['sizeBytes']} B)")
            self._send_bytes(200, "text/xml; charset=utf-8", xml_bytes)
            return

        if parsed.path.endswith(".zip"):
            zip_file = DIST_DIR / Path(parsed.path).name
            if zip_file.exists():
                print(f"[SYNC] TV downloading widget archive: {zip_file.name}")
                self._send_bytes(200, "application/zip", zip_file.read_bytes())
                return

        if parsed.path == "/manifest.json":
            if not (DIST_DIR / "manifest.json").exists():
                build_package(server_ip=host_header)
            self._send_bytes(200, "application/json; charset=utf-8", (DIST_DIR / "manifest.json").read_bytes())
            return

        if parsed.path == "/api/youtube/search":
            qs = urllib.parse.parse_qs(parsed.query)
            q = qs.get("q", ["documentary"])[0]
            api_key = qs.get("key", [""])[0] or getattr(self.server, "youtube_api_key", "")
            if not api_key:
                err = json.dumps({"error": "No YouTube Data API v3 key configured on bridge"}).encode("utf-8")
                self._send_bytes(400, "application/json; charset=utf-8", err)
                return
            yt_url = (
                "https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=12&q="
                + urllib.parse.quote(q)
                + "&key="
                + urllib.parse.quote(api_key)
            )
            try:
                with urllib.request.urlopen(yt_url, timeout=8) as resp:
                    self._send_bytes(200, "application/json; charset=utf-8", resp.read())
            except Exception as exc:
                self._send_bytes(502, "application/json; charset=utf-8", json.dumps({"error": str(exc)}).encode("utf-8"))
            return

        self._send_bytes(404, "text/plain; charset=utf-8", b"NEXUS TV Sync/Bridge: Not Found")

    def do_POST(self) -> None:
        if self.path == "/api/backup/upload":
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length)
            BACKUPS_DIR.mkdir(parents=True, exist_ok=True)
            out_file = BACKUPS_DIR / "latest_tv_backup.json"
            out_file.write_bytes(raw)
            self._send_bytes(200, "application/json; charset=utf-8", b'{"ok":true}')
            return
        self._send_bytes(404, "text/plain", b"Not Found")


def main() -> None:
    parser = argparse.ArgumentParser(description="NEXUS TV Samsung Orsay Sync & LAN Bridge Server")
    parser.add_argument("--sync-port", type=int, default=80, help="Port for Samsung Smart Hub Sync (must be 80 for TV)")
    parser.add_argument("--bridge-port", type=int, default=8787, help="Port for LAN TLS Bridge & Backup API")
    parser.add_argument("--youtube-key", type=str, default="", help="Optional official Google YouTube Data API v3 key")
    args = parser.parse_args()

    lan_ip = detect_lan_ip()
    manifest = build_package(server_ip=lan_ip)
    print(f"=== NEXUS TV Package Ready: {manifest['packageFileName']} ({manifest['sizeBytes']} bytes, SHA256={manifest['sha256'][:16]}...) ===")
    print(f"Host LAN IP: {lan_ip}")

    bridge_srv = HTTPServer(("0.0.0.0", args.bridge_port), OrsaySyncAndBridgeHandler)
    bridge_srv.youtube_api_key = args.youtube_key
    threading.Thread(target=bridge_srv.serve_forever, daemon=True).start()
    print(f"[OK] NEXUS LAN Bridge & Backup Server listening on http://{lan_ip}:{args.bridge_port}")

    try:
        sync_srv = HTTPServer(("0.0.0.0", args.sync_port), OrsaySyncAndBridgeHandler)
        print(f"[OK] Samsung Orsay Smart Hub Sync Server listening on http://{lan_ip}:{args.sync_port}/widgetlist.xml")
        print("On Samsung UE40ES7507U: Smart Hub -> Login 'develop' -> IP Setting -> Start App Sync")
        sync_srv.serve_forever()
    except PermissionError:
        print(f"[WARN] Could not bind privileged port {args.sync_port} without Administrator/sudo privileges.")
        print(f"Run as Administrator/sudo for Smart Hub Port-80 Sync, or use bridge port {args.bridge_port} for backups/updates.")
        bridge_srv.serve_forever()


if __name__ == "__main__":
    main()
