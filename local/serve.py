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
import argparse, http.server, json, os, socket, ssl, sys, urllib.error, urllib.parse, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from community import Community  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PREFIX = "/llm"
STT = "/stt"   # speech recognition, forwarded to a whisper.cpp server when --whisper is given
SYNC = "/sync" # shared scenes, when --data and --people are given (see community.py)


class Handler(http.server.SimpleHTTPRequestHandler):
    upstream = "http://127.0.0.1:11434"
    whisper = None
    community = None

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

    def _json(self, status, obj):
        data = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _sync(self):
        if not self.community:
            return self._json(404, {"error": "This server does not keep shared scenes."})
        auth = self.headers.get("authorization", "")
        person = self.community.who(auth[7:] if auth.lower().startswith("bearer ") else None)
        if not person:
            return self._json(401, {"error": "Unknown code. Ask the steward for yours."})
        url = urllib.parse.urlparse(self.path)
        parts, q = url.path[len(SYNC):].strip("/").split("/"), urllib.parse.parse_qs(url.query)
        try:
            if self.command == "GET" and parts[0] == "pull":
                return self._json(200, self.community.pull(person, q.get("lang", [""])[0]))
            if self.command == "GET" and parts[0] == "audio" and len(parts) == 3:
                got = self.community.audio(person, parts[1], parts[2])
                if not got:
                    return self._json(404, {"error": "Not available."})
                data, mime = got
                self.send_response(200); self.send_header("content-type", mime); self.send_header("content-length", str(len(data))); self.end_headers()
                return self.wfile.write(data)
            if self.command == "POST" and parts[0] == "push":
                body = json.loads(self.rfile.read(int(self.headers.get("content-length") or 0)) or b"{}")
                return self._json(200, self.community.push(person, body))
            if self.command == "POST" and parts[0] == "withdraw" and len(parts) == 3:
                return self._json(200, {"withdrawn": self.community.withdraw(person, parts[1], parts[2])})
            if self.command == "GET" and parts[0] == "whoami":
                return self._json(200, {"name": person["name"], "roles": person["roles"]})
        except PermissionError as e:
            return self._json(403, {"error": str(e)})
        except (ValueError, KeyError) as e:
            return self._json(400, {"error": f"Bad request: {e}"})
        return self._json(404, {"error": "No such action."})

    def do_GET(self):
        if self.path.startswith(SYNC + "/"):
            return self._sync()
        return self._proxy() if self.path.startswith(PREFIX + "/") else super().do_GET()

    def do_POST(self):
        if self.path.startswith(SYNC + "/"):
            return self._sync()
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
    ap.add_argument("--data", help="folder for shared scenes (keep it on an encrypted disk)")
    ap.add_argument("--people", help="people.json: codes, roles and access levels (see local/community.py)")
    ap.add_argument("--lan", action="store_true", help="listen on the local network, not just this machine")
    ap.add_argument("--cert"), ap.add_argument("--key")
    a = ap.parse_args()
    if bool(a.cert) != bool(a.key):
        sys.exit("Give both --cert and --key, or neither.")
    Handler.upstream = a.upstream
    Handler.whisper = a.whisper
    if bool(a.data) != bool(a.people):
        sys.exit("Give both --data and --people, or neither.")
    if a.data:
        Handler.community = Community(a.data, a.people)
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
    if a.data:
        print(f"Sharing:      on. Shared scenes in {a.data}; rules in {a.people}")
    if a.lan and not a.cert:
        print("Note: over plain http on the network, phones can't use the microphone. See docs/LOCAL.md.")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
