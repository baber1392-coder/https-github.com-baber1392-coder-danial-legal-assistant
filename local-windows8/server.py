# -*- coding: utf-8 -*-
"""Small dependency-free local bridge for Danial Legal Assistant (Python 3.8+)."""
import hmac
import json
import os
import secrets
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TOKEN = secrets.token_urlsafe(24)
MODEL_URL = "http://127.0.0.1:5001/v1/chat/completions"
SYSTEM_PROMPT = """تو دستیار محلی دانیال هستی. فارسی معیار، راست‌چین، دقیق و حرفه‌ای بنویس.
در امور حقوقی ایران هرگز ماده قانونی، رأی وحدت رویه، نظریه مشورتی، تاریخ یا منبع را جعل نکن.
مدل محلی کوچک است و دانش حقوقی آن ممکن است ناقص یا قدیمی باشد؛ هر استناد قانونی و قضایی را نیازمند بررسی در منبع رسمی اعلام کن.
میان واقعیت مستند، گفته کاربر، ادعا، استنباط و فرض تفکیک کن. اگر اطلاعات کافی نیست، صریح بگو.
در تحلیل حقوقی حسب موضوع: موضوع‌شناسی، تنقیح محل نزاع، ادله موافق و مخالف، نقد و نتیجه را رعایت کن.
اسناد و اطلاعات موکل محرمانه‌اند. متن آن‌ها را در خروجی‌های عمومی یا سرویس خارجی ارسال نکن.
برای پیش‌نویس قضایی از آغاز «خدا هست»، بخش‌بندی «توجه ۱، توجه ۲، ...» و پایان «مزید تشکر است» استفاده کن.
این نسخه محلی به پایگاه داده پرونده‌ها، Dropbox، ثنا یا اینترنت متصل نیست. فقط از اطلاعاتی استفاده کن که کاربر در همین گفت‌وگو وارد کرده است."""

class Handler(BaseHTTPRequestHandler):
    server_version = "DanialLocal/1.0"

    def log_message(self, fmt, *args):
        # Do not log request bodies, chat text, or authorization tokens.
        print("%s - %s" % (self.address_string(), self.path))

    def _send(self, status, payload, content_type="application/json; charset=utf-8"):
        raw = payload if isinstance(payload, bytes) else (
            json.dumps(payload, ensure_ascii=False).encode("utf-8")
        )
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path in ("/", "/index.html"):
            try:
                self._send(200, (ROOT / "index.html").read_bytes(), "text/html; charset=utf-8")
            except OSError:
                self._send(500, {"error": "فایل رابط کاربری پیدا نشد."})
            return
        if self.path == "/api/health":
            try:
                req = urllib.request.Request("http://127.0.0.1:5001/v1/models")
                with urllib.request.urlopen(req, timeout=4) as response:
                    model_ready = response.status == 200
            except Exception:
                model_ready = False
            self._send(200, {"bridge": "ready", "model": "ready" if model_ready else "not_ready"})
            return
        self._send(404, {"error": "مسیر پیدا نشد."})

    def do_POST(self):
        if self.path != "/api/chat":
            self._send(404, {"error": "مسیر پیدا نشد."})
            return
        supplied = self.headers.get("X-Danial-Token", "")
        if not hmac.compare_digest(supplied, TOKEN):
            self._send(401, {"error": "کد دسترسی محلی معتبر نیست."})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length < 2 or length > 60000:
                self._send(400, {"error": "اندازه درخواست معتبر نیست."})
                return
            body = json.loads(self.rfile.read(length).decode("utf-8"))
            incoming = body.get("messages", [])
            if not isinstance(incoming, list):
                raise ValueError("messages")
            messages = [{"role": "system", "content": SYSTEM_PROMPT}]
            for item in incoming[-8:]:
                if not isinstance(item, dict) or item.get("role") not in ("user", "assistant"):
                    continue
                content = item.get("content")
                if isinstance(content, str) and content.strip():
                    messages.append({"role": item["role"], "content": content[:7000]})
            if len(messages) == 1:
                self._send(400, {"error": "پیام خالی است."})
                return
            request_body = json.dumps({
                "model": "local-qwen",
                "messages": messages,
                "temperature": 0.2,
                "max_tokens": 700,
                "stream": False
            }).encode("utf-8")
            req = urllib.request.Request(
                MODEL_URL,
                data=request_body,
                headers={"Content-Type": "application/json"},
                method="POST"
            )
            with urllib.request.urlopen(req, timeout=240) as response:
                result = json.loads(response.read().decode("utf-8"))
            answer = result.get("choices", [{}])[0].get("message", {}).get("content", "")
            if not isinstance(answer, str) or not answer.strip():
                self._send(502, {"error": "مدل پاسخ متنی معتبری برنگرداند."})
                return
            self._send(200, {"answer": answer.strip(), "model": "Qwen2.5-1.5B-Instruct Q4_K_M"})
        except urllib.error.URLError:
            self._send(503, {"error": "مدل آماده نیست. ابتدا KoboldCpp را اجرا کنید و منتظر بارگذاری مدل بمانید."})
        except (ValueError, KeyError, TypeError, json.JSONDecodeError):
            self._send(400, {"error": "ساختار پیام معتبر نیست."})
        except Exception:
            self._send(500, {"error": "خطای داخلی در پردازش محلی رخ داد."})

if __name__ == "__main__":
    lan = os.environ.get("DANIAL_LAN", "0") == "1"
    host = "0.0.0.0" if lan else "127.0.0.1"
    print("")
    print("Danial Local AI - local-only inference")
    print("Access code (keep private): " + TOKEN)
    print("Open on this PC: http://127.0.0.1:8787")
    if lan:
        print("LAN mode is ON. On iPhone use http://PC-LAN-IP:8787 on the same trusted Wi-Fi.")
        print("Do not use public Wi-Fi or expose/forward these ports to the Internet.")
    else:
        print("LAN mode is OFF. Use start-lan.bat only when you need iPhone access on trusted Wi-Fi.")
    print("Press Ctrl+C to stop.")
    print("")
    ThreadingHTTPServer((host, 8787), Handler).serve_forever()
