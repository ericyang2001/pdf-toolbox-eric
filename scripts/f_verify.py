"""Offline V1.0.0 candidate pin and reproducible ZIP, never deploys."""
from pathlib import Path
from zipfile import ZipFile
import json
import re
import stat
import sys
from e7_verify import ROOT, digest, require, package

PIN = "4ff914fbf34dbbff3b702d8670b82497701c9c71ab390434fca213b8b70e4f40"
COUNT = 254
EPOCH = 1798462800
STAMP = (2026, 12, 28, 0, 0, 0)
ZIP_PIN = "1c63af28cfe41807338fdc863345574a41cef937900016203d7f19baaef3d04d"

def verify(folder):
    require(stat.S_ISDIR(folder.lstat().st_mode), "invalid dist")
    files = {}
    for path in folder.rglob("*"):
        mode = path.lstat().st_mode
        if stat.S_ISDIR(mode):
            continue
        require(stat.S_ISREG(mode), "non-regular entry")
        name = path.relative_to(folder).as_posix()
        require(re.fullmatch(r"[A-Za-z0-9@._/-]+", name) and all(s not in ("", ".", "..") for s in name.split("/")), "unsafe path")
        require(path.stat().st_size <= 25 * 1024 * 1024, "asset exceeds Direct Upload per-file limit")
        files[name] = path.read_bytes()
    require(len(files) == COUNT and "asset-manifest.json" in files, "unexpected count")
    require(digest(files["asset-manifest.json"]) == PIN, "manifest mismatch")
    rows = json.loads(files["asset-manifest.json"])
    require(isinstance(rows,list) and len(rows) == COUNT-1, "invalid manifest length")
    names = [row["path"] for row in rows]
    require(len(set(names)) == len(names) and set(files) == {"asset-manifest.json"} | set(names), "unexpected paths")
    for row in rows:
        require(set(row) == {"path","bytes","sha256"}, "manifest record shape")
        data = files[row["path"]]
        require(len(data) == row["bytes"] and digest(data) == row["sha256"], row["path"])
    require(files["_headers"] == (ROOT/"config/isolated-pages.headers").read_bytes(), "headers")
    require(b"1.0.0" in files["index.html"] and b"__APP_VERSION__" not in files["index.html"],"version")
    require(files["copyright.txt"] == (ROOT/"COPYRIGHT.md").read_bytes(),"copyright")
    require(files["vendor/licenses/pako/ZLIB-NOTICE.txt"] == (ROOT/"docs/F/pako-zlib-notice.txt").read_bytes(),"Zlib")
    require(files["vendor/licenses/pdf-lib/BUNDLED-APACHE-NOTICE.txt"] == (ROOT/"docs/F/pdf-lib-bundled-apache-notice.txt").read_bytes(),"bundled Apache")
    require(files["vendor/licenses/pdf-lib/APACHE-LICENSE.txt"] == files["vendor/licenses/pdfjs/LICENSE"],"Apache text")
    expected_notices = {name for name in files if name.startswith("vendor/") and re.match(r"^(license|copyright|notice|readme|zlib-notice|bundled-apache-notice|apache-license)",name.rsplit("/",1)[-1],re.I)} - {"vendor/licenses/NOTICE.txt"}
    got_notices = {line for line in files["vendor/licenses/NOTICE.txt"].decode().splitlines() if line.startswith("vendor/")}
    require(expected_notices == got_notices and len(got_notices)==32,"incomplete notice index")
    print("PASS",len(files),"files",sum(map(len,files.values())),"bytes; max",max(map(len,files.values())), "manifest",PIN)
    return files

def check_zip(files, target, expected=None):
    require(stat.S_ISREG(target.lstat().st_mode),"not a regular ZIP")
    require(target.stat().st_size <= 25*1024*1024,"unexpected ZIP size")
    with ZipFile(target) as archive:
        require(archive.namelist() == sorted(files),"ZIP paths")
        for info in archive.infolist():
            require(not info.is_dir() and info.file_size == len(files[info.filename]) and info.date_time == STAMP,"ZIP entry")
            require(archive.read(info) == files[info.filename],"ZIP bytes")
    got=digest(target.read_bytes())
    if expected:
        require(got==expected,"ZIP pin mismatch")
    print("PASS ZIP",target.name,got)
    return got

def main():
    require(sys.argv[1:] in ([],["--zip"]),"usage: f_verify.py [--zip]")
    files=verify(ROOT/"dist")
    if sys.argv[1:]:
        target=ROOT/".tmp/PDF-Tool-Box-V1.0.0-candidate.zip"
        package(files,target,STAMP)
        check_zip(files,target,ZIP_PIN or None)
if __name__=="__main__":
    main()
