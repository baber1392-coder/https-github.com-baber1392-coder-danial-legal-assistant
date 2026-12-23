# برنامه اقدام اولویت‌دار – ۱۴۰۵/۱۰/۰۲ (۲۰۲۶-۱۲-۲۳)

## خلاصه وضعیت
- وب‌اپ و endpoint سلامت: زنده (HTTP ۲۰۰)
- پایگاه داده: Active Healthy
- مخزن GitHub: **هنوز عمومی** (تغییر visibility فقط دستی توسط صاحب حساب ممکن است)
- OCR اسناد case_documents: ۴ سند در وضعیت `pending`، صفر chunk
- Dropbox: هیچ اتصال OAuth ثبت‌شده‌ای وجود ندارد
- Leaked Password Protection در Supabase: غیرفعال گزارش شده

## کارهای انجام‌شده از سمت GitHub (امروز)
- [x] ایجاد [`SECURITY.md`](../SECURITY.md) با الزام Private بودن مخزن و چک‌لیست امنیتی
- [x] افزودن هشدار امنیتی برجسته در بالای [`README.md`](../README.md)
- [x] تقویت [`.gitignore`](../.gitignore) برای جلوگیری از commit شدن env، کلید و artifactها
- [x] تکمیل [`.env.example`](../.env.example) با ترتیب واقعی ارائه‌دهندگان AI + متغیرهای OCR و MCP
- [x] ثبت این برنامه اقدام و شفاف‌سازی محدودیت‌های ابزار

## اولویت ۱ – امنیت (انجام فوری توسط مدیر)

### ۱.۱ خصوصی‌سازی مخزن GitHub
- مسیر: Settings → General → Danger Zone → Change visibility → Make private
- لینک: https://github.com/baber1392-coder/https-github.com-baber1392-coder-danial-legal-assistant
- وضعیت: **فقط دستی** — ابزار API این تغییر را پشتیبانی نمی‌کند

### ۱.۲ فعال‌سازی Leaked Password Protection
- مسیر: داشبورد Supabase پروژه `jwhyeohqolabcbuwhfon` → Authentication → Password / Security
- وضعیت: اقدام دستی لازم است

## اولویت ۲ – OCR و استخراج متن اسناد

### وضعیت فنی
- کد مسیر `POST /api/documents/ocr` و worker موجود و منطقی است.
- Health worker قبلاً پاسخ ۲۰۰ داده است.
- اسناد در `pending` مانده‌اند → فراخوانی انجام نشده یا env worker ناقص است یا خطا ثبت نشده.

### اقدامات پیشنهادی
1. در Render Environment وجود و صحت `OCR_WORKER_URL` و `OCR_WORKER_TOKEN` را بررسی کنید.
2. با نقش owner/admin/lawyer یکی از چهار سند را برای OCR فراخوانی کنید.
3. پاسخ API، لاگ worker و تغییر وضعیت (`completed` / `failed`) را ثبت کنید.
4. وجود رکورد در `case_document_chunks` را تأیید کنید.

## اولویت ۳ – Dropbox
1. از صفحه یکپارچه‌سازی داخل وب‌اپ OAuth را تکمیل کنید.
2. فایل آزمایشی غیرمحرمانه (PDF + تصویر) قرار دهید و sync را اجرا کنید.
3. نتیجه OCR، cursor و اتصال به پرونده/chunk را بررسی کنید.

## اولویت ۴ – آزمون‌های end-to-end
- ورود واقعی + بازیابی رمز
- بارگذاری و دانلود سند
- گفت‌وگوی AI با زمینه پرونده واقعی
- آزمون منفی جداسازی نقش‌ها و دفترها (RLS)

## محدودیت‌های دسترسی ابزار فعلی
از این محیط امکان انجام موارد زیر وجود ندارد:
- تغییر visibility مخزن به Private
- تغییر تنظیمات Auth در داشبورد Supabase
- تکمیل OAuth Dropbox
- فراخوانی OCR روی سند واقعی بدون نشست احراز‌هویت
- مدیریت سرویس Render (لاگ، env، restart)

## اصل حاکم
وضعیت «موجود در کد»، «مستقر»، «آزموده‌شده» و «فعال در تولید» معانی جداگانه دارند. تا تأیید OCR واقعی، جداسازی نقش‌ها و خصوصی‌سازی مخزن، سامانه در مرحله نیمه‌تولید است.
