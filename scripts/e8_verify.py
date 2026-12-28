"""Offline fixed verification for the E8 layout candidate (v0.5.1)."""
import sys
from e7_verify import ROOT, package, require, verify as verify_pinned

PIN = "d78fb2f22552a7e4118aac33cc5b30daa8aa6993fe20847b5ad1cfd69053c6c1"


def verify(folder):
    return verify_pinned(folder, pin=PIN)


if __name__ == "__main__":
    require(sys.argv[1:] in ([], ["--zip"]), "usage: e8_verify.py [--zip]")
    files = verify(ROOT / "dist")
    if sys.argv[1:]:
        package(files, ROOT / ".tmp/e8-layout-test.zip", (2026, 12, 28, 0, 0, 0))
