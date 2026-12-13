# اتصال KoboldCpp محلی به دستیار دانیال در Windows 8

مدل Qwen روی رایانه شما اجرا می‌شود؛ Render فقط درخواست را از HTTPS به رایانه عبور می‌دهد. مدل ۷B روی Render میزبانی نمی‌شود و اعتبار API خارجی لازم نیست.

## اجرا
۱. KoboldCpp را باز نگه دارید. نشانی محلی آن باید `http://localhost:5001/` باشد.
۲. فایل cloudflared نسخه قدیمی سازگارتر با Windows 8 را دریافت کنید و نام آن را `cloudflared.exe` بگذارید:
   - ویندوز ۶۴ بیتی: https://github.com/cloudflare/cloudflared/releases/download/2023.8.2/cloudflared-windows-amd64.exe
   - ویندوز ۳۲ بیتی: https://github.com/cloudflare/cloudflared/releases/download/2023.8.2/cloudflared-windows-386.exe
۳. فایل `cloudflared.exe` را کنار `bridge.ps1` و `START-BRIDGE.bat` قرار دهید.
۴. روی `START-BRIDGE.bat` راست‌کلیک و «Run as administrator» را انتخاب کنید.
۵. مقدار `DANIAL_LOCAL_AI_TOKEN` را از Environment در Render کپی کنید و در پنجره وارد کنید؛ هنگام تایپ نمایش داده نمی‌شود.
۶. پنجره دوم، نشانی HTTPS موقت با دامنه `trycloudflare.com` نشان می‌دهد. همان نشانی را برای پیکربندی Render ارسال کنید. هر دو پنجره باید باز بمانند.

## امنیت
- پل فقط روی 127.0.0.1 گوش می‌دهد و Bearer token را بررسی می‌کند.
- فقط مسیرهای `/v1/chat/completions` و `/v1/models` مجازند.
- متن درخواست و پاسخ در لاگ چاپ نمی‌شود.
- KoboldCpp مستقیماً در اینترنت منتشر نمی‌شود.
- نشانی Quick Tunnel موقت است؛ با بسته شدن تونل باید نشانی جدید ثبت شود.
- پورت پیش‌فرض KoboldCpp برابر 5001 فرض شده است.
