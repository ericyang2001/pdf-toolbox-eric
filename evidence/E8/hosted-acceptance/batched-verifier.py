"""Checkpoint continuation. Same pinned GET, exact per-file checks, no retries.
At most four requests in flight, no subsequent batch on any failure.
The original sequential verifier's completed, ordered prefix is validated first.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import sys
ROOT = Path(__file__).resolve().parents[3] if Path(__file__).resolve().parent.name == 'hosted-acceptance' else Path.cwd()
sys.path.insert(0,str(ROOT/'scripts'))
from e8_verify import verify
from e7_live_verify import asset_sequence, check_asset, expected_headers, http_get, require, validated_prefix


def run(files, prior_log, getter):
    expected=asset_sequence(files)
    start=validated_prefix(files,prior_log)
    policy=expected_headers(files)
    print(f'CONFIRMED previous checkpoint {start}/248; bounded batches of 4',flush=True)
    check_asset('/asset-manifest.json',files['asset-manifest.json'],policy,getter)
    for i in range(start,len(expected),4):
        batch=expected[i:i+4]
        with ThreadPoolExecutor(max_workers=4) as pool:
            # Submit only this bounded batch. Fetch each remaining path once.
            queued=[pool.submit(getter,path,len(data)) for path,data in batch]
            for (path,data),future in zip(batch,queued):
                received=future.result()
                check_asset(path,data,policy,lambda p,n, received=received: received)
    status,_,body=getter('/_headers',max(65536,len(files['index.html'])))
    require(files['_headers'] not in body,'platform _headers content exposed')
    require(status==404 or (status==200 and body==files['index.html']),'unexpected platform _headers response')
    print(f'PASS _headers not served as raw content (HTTP {status})',flush=True)
    print('PASS 248/248 public assets; _headers separate',flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--verify-test-site',action='store_true')
    p.add_argument('--resume-from-log',required=True,type=Path)
    a=p.parse_args()
    if not a.verify_test_site: p.error('no network request without --verify-test-site')
    run(verify(ROOT/'dist'),a.resume_from_log.read_text(),http_get)
