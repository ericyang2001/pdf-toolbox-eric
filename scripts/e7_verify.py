"""Offline check of the pinned E candidate. Optional reproducible ZIP, no upload."""
import hashlib
import json
from pathlib import Path
import stat
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

PIN = '07f6d76e2dadb6d0caeb34f6379c3f239b0e31761b2fb94dd231474dd182c8f9'
ROOT = Path(__file__).resolve().parents[1]


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def verify(folder, *, pin=PIN):
    require(stat.S_ISDIR(folder.lstat().st_mode), 'invalid dist')
    files = {}
    for path in folder.rglob('*'):
        mode = path.lstat().st_mode
        if stat.S_ISDIR(mode):
            continue
        require(stat.S_ISREG(mode), 'non-regular entry')
        files[path.relative_to(folder).as_posix()] = path.read_bytes()
    name = 'asset-manifest.json'
    require(digest(files[name]) == pin, 'manifest mismatch')
    rows = json.loads(files[name])
    require(len(rows) == 248 and len(files) == 249, 'unexpected count')
    require(set(files) == {name} | {r['path'] for r in rows}, 'unexpected paths')
    for row in rows:
        data = files[row['path']]
        require(len(data) == row['bytes'] and digest(data) == row['sha256'], row['path'])
    require(files['_headers'] == (ROOT/'config/isolated-pages.headers').read_bytes(), 'headers')
    print('Verified', len(files), 'files,', sum(map(len, files.values())), 'bytes')
    return files


def package(files, target=None, stamp=(2026, 12, 27, 12, 0, 0)):
    target = target or ROOT/'.tmp/e7-test.zip'
    target.parent.mkdir(exist_ok=True)
    with ZipFile(target, 'x') as archive:
        for name in sorted(files):
            archive.writestr(ZipInfo(name, stamp), files[name], ZIP_DEFLATED, 9)
    with ZipFile(target) as archive:
        require(archive.namelist() == sorted(files), 'ZIP paths')
        for name, data in files.items():
            require(archive.read(name) == data, 'ZIP content')
    print(digest(target.read_bytes()), target.name)


if __name__ == '__main__':
    require(sys.argv[1:] in ([], ['--zip']), 'usage: e7_verify.py [--zip]')
    candidate = verify(ROOT/'dist')
    if sys.argv[1:]:
        package(candidate)
