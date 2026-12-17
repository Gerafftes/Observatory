"""Capture Docker CLI's real context TAR at a private Unix-socket fixture.

No real daemon, Dockerfile execution, image creation or TCP listener. The legacy
CLI uses Moby's matcher; install the selected rules as root .dockerignore here.
This tests matching, not BuildKit's Dockerfile-specific ignore-file selection.
"""
lazy from pathlib import Path
lazy import http.server
lazy import io
lazy import json
lazy import os
lazy import secrets
lazy import shutil
lazy import socket
lazy import socketserver
lazy import subprocess
lazy import tarfile
lazy import tempfile
lazy import threading
lazy from urllib.parse import urlsplit


def capture_context(context, dockerfile='docker/Dockerfile.bll'):
    docker = shutil.which('docker')
    if not docker:
        raise RuntimeError('Docker CLI required for real matcher regression; no daemon needed')
    socket_dir = Path(os.environ.get('BLL_MATCHER_SOCKET_DIR', tempfile.gettempdir()))
    socket_path = socket_dir / ('bll-' + secrets.token_hex(3) + '.sock')
    if len(os.fsencode(socket_path)) >= 104:
        raise RuntimeError('Set BLL_MATCHER_SOCKET_DIR to a short private writable directory')
    files = []
    errors = []
    requests = []

    class Server(http.server.HTTPServer):
        address_family = socket.AF_UNIX

        def server_bind(self):
            socketserver.TCPServer.server_bind(self)
            self.server_name, self.server_port = 'offline-fixture', 0

    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_POST(self):
            requests.append(self.path)
            if urlsplit(self.path).path != '/v1.52/build':
                self.send_error(404)
                return
            try:
                chunks, total = [], 0
                if self.headers.get('Transfer-Encoding', '').lower() == 'chunked':
                    while True:
                        n = int(self.rfile.readline(128).split(b';')[0].strip(), 16)
                        if n == 0:
                            self.rfile.readline()
                            break
                        total += n
                        if total > 64 * 1024 * 1024:
                            raise ValueError('synthetic context exceeded 64 MiB')
                        chunks.append(self.rfile.read(n))
                        if self.rfile.read(2) != b'\r\n':
                            raise ValueError('invalid chunk delimiter')
                    data = b''.join(chunks)
                else:
                    n = int(self.headers['Content-Length'])
                    if n > 64 * 1024 * 1024:
                        raise ValueError('synthetic context exceeded 64 MiB')
                    data = self.rfile.read(n)
                with tarfile.open(fileobj=io.BytesIO(data), mode='r:*') as tar:
                    files.extend(m.name.removeprefix('./') for m in tar if m.isfile())
                body = b'{"stream":"Offline context capture only; no image built.\\n"}\n'
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Content-Length', str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            except Exception as error:
                errors.append(str(error))
                self.send_error(400)

    with tempfile.TemporaryDirectory(prefix='bll-docker-config-') as config:
        server = Server(str(socket_path), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        # No inherited Docker context, auth config, proxy or remote endpoint.
        env = dict(PATH=os.environ['PATH'], DOCKER_CONFIG=config,
                   DOCKER_HOST='unix://' + str(socket_path), DOCKER_BUILDKIT='0',
                   DOCKER_API_VERSION='1.52', TMPDIR=tempfile.gettempdir())
        try:
            proc = subprocess.run([docker, 'build', '--network=none', '--pull=false',
                                   '-f', dockerfile, '.'], cwd=context, env=env,
                                  capture_output=True, text=True, timeout=20)
            if proc.returncode or errors or len(requests) != 1:
                raise AssertionError(json.dumps(dict(exit_code=proc.returncode,
                                     errors=errors, requests=requests, stderr=proc.stderr)))
            return set(files)
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)
            socket_path.unlink(missing_ok=True)
