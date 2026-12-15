#!/usr/bin/env python3
"""Authenticated localhost-only reverse proxy for KoboldCpp + Cloudflare Quick Tunnel.
Never logs prompts, completions, or bearer tokens.
"""
import getpass, http.server, json, os, re, socketserver, subprocess, sys, threading, urllib.request, urllib.error

KOBOLD_HOST = "127.0.0.1"
KOBOLD_PORT = int(os.environ.get("KOBOLDCPP_PORT", "5001"))
PROXY_HOST = "127.0.0.1"
PROXY_PORT = 8787
CLOUDFLARED = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cloudflared.exe")
TOKEN = os.environ.get("DANIAL_LOCAL_AI_TOKEN") or getpass.getpass("Paste DANIAL_LOCAL_AI_TOKEN from Render (input hidden): ").strip()
if len(TOKEN) < 32:
    print("ERROR: token must contain at least 32 characters.")
    sys.exit(2)

class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, fmt, *args):
        # Do not log request headers, tokens, prompts, or generated text.
        sys.stdout.write("[bridge] " + (fmt % args).split(" ")[0] + "\n")
    def _authorized(self):
        value = self.headers.get("Authorization", "")
        return value.startswith("Bearer ") and value[7:] == TOKEN
    def _forward(self):
        if not self._authorized():
            self.send_error(401, "Unauthorized")
            return
        if self.path not in ("/v1/chat/completions", "/v1/models"):
            self.send_error(404, "Not Found")
            return
        if self.command == "POST" and self.path != "/v1/chat/completions":
            self.send_error(405, "Method Not Allowed")
            return
        if self.command == "GET" and self.path != "/v1/models":
            self.send_error(405, "Method Not Allowed")
            return
        body = None
        # The bridge token authenticates the remote caller only. Do not forward it to KoboldCpp.
        # KoboldCpp normally accepts its local OpenAI-compatible API without this bridge token.
        headers = {}
        if self.command == "POST":
            length = int(self.headers.get("Content-Length", "0"))
            if length < 1 or length > 2_000_000:
                self.send_error(413, "Request too large")
                return
            body = self.rfile.read(length)
            headers["Content-Type"] = self.headers.get("Content-Type", "application/json")
        req = urllib.request.Request("http://%s:%d%s" % (KOBOLD_HOST, KOBOLD_PORT, self.path), data=body, headers=headers, method=self.command)
        try:
            with urllib.request.urlopen(req, timeout=190) as response:
                payload = response.read(8_000_001)
                if len(payload) > 8_000_000:
                    self.send_error(502, "Model response too large")
                    return
                self.send_response(response.status)
                self.send_header("Content-Type", response.headers.get("Content-Type", "application/json"))
                self.send_header("Content-Length", str(len(payload)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(payload)
        except urllib.error.HTTPError as e:
            payload = e.read(200_000)
            self.send_response(e.code)
            self.send_header("Content-Type", e.headers.get("Content-Type", "application/json"))
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
        except Exception:
            self.send_error(502, "KoboldCpp is unavailable on localhost:%d" % KOBOLD_PORT)
    do_GET = _forward
    do_POST = _forward

class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True

def main():
    try:
        urllib.request.urlopen("http://127.0.0.1:%d/v1/models" % KOBOLD_PORT, timeout=3).close()
    except Exception:
        print("ERROR: KoboldCpp API is not responding at http://127.0.0.1:%d" % KOBOLD_PORT)
        print("Open KoboldCpp first and confirm its API port. Default is 5001.")
        sys.exit(3)
    server = Server((PROXY_HOST, PROXY_PORT), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    print("Authenticated local bridge ready at 127.0.0.1:%d" % PROXY_PORT)
    if not os.path.isfile(CLOUDFLARED):
        print("Place cloudflared.exe beside this script, then run this file again.")
        print("Windows 8-compatible legacy build (64-bit): https://github.com/cloudflare/cloudflared/releases/download/2023.8.2/cloudflared-windows-amd64.exe")
        print("Windows 8-compatible legacy build (32-bit): https://github.com/cloudflare/cloudflared/releases/download/2023.8.2/cloudflared-windows-386.exe")
        try:
            while True: threading.Event().wait(3600)
        except KeyboardInterrupt: pass
        return
    print("Starting temporary HTTPS tunnel. Keep this window open.")
    proc = subprocess.Popen([CLOUDFLARED, "tunnel", "--url", "http://127.0.0.1:%d" % PROXY_PORT, "--no-autoupdate"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, universal_newlines=True)
    try:
        for line in proc.stdout:
            match = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", line)
            if match:
                print("\nDANIAL_TUNNEL_URL=" + match.group(0) + "\n")
            elif "ERR" in line or "error" in line.lower():
                print("[cloudflared] " + line.strip()[:300])
    except KeyboardInterrupt:
        proc.terminate()
    finally:
        server.shutdown()
        if proc.poll() is None: proc.terminate()

if __name__ == "__main__":
    main()
