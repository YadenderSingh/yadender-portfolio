import http.server, socketserver, urllib.request, urllib.error, os
PORT = 8080
UMS = "http://127.0.0.1:8090"
ROOT = os.path.dirname(os.path.abspath(__file__))
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)
    def do_GET(self):
        if self.path.startswith("/ums"):
            self.proxy("GET")
        else:
            super().do_GET()
    def do_POST(self): self.proxy("POST")
    def do_PUT(self): self.proxy("PUT")
    def do_DELETE(self): self.proxy("DELETE")
    def do_OPTIONS(self):
        self.send_response(204); self.end_headers()
    def proxy(self, method):
        target = UMS + self.path[len("/ums"):]
        data = None
        if "Content-Length" in self.headers:
            data = self.rfile.read(int(self.headers["Content-Length"]))
        headers = {}
        for k in ("Cookie", "Content-Type", "Accept", "Authorization"):
            if k in self.headers:
                headers[k] = self.headers[k]
        req = urllib.request.Request(target, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req) as resp:
                body = resp.read()
                self.send_response(resp.status)
                for k, v in resp.getheaders():
                    lk = k.lower()
                    if lk in ("content-type", "content-length", "set-cookie", "location"):
                        if lk == "set-cookie":
                            v = v.replace("Path=/", "Path=/ums/")
                        self.send_header(k, v)
                self.end_headers()
                self.wfile.write(body)
        except urllib.error.HTTPError as e:
            body = e.read()
            self.send_response(e.code)
            for k, v in e.headers.items():
                if k.lower() in ("content-type", "content-length", "set-cookie"):
                    if k.lower() == "set-cookie":
                        v = v.replace("Path=/", "Path=/ums/")
                    self.send_header(k, v)
            self.end_headers()
            self.wfile.write(body)
if __name__ == "__main__":
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("127.0.0.1", PORT), H) as httpd:
        print(f"Portfolio + /ums proxy on http://localhost:{PORT}/ums/")
        httpd.serve_forever()
