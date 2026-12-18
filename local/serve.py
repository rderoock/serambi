#!/usr/bin/env python3
"""Run Serambi on this machine with a local model behind it. No cloud, no build step.

  python3 local/serve.py                      # http://localhost:8080, model server at 127.0.0.1:11434 (Ollama)
  python3 local/serve.py --upstream http://127.0.0.1:8081   # llama.cpp server, LM Studio, etc.
  python3 local/serve.py --lan --cert c.pem --key k.pem     # let phones on the same router use it

The app is served from here, and requests to /llm/ are forwarded to the model server. Because the
page and the model share one origin there is no CORS setup and no mixed-content blocking. Nothing
leaves the machine unless --upstream points somewhere else.

Microphone access (Teach mode) needs a secure context: localhost is one, a plain http://192.168.x.x
address is not. For phones, pass --cert and --key (see docs/LOCAL.md).
"""
import argparse, http.server, json, os, socket, ssl, sys, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PREFIX = "/llm"
STT = "/stt"   # speech recognition, forwarded to a whisper.cpp server when --whisper is given


class Handler(http.server.SimpleHTTPRequestHandler):
    upstream = "http://127.0.0.1:11434"
    whisper = None

    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def _proxy(self):
        if self.path.startswith(STT + "/"):
            if not self.whisper:
                return self.send_error(404, "Start serve.py with --whisper to use speech recognition.")
            target = self.whisper.rstrip("/") + self.path[len(STT):]
        else:
            target = self.upstream.rstrip("/") + self.path[len(PREFIX):]
        body = None
        if self.command == "POST":
            body = self.rfile.read(int(self.headers.get("content-length") or 0))
        req = urllib.request.Request(target, data=body, method=self.command)
        for h in ("content-type", "authorization"):
            if self.headers.get(h):
                req.add_header(h, self.headers[h])
        try:
            with urllib.request.urlopen(req, timeout=900) as r:
                data, status, ctype = r.read(), r.status, r.headers.get("content-type", "application/json")
        except urllib.error.HTTPError as e:
            data, status, ctype = e.read(), e.code, e.headers.get("content-type", "text/plain")
        except Exception as e:  # server not running, wrong port, etc.
            data = json.dumps({"error": {"message": f"Can't reach the model server at {self.upstream}: {e}"}}).encode()
            status, ctype = 502, "application/json"
        self.send_response(status)
        self.send_header("content-type", ctype)
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        return self._proxy() if self.path.startswith(PREFIX + "/") else super().do_GET()

    def do_POST(self):
        if self.path.startswith(PREFIX + "/") or self.path.startswith(STT + "/"):
            return self._proxy()
        self.send_error(405)

    def end_headers(self):
        self.send_header("cache-control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        if not (self.path.startswith(PREFIX + "/") or self.path.startswith(STT + "/")):
            return
        sys.stderr.write("model %s %s\n" % (self.command, self.path))


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--port", type=int, default=8080)
    ap.add_argument("--upstream", default="http://127.0.0.1:11434", help="OpenAI-compatible model server")
    ap.add_argument("--whisper", help="whisper.cpp server, e.g. http://127.0.0.1:8081, started with --inference-path /v1/audio/transcriptions")
    ap.add_argument("--lan", action="store_true", help="listen on the local network, not just this machine")
    ap.add_argument("--cert"), ap.add_argument("--key")
    a = ap.parse_args()
    if bool(a.cert) != bool(a.key):
        sys.exit("Give both --cert and --key, or neither.")
    Handler.upstream = a.upstream
    Handler.whisper = a.whisper
    srv = http.server.ThreadingHTTPServer(("0.0.0.0" if a.lan else "127.0.0.1", a.port), Handler)
    scheme = "http"
    if a.cert:
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.load_cert_chain(a.cert, a.key)
        srv.socket = ctx.wrap_socket(srv.socket, server_side=True)
        scheme = "https"
    host = lan_ip() if a.lan else "localhost"
    print(f"Serambi:      {scheme}://{host}:{a.port}/")
    print(f"Model server: {a.upstream}  (in the app: Settings › provider 'Local or OpenAI-compatible', server URL /llm/v1)")
    if a.whisper:
        print(f"Speech:       {a.whisper}  (in the app: Settings › Checking your speech, server URL /stt/v1/audio/transcriptions)")
    if a.lan and not a.cert:
        print("Note: over plain http on the network, phones can't use the microphone. See docs/LOCAL.md.")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
