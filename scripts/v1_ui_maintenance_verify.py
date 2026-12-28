"""Offline verification of the 2026-12-28 V1 UI maintenance candidate.

Original F release pins remain untouched. No network, upload or deployment.
"""
from pathlib import Path
import sys
import f_verify as original

MANIFEST_PIN = "a158973bdc59a52049c2d7e25d3a542a5c16119d9402eabdba1cd12ff7631ca9"
ZIP_PIN = "b89140253779b3f4b6ff72b12421be846c3b8a564a8c2ec18b82be4b387f1e0a"
LOCK_PIN = "056235544e413ffe1725c7560d0ae22d8f8f9b00e3f1d6d24d32f54e746b8d03"

def main():
    if len(sys.argv) not in (1, 2):
        raise SystemExit("usage: python3 scripts/v1_ui_maintenance_verify.py [existing-zip]")
    original.PIN = MANIFEST_PIN
    original.require(original.digest((original.ROOT / "package-lock.json").read_bytes()) == LOCK_PIN, "lock mismatch")
    files = original.verify(original.ROOT / "dist")
    if len(sys.argv) == 2:
        original.check_zip(files, Path(sys.argv[1]), ZIP_PIN)

if __name__ == "__main__":
    main()
