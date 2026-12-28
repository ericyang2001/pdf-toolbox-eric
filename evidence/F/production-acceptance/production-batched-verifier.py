"""F8 production-only, fixed V1 candidate; no network by default, no retry.
First verify exact manifest, then bounded batches, at most 4 requests in flight.
No deployments, no test origin requests.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from f_live_verify import sequence, getter_for, expected_headers, check_asset
from f_verify import ROOT, COUNT, verify, require

def run(files, getter):
    policies=expected_headers(files)
    require(len(policies)==7, "expected seven policies")
    pairs=sequence(files)
    path,data=pairs[0]
    require(path=="/asset-manifest.json","manifest first")
    check_asset(path,data,policies,getter)
    for i in range(1,len(pairs),4):
        batch=pairs[i:i+4]
        with ThreadPoolExecutor(max_workers=4) as pool:
            pending=[pool.submit(getter,path,len(data)) for path,data in batch]
            for (path,data),future in zip(batch,pending):
                response=future.result()
                check_asset(path,data,policies,lambda p,n,response=response: response)
    status,_,body=getter("/_headers",max(65536,len(files["index.html"])))
    require(files["_headers"] not in body,"platform header instructions exposed")
    require(status==404 or (status==200 and body==files["index.html"]),"unexpected _headers response")
    print("PASS _headers not publicly served as raw content, HTTP",status,flush=True)
    print(f"PASS {COUNT-1}/{COUNT-1} public assets, all seven policies, _headers separate",flush=True)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--verify-production-site",action="store_true")
    args=p.parse_args()
    require(args.verify_production_site,"no network without --verify-production-site")
    files=verify(ROOT/"dist")
    run(files,getter_for("production",files))

if __name__=="__main__":
    main()
