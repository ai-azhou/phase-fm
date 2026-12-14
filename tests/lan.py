"""Verify a built ZIP directory via loopback. No network interface is opened."""
import hashlib
import importlib.util
from http.client import HTTPConnection
import io
import os
from pathlib import Path
import sys
from contextlib import redirect_stdout
from threading import Thread
sys.dont_write_bytecode=True
bundle=Path(sys.argv[1] if len(sys.argv)>1 else 'release/PHASE-FM').resolve()
assert (bundle/'手机打开.command').stat().st_mode & 0o111
sys.path.insert(0,str(bundle/'server'))
import serve

allowed=serve.manifest()
assert len(allowed)>=2
with serve.ThreadingHTTPServer(('127.0.0.1',0),serve.Game) as server:
    server.allowed=allowed
    t=Thread(target=server.serve_forever,daemon=True)
    t.start()
    def send(key,method='GET',code=200):
        c=HTTPConnection(*server.server_address,timeout=5)
        try:
            c.request(method,key)
            res=c.getresponse()
            body=res.read()
            assert res.status==code,(key,res.status,code)
            if code==200:
                assert res.headers['Content-Type']==serve.MEDIA[allowed[key].suffix]
                assert int(res.headers['Content-Length'])==allowed[key].stat().st_size
                assert body==(allowed[key].read_bytes() if method=='GET' else b''), key
        finally:c.close()
    try:
        for key in allowed:send(key)
        send('/','HEAD')
        for p in ['/../server/serve.py','/server/serve.py','/../source/index.html','/.env',
                  '/%2e%2e/source/package.json','/../README.md','/..%2fserver/files.json','/cast/','/assets/']:
            send(p,code=404)
        send('/','POST',501)
        print('GET and HEAD verified',len(allowed)-1,'files + root. 9 other paths unavailable. No POST.')
    finally:server.shutdown();t.join()
if '--qr' in sys.argv:
    import numpy as np
    import zxingcpp
    class TTY(io.StringIO):
        def isatty(self):return True
    for addr in ['http://192.168.1.10:7628/','http://10.12.240.111:7628/','http://172.30.222.222:7628/']:
        out=TTY()
        with redirect_stdout(out):serve.code(addr)
        rows=[]
        for line in out.getvalue().splitlines():
            line=line.removeprefix('\033[30;107m').removesuffix('\033[0m')
            rows.extend([[0 if ' ▀▄█'.index(char) & bit else 255 for char in line] for bit in [1,2]])
        raw=np.repeat(np.repeat(np.asarray(rows,dtype=np.uint8),6,axis=0),6,axis=1)
        assert zxingcpp.read_barcode(raw).text==addr
    print('Decoded 3 terminal QR variants.')
