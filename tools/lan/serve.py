"""Serve the unmodified PHASE FM web bundle on one private LAN interface."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from ipaddress import IPv4Address, IPv4Network
import argparse
import hashlib
import json
import shutil
import socket
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent / 'site' if (HERE.parent / 'site').is_dir() else HERE.parents[1] / 'dist'
MEDIA = {
    '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
    '.css':'text/css; charset=utf-8', '.txt':'text/plain; charset=utf-8',
    '.woff2':'font/woff2', '.ttf':'font/ttf', '.mp4':'video/mp4',
    '.mp3':'audio/mpeg', '.glb':'model/gltf-binary', '.webp':'image/webp',
    '.wasm':'application/wasm', '.png':'image/png', '.bin':'application/octet-stream'
}
NETWORKS = [IPv4Network(n) for n in ('10.0.0.0/8','172.16.0.0/12','192.168.0.0/16')]


def private(ip):
    try:
        return any(IPv4Address(ip) in block for block in NETWORKS)
    except ValueError:
        return False


def address():
    if sys.platform == 'darwin':
        for name in ('en0','en1','en2','en3','en4','en5'):
            result = subprocess.run(['/usr/sbin/ipconfig','getifaddr',name],capture_output=True, text=True)
            ip = result.stdout.strip()
            if private(ip):
                return ip
    try:
        for detail in socket.getaddrinfo(socket.gethostname(), None, family=socket.AF_INET):
            ip = detail[4][0]
            if private(ip):
                return ip
    except OSError:
        pass
    raise SystemExit('没有找到局域网地址。请连接家用 Wi-Fi 后重试。')


def manifest():
    file = HERE / 'files.json'
    if file.is_file():
        expected = json.loads(file.read_text(encoding='utf-8'))
    elif (HERE.parents[1] / 'package.json').exists():
        expected = {p.relative_to(ROOT).as_posix():'' for p in ROOT.rglob('*') if p.is_file()}
    else:
        raise SystemExit('缺少网页目录，请完整解压后再试。')
    clean = {}
    for name, digest in expected.items():
        path = (ROOT / name).resolve()
        if ROOT not in path.parents or path.suffix not in MEDIA or not path.is_file():
            continue
        if digest and hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise SystemExit('网页包发生改变，请重新解压。')
        clean['/' + name] = path
    if '/index.html' not in clean:
        raise SystemExit('缺少网页首页，请重新解压。')
    clean['/'] = clean['/index.html']
    return clean


class Game(BaseHTTPRequestHandler):
    server_version = 'PhaseFM'
    sys_version = ''
    def log_message(self, *args):
        pass

    def do_HEAD(self):
        self.respond(False)

    def do_GET(self):
        self.respond(True)

    def respond(self, body):
        if self.client_address[0] != '127.0.0.1' and not private(self.client_address[0]):
            self.send_error(403)
            return
        try:
            key = urlsplit(self.path).path
        except ValueError:
            key = None
        path = self.server.allowed.get(key)
        if not path or path.resolve() != path or not path.is_file():
            self.send_error(404)
            return
        try:
            with path.open('rb') as stream:
                self.send_response(200)
                self.send_header('Content-Type', MEDIA[path.suffix])
                self.send_header('Content-Length', str(path.stat().st_size))
                self.send_header('X-Content-Type-Options','nosniff')
                self.send_header('Referrer-Policy','no-referrer')
                self.send_header('Cross-Origin-Resource-Policy','same-origin')
                self.send_header('Cache-Control', 'no-store' if path.suffix == '.html' else 'max-age=3600')
                self.end_headers()
                if body:
                    shutil.copyfileobj(stream, self.wfile, 1024*128)
        except (ConnectionResetError, BrokenPipeError):
            pass


def code(url):
    if sys.platform == 'win32' or not sys.stdout.isatty():
        return
    try:
        from qrcodegen import QrCode
        qr = QrCode.encode_text(url, QrCode.Ecc.MEDIUM)
        dim = qr.get_size()
        for y in range(-4, dim+4, 2):
            row = ''.join(' ▀▄█'[int(qr.get_module(x,y))+2*int(qr.get_module(x,y+1))] for x in range(-4,dim+4))
            print('\033[30;107m' + row + '\033[0m')
    except Exception:
        pass


if __name__ == '__main__':
    opts = argparse.ArgumentParser(description='午夜调频 · 局域网网页')
    opts.add_argument('--local', action='store_true')
    opts.add_argument('--port', type=int, default=7628)
    opts.add_argument('--ip', default=None)
    args = opts.parse_args()
    ip = '127.0.0.1' if args.local else args.ip or address()
    if not args.local and not private(ip):
        raise SystemExit('请使用 Wi-Fi 局域网的 IPv4 地址。')
    allowed = manifest()
    try:
        with ThreadingHTTPServer((ip, args.port),Game) as server:
            server.allowed = allowed
            url = 'http://' + ip + ':' + str(server.server_port) + '/'
            print('\n午夜调频  |  PHASE FM\n')
            if not args.local:
                code(url)
                print('\n用同一 Wi-Fi 下的手机浏览器打开')
            print(url)
            print('\n仅提供内置网页。卡池和上传的素材保存在各自浏览器中。')
            print('使用期间保持窗口打开，按 Control + C 结束。', flush=True)
            server.serve_forever()
    except KeyboardInterrupt:
        print('\n已停止。')
    except OSError as error:
        raise SystemExit('该地址暂时不可用。请检查网络或关闭已启动的窗口后重试。\n' + str(error))
