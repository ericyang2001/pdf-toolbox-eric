"""Synthetic fixtures only, no network. Tests F pinned package and read-only verifier."""
import contextlib
from email.message import Message
from io import StringIO
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory
from urllib.parse import unquote
from unittest.mock import patch
import sys,unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from f_verify import ROOT, COUNT, verify, check_zip, STAMP, ZIP_PIN, package
from f_live_verify import getter_for, run, expected_headers, sequence, ORIGINS

FILES=verify(ROOT/"dist")
def responder(fault=None):
    calls=[]
    def getter(path, maximum):
        calls.append(path)
        name="index.html" if path=="/" else unquote(path[1:])
        headers=Message()
        for k,v in expected_headers(FILES).items():
            if not(fault=="missing-policy" and path=="/" and k=="Referrer-Policy"):
                headers[k]=v
        if fault=="duplicate-policy" and path=="/":headers["Referrer-Policy"]="no-referrer"
        suffix=Path(name).suffix
        headers["Content-Type"]={".html":"text/html",".mjs":"text/javascript",".js":"text/javascript",".json":"application/json",".wasm":"application/wasm",".css":"text/css",".svg":"image/svg+xml"}.get(suffix,"application/octet-stream")
        if name=="_headers":
            return (200,headers,FILES["_headers"]) if fault=="raw-headers" else (200,headers,FILES["index.html"]) if fault=="fallback" else (404,headers,b"not found")
        if fault=="redirect" and path=="/":return 302,headers,b""
        data=FILES[name]
        if fault=="manifest" and name=="asset-manifest.json":data=b"x"+data[1:]
        if fault=="asset" and path=="/":data=b"x"+data[1:]
        if fault=="mime" and name.endswith(".mjs"):headers.replace_header("Content-Type","text/html")
        return 200,headers,data
    return getter,calls
class Offline(unittest.TestCase):
    def test_pinned_manifest(self):
        self.assertEqual(len(FILES),COUNT)
        for kind in ["changed","missing","extra","symlink","altered-header","notice"]:
            with self.subTest(kind=kind),TemporaryDirectory() as tmp:
                loc=copytree(ROOT/"dist",Path(tmp)/"dist")
                if kind=="changed":(loc/"app.mjs").write_bytes(b"wrong")
                if kind=="missing":(loc/"index.html").unlink()
                if kind=="extra":(loc/"_worker.js").write_bytes(b"wrong")
                if kind=="symlink":(loc/"extra").symlink_to("index.html")
                if kind=="altered-header":(loc/"_headers").write_bytes(b"wrong")
                if kind=="notice":(loc/"vendor/licenses/pako/ZLIB-NOTICE.txt").write_bytes(b"wrong")
                with self.assertRaises(ValueError):verify(loc)
    def test_two_zip_builds(self):
        with TemporaryDirectory() as tmp:
            one,two=Path(tmp)/"one.zip",Path(tmp)/"two.zip"
            package(FILES,one,STAMP);package(FILES,two,STAMP)
            self.assertEqual(check_zip(FILES,one,ZIP_PIN),check_zip(FILES,two,ZIP_PIN))
            self.assertEqual(one.read_bytes(),two.read_bytes())
            with self.assertRaises(FileExistsError): package(FILES,one,STAMP)
    def test_success_and_fallback(self):
        for fault in [None,"fallback"]:
            with self.subTest(fault=fault),contextlib.redirect_stdout(StringIO()):
                get,calls=responder(fault);run(FILES,get)
                self.assertEqual(len(calls),COUNT)
                self.assertEqual(len(set(calls)),COUNT)
                self.assertEqual(calls[0],"/asset-manifest.json")
                self.assertEqual(calls[-1],"/_headers")
    def test_stop_on_fault(self):
        for fault in ["manifest","asset","missing-policy","duplicate-policy","mime","redirect","raw-headers"]:
            with self.subTest(fault=fault),contextlib.redirect_stdout(StringIO()):
                get,calls=responder(fault)
                with self.assertRaises(ValueError):run(FILES,get)
                self.assertEqual(len(calls),len(set(calls)))
                if fault=="manifest":self.assertEqual(calls,["/asset-manifest.json"])
    def test_only_fixed_origin_path_and_bound(self):
        with patch("f_live_verify.build_opener") as op:
            with self.assertRaises(ValueError):getter_for("other",FILES)
            for env in ORIGINS:
                get=getter_for(env,FILES)
                for path in ["//example.com/","/../index.html","/x","/?x=1","/#x"]:
                    with self.assertRaises(ValueError):get(path,2)
                with self.assertRaises(ValueError): get("/",0)
            op.assert_not_called()
    def test_exact_get_and_transport_fault(self):
        class Fake:
            def __init__(self,url,status=200,body=b"ok"):
                self.u,self.status,self.body=url,status,body;self.headers=Message()
            def geturl(self):return self.u
            def __enter__(self):return self
            def __exit__(self,*a):return False
            def read(self,n):return self.body[:n]
        path,data=sequence(FILES)[0]
        for env,origin in ORIGINS.items():
            get=getter_for(env,FILES)
            with patch("f_live_verify.build_opener") as op:
                opener=op.return_value
                opener.open.return_value=Fake(origin+path,body=data)
                self.assertEqual(get(path,len(data))[2],data)
                req=opener.open.call_args.args[0]
                self.assertEqual(req.full_url,origin+path);self.assertEqual(req.get_method(),"GET")
                self.assertIsNone(req.get_header("Authorization"));self.assertIsNone(req.get_header("Cookie"))
                opener.open.assert_called_once()
            for fake in [Fake("https://example.com/"),Fake(origin+path,302),Fake(origin+path,403),Fake(origin+path,body=data+b"x")]:
                with self.subTest(env=env,fake=fake),patch("f_live_verify.build_opener") as op:
                    op.return_value.open.return_value=fake
                    with self.assertRaises(ValueError):get(path,len(data))
                    op.return_value.open.assert_called_once()
if __name__=="__main__":unittest.main(verbosity=2)
