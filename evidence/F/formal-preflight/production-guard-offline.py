"""Offline verification of patched production browser support. Run in a separate candidate scratch root; never launches browser or network."""
import sys
import subprocess
from types import SimpleNamespace
from pathlib import Path

sys.path.insert(0,str(Path('tests').resolve()))
sys.argv=['offline-guard','--verify-production-site']
import e7_hosted_support as s
assert s.ORIGIN=='https://pdf-toolbox-eric.pages.dev' and s.HOSTED
cases=[
 ('root', '/', 'GET', None, True),
 ('manifest','/asset-manifest.json','GET',None,True),
 ('worker','/vendor/pdfjs/pdf.worker.min.mjs','GET',None,True),
 ('headers','/_headers','GET',None,False),
 ('index alias','/index.html','GET',None,False),
 ('unknown path','/unverified','GET',None,False),
 ('query','/?q=1','GET',None,False),
 ('fragment','/#x','GET',None,False),
 ('POST','/','POST','x',False),
 ('GET body','/','GET','x',False),
 ('private marker','/SYNTHETIC_PRIVATE_MARKER','GET',None,False)]
for label,path,method,body,want in cases:
 r=SimpleNamespace(url=s.ORIGIN+path,method=method,post_data=body)
 assert s.allowed_request(r,s.ORIGIN)==want,label
 print('PASS',label)
for label,url in [('test origin','https://pdf-toolbox-eric-test.pages.dev/'),('http','http://pdf-toolbox-eric.pages.dev/'),('different host','https://other.pages.dev/'),('different port','https://pdf-toolbox-eric.pages.dev:443/'),('userinfo','https://x@pdf-toolbox-eric.pages.dev/'),('lookalike','https://pdf-toolbox-eric.pages.dev.example.invalid/'),('preview alias','https://preview.pdf-toolbox-eric.pages.dev/')]:
 assert not s.allowed_request(SimpleNamespace(url=url,method='GET',post_data=None),s.ORIGIN),label
 print('PASS',label)
assert not s.allowed_request(SimpleNamespace(url=s.ORIGIN+'/',method='GET',post_data=None),'https://pdf-toolbox-eric-test.pages.dev')
print('PASS wrong origin parameter')
for label,args,should_pass in [('default local',[],True),('test opt-in rejected',['--verify-test-site'],False),('extra argument rejected',['--verify-production-site','--extra'],False)]:
 code="import sys; sys.path.insert(0,'tests'); import e7_hosted_support as s; assert not s.HOSTED"
 r=subprocess.run([sys.executable,'-c',code,*args],capture_output=True)
 assert (r.returncode==0)==should_pass,label
 print('PASS',label)
print('22/22 PASS offline production route guard; NO_NETWORK NO_PRODUCTION_REQUEST')
