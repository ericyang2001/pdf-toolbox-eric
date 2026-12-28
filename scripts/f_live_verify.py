"""Fixed V1 candidate GET-only verification. No network by default.
Run only AFTER separate explicit owner approval and observed completed deployment to the corresponding exact project.
"""
import argparse
from urllib.parse import quote,urlsplit
from urllib.request import Request,build_opener
from urllib.error import HTTPError
from e7_live_verify import NoRedirect, expected_headers, check_asset
from f_verify import ROOT, COUNT, verify,require

ORIGINS={"test":"https://pdf-toolbox-eric-test.pages.dev","production":"https://pdf-toolbox-eric.pages.dev"}
USER_AGENT="PDFToolBox-F-AssetVerifier/1.0.0"

def sequence(files):
    pairs=[("/asset-manifest.json",files["asset-manifest.json"])]
    for name,data in sorted(files.items()):
        if name not in ("_headers","asset-manifest.json"):
            pairs.append(("/" if name=="index.html" else "/"+quote(name,safe="/@-._~"),data))
    require(len(pairs)==COUNT-1 and len({path for path,_ in pairs})==COUNT-1,"public asset count")
    return pairs

def getter_for(environment,files):
    require(environment in ORIGINS,"unknown target")
    origin=ORIGINS[environment]
    bounds={path:len(data) for path,data in sequence(files)}
    bounds["/_headers"]=max(65536,len(files["index.html"]))
    def get(path,maximum):
        require(path in bounds and maximum==bounds[path],"non-pinned path or bound")
        url=origin+path
        parsed=urlsplit(url)
        require(parsed.scheme=="https" and parsed.netloc==urlsplit(origin).netloc and not parsed.query and not parsed.fragment,"origin mismatch")
        req=Request(url,method="GET",headers={"User-Agent":USER_AGENT,"Accept-Encoding":"identity","Cache-Control":"no-cache"})
        opener=build_opener(NoRedirect())
        try:
            response=opener.open(req,timeout=45)
        except HTTPError as exc:
            response=exc
        with response:
            require(response.geturl()==url and response.status in (200,404),"unexpected response")
            length=response.headers.get_all("Content-Length") or []
            require(len(length)<=1 and (not length or length[0].isdigit() and int(length[0])<=maximum),"invalid response length")
            require((response.headers.get_all("Content-Encoding") or []) in ([],["identity"]),"unexpected content encoding")
            body=response.read(maximum+1)
            require(len(body)<=maximum,"oversize response")
            return response.status,response.headers,body
    return get

def run(files,getter):
    policies=expected_headers(files)
    require(len(policies)==7,"expected seven policies")
    pairs=sequence(files)
    for path,data in pairs:
        check_asset(path,data,policies,getter)
    status,_,body=getter("/_headers",max(65536,len(files["index.html"])))
    require(files["_headers"] not in body,"platform header instructions exposed")
    require(status==404 or (status==200 and body==files["index.html"]),"unexpected _headers response")
    print("PASS",len(pairs),"public assets, _headers separate, all seven policies")

def main():
    p=argparse.ArgumentParser(description=__doc__)
    group=p.add_mutually_exclusive_group(required=True)
    group.add_argument("--verify-test-site",action="store_true")
    group.add_argument("--verify-production-site",action="store_true")
    args=p.parse_args()
    files=verify(ROOT/"dist")
    run(files,getter_for("test" if args.verify_test_site else "production",files))
if __name__=="__main__":
    main()
