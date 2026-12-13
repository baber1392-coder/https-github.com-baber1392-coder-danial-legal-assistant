# اتصال KoboldCpp محلی به دستیار دانیال

این پل، مدل را روی رایانه شما نگه می‌دارد. Render فقط درخواست را از HTTPS به رایانه شما عبور می‌دهد؛ هیچ مدل ۷B روی Render میزبانی نمی‌شود و نیازی به اعتبار API خارجی نیست.

## اجرا در Windows
1. KoboldCpp را باز کنید و مطمئن شوید API روی پورت 5001 فعال است.
2. فایل `cloudflared.exe` نسخه Windows AMD64 را از نشانی زیر دریافت و کنار `bridge.py` قرار دهید:
   https://github.com/cloudflare/cloudflared/releases/download/2023.8.2/cloudflared-windows-amd64.exe (برای Windows 8 نسخه ۶۴ بیتی) یا https://github.com/cloudflare/cloudflared/releases/download/2023.8.2/cloudflared-windows-386.exe (برای نسخه ۳۲ بیتی)
3. Python 3 را نصب/اجرا کنید و در همان پوشه دستور `python bridge.py` را اجرا کنید.
4. مقدار `DANIAL_LOCAL_AI_TOKEN` را از Environment در Render کپی کنید و در پنجره وارد کنید؛ ورودی مخفی است.
5. نشانی `https://....trycloudflare.com` که برنامه چاپ می‌کند را برای مدیر سامانه بفرستید. پنجره را باز نگه دارید.

## امنیت
- پراکسی فقط روی 127.0.0.1 گوش می‌دهد و Bearer token را بررسی می‌کند.
- فقط مسیرهای /v1/chat/completions و /v1/models مجازند.
- درخواست‌ها و پاسخ‌ها در لاگ چاپ نمی‌شوند.
- نشانی Quick Tunnel موقت است و با بسته شدن پنجره تغییر می‌کند.
- KoboldCpp نباید مستقیماً روی اینترنت یا روی 0.0.0.0 بدون کنترل دسترسی منتشر شود.
- اگر پورت KoboldCpp شما 5001 نیست، متغیر محیطی KOBOLDCPP_PORT را پیش از اجرا تنظیم کنید.

وب‌اپ از قبل از `DANIAL_LOCAL_AI_URL` و `DANIAL_LOCAL_AI_TOKEN` پشتیبانی می‌کند؛ پس از دریافت نشانی تونل، فقط URL سرور Render تنظیم می‌شود.
