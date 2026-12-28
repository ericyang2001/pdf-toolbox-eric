"""Fixed-host E8 live verifier. Requires a separately authorized E8 deployment."""
import argparse
from pathlib import Path
from e7_live_verify import run, http_get
from e8_verify import ROOT, verify


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--verify-test-site", action="store_true")
    p.add_argument("--resume-from-log")
    args = p.parse_args()
    if not args.verify_test_site:
        p.error("no network request without --verify-test-site")
    files = verify(ROOT / "dist")
    prior = Path(args.resume_from_log).read_text() if args.resume_from_log else None
    run(files, http_get, prior)


if __name__ == "__main__":
    main()
