#!/usr/bin/env python3
"""End-to-end verification of Orsay Smart Hub Sync Server, widgetlist.xml, .zip SHA-256 & Backup API."""

import hashlib
import http.client
import json
import sys
import threading
import xml.etree.ElementTree as ET
from http.server import HTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from build_orsay_package import build_package
from orsay_sync_server import OrsaySyncAndBridgeHandler


def run_e2e_sync_check() -> None:
    manifest = build_package(server_ip="127.0.0.1")
    srv = HTTPServer(("127.0.0.1", 0), OrsaySyncAndBridgeHandler)
    port = srv.server_address[1]
    thread = threading.Thread(target=srv.serve_forever, daemon=True)
    thread.start()

    try:
        conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)

        # 1. Verify /widgetlist.xml
        conn.request("GET", "/widgetlist.xml", headers={"Host": f"127.0.0.1:{port}"})
        resp = conn.getresponse()
        assert resp.status == 200, f"Expected 200 for widgetlist.xml, got {resp.status}"
        xml_text = resp.read().decode("utf-8")
        root = ET.fromstring(xml_text)
        comp = root.find("./list/widget/compression")
        dl = root.find("./list/widget/download")
        assert comp is not None and int(comp.attrib["size"]) > 10000
        zip_size_expected = int(comp.attrib["size"])
        assert dl is not None and dl.text.endswith(".zip")

        # 2. Verify /manifest.json & zip download SHA-256 match
        conn.request("GET", "/manifest.json")
        m_resp = conn.getresponse()
        assert m_resp.status == 200
        m_json = json.loads(m_resp.read().decode("utf-8"))

        conn.request("GET", f"/{m_json['packageFileName']}")
        z_resp = conn.getresponse()
        assert z_resp.status == 200
        zip_bytes = z_resp.read()
        assert len(zip_bytes) == zip_size_expected, "Downloaded zip size must match widgetlist.xml compression size"
        actual_sha256 = hashlib.sha256(zip_bytes).hexdigest()
        assert actual_sha256 == m_json["sha256"], "Downloaded zip SHA-256 must match manifest.json"

        # 3. Verify POST /api/backup/upload
        sample_backup = json.dumps({"product": "NEXUS_TV_BACKUP", "targetModel": "UE40ES7507U", "state": {}}).encode("utf-8")
        conn.request("POST", "/api/backup/upload", body=sample_backup, headers={"Content-Type": "application/json"})
        b_resp = conn.getresponse()
        assert b_resp.status == 200
        assert json.loads(b_resp.read().decode("utf-8")).get("ok") is True

        print(f"[PASS] E2E Sync & Backup Server verified on port {port}: ZIP={len(zip_bytes)} bytes, SHA256={actual_sha256[:16]}...")
    finally:
        srv.shutdown()


if __name__ == "__main__":
    run_e2e_sync_check()
