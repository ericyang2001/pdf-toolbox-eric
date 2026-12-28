"""Offline validation of continuation; no network.
Run after the fixed isolated 0.5.1 dist is built.
"""
from pathlib import Path
import sys,importlib.util,io,contextlib,threading
from email.message import Message
here=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('batch',here/'batched-verifier.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
from e7_live_verify import MIMES,expected_headers,asset_sequence
from e8_verify import verify,ROOT
files=verify(ROOT/'dist');log=(here/'assets-prefix.txt').read_text();seq=dict(asset_sequence(files));n=m.validated_prefix(files,log);names=list(seq)
lock=threading.Lock();seen=[]
def fake(path,maximum):
    with lock: seen.append(path)
    h=Message()
    for k,v in expected_headers(files).items(): h[k]=v
    if path=='/_headers': return 404,h,b''
    key='/index.html' if path=='/' else path
    for suffix,types in MIMES.items():
        if key.endswith(suffix): h['Content-Type']=sorted(types)[0]
    return 200,h,seq[path]
with contextlib.redirect_stdout(io.StringIO()): m.run(files,log,fake)
assert len(seen)==(248-n)+2 and set(seen)=={'/asset-manifest.json','/_headers'}|set(names[n:])
print('PASS complete mock checkpoint, exactly remaining paths, single manifest and header check')
seen.clear()
def bad(path,maximum):
    response=fake(path,maximum)
    if path==names[n]: return response[0],response[1],b'corrupted'
    return response
try:
    with contextlib.redirect_stdout(io.StringIO()): m.run(files,log,bad)
except ValueError as e: assert 'asset mismatch' in str(e)
else: raise AssertionError('must stop')
assert set(seen)<= {'/asset-manifest.json'}|set(names[n:n+4]) and '/_headers' not in seen
print('PASS mock mismatch prevents subsequent batch, no retry')
