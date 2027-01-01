"""Pinned offline V1 WebP maintenance candidate; no network or deploy."""
from pathlib import Path
import sys
import f_verify as original
MANIFEST_PIN = "ef79c7ca48df48e9c383344d54fad9e646b8c70805ac5c5b428ad78351913292"
ZIP_PIN = "5fca0976f17a7181197043b3ab942fa5a9d37e2702b96f5d7a0ce4bf30bd2ef4"
LOCK_PIN = "056235544e413ffe1725c7560d0ae22d8f8f9b00e3f1d6d24d32f54e746b8d03"
SOURCE_DATE_EPOCH = 1798766400  # 2027-01-01 Taipei build date
STAMP = (2027, 1, 1, 0, 0, 0)

def main():
    if len(sys.argv) not in (1, 2):
        raise SystemExit("usage: python3 scripts/v1_webp_maintenance_verify.py [existing-zip]")
    original.PIN=MANIFEST_PIN
    original.STAMP=STAMP
    original.require(original.digest((original.ROOT/"package-lock.json").read_bytes())==LOCK_PIN,"lock mismatch")
    files=original.verify(original.ROOT/"dist")
    if len(sys.argv)==2:
        original.check_zip(files,Path(sys.argv[1]),ZIP_PIN)

if __name__=="__main__":
    main()
