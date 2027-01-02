# نمایه ساختار مخزن دستیار جامع دانیال

- تاریخ پیمایش: 2027-01-02
- شاخه مبنا: `main`
- commit مبنا: `49f9e729c02d7a57f7a929f32aedb53a4fb1c0cc`
- tree SHA: `49f9e729c02d7a57f7a929f32aedb53a4fb1c0cc`
- نتیجه recursive tree: کامل؛ `truncated=false`
- تعداد کل ورودی‌های درخت: 143
- فایل‌ها: 89
- پوشه‌ها: 54
- وضعیت مخزن هنگام پیمایش: Public

## نمای کلی مسیرها

| مسیر سطح اول | تعداد فایل | مسئولیت قابل استنباط از مسیر |
|---|---:|---|
| ریشه | 18 | پیکربندی، راهنمای پروژه، manifest و فایل‌های اصلی |
| `.github` | 1 | گردش‌کار CI |
| `ai-local` | 6 | پل و اجرای مدل محلی |
| `config` | 1 | manifest اتصال Slack |
| `docs` | 4 | برنامه اقدام، وضعیت پیاده‌سازی، منابع پژوهش حقوقی و بهبودهای OCR |
| `ocr-worker` | 3 | سرویس مستقل OCR، Dockerfile و وابستگی‌ها |
| `public` | 2 | آیکون و manifest وب‌اپ |
| `src` | 44 | برنامه Next.js، APIها، صفحات، اجزا و کتابخانه‌ها |
| `supabase` | 10 | مهاجرت‌های SQL و راهنمای آن‌ها |

## زیرساخت و مسیرهای مهم

- `src/app/api/assistant/chat/route.ts`: مسیر گفت‌وگوی دستیار.
- `src/app/api/assistant/sambanova/route.ts`: مسیر API مرتبط با SambaNova.
- `src/app/api/documents/ocr/route.ts`: ورودی OCR در وب‌اپ.
- `ocr-worker/`: پیاده‌سازی worker مستقل OCR.
- `src/app/api/integrations/dropbox/`: اتصال OAuth، callback، وضعیت و همگام‌سازی Dropbox.
- `src/app/api/integrations/slack/`: اتصال و عملیات یکپارچه‌سازی Slack.
- `src/app/api/integrations/appwrite/status/route.ts` و `src/lib/appwrite.ts`: کد وضعیت/اتصال Appwrite.
- `src/lib/supabase/`: clientهای Supabase سمت کاربر، سرور و دفتر.
- `supabase/migrations/`: مهاجرت‌های SQL؛ این مسیر به‌تنهایی اثبات نمی‌کند که همه migrationها در محیط عملیاتی اجرا شده‌اند.
- `middleware.ts`: middleware سطح برنامه.
- `src/components/`: اجزای رابط کاربری و اتصال‌ها.
- `ai-local/`: پل اجرای مدل محلی.
- `render.yaml`: تعریف استقرار Render.
- `.github/workflows/ci.yml`: گردش‌کار CI.

## delta نسبت به snapshot قبلی

مبنای مقایسه، commit قبلی `d26ad6a8e7646aaca15370172b2ab813e06ea1c8` است. مقایسه GitHub نشان داد یک commit جلوتر است و فقط سه فایل موجود اصلاح شده‌اند:

- `src/app/api/assistant/chat/route.ts`: افزایش سقف خروجی پاسخ و ذخیره متن.
- `src/app/globals.css`: تنظیم فضای نمایش گفتگو.
- `src/components/assistant/AssistantChat.tsx`: کاهش ارتفاع اولیه کادر نوشتار.

تغییر ساختاری در مسیرها ثبت نشد؛ فایل جدید، حذف‌شده یا تغییرنام‌یافته‌ای در مقایسه commitها گزارش نشده است. شمارش درخت نیز نسبت به snapshot ثبت‌شده در مهارت قبلی ثابت مانده است: 89 فایل و 54 پوشه.

## وضعیت مستند معماری Appwrite و Supabase

درخت واقعی شاخه `main` در این پیمایش، فایل `docs/APPWRITE_MIGRATION_ASSESSMENT.md` را در بر نداشت؛ بنابراین این نمایه هیچ نتیجه قدیمی یا تأییدنشده‌ای را به‌عنوان ارزیابی زنده معماری تکرار نمی‌کند. کد مخزن همچنان مسیرهای `src/lib/supabase/` و `supabase/migrations/` را دارد و کد Appwrite قابل مشاهده در مسیرهای فوق محدود به client/status است. وضعیت سرویس‌های ابری در گزارش جداگانه و بر اساس اتصال زنده خوانده می‌شود.

## حریم خصوصی

این مخزن هنگام پیمایش Public بود. این سند صرفاً ساختار فنی و مسیرهای کد را ثبت می‌کند و هیچ نام موکل، شناسه پرونده، سند قضایی، ابلاغیه، داده مالی، export گفتگو، dump پایگاه داده یا credential را درج نمی‌کند. Dropbox، پرونده‌های دفتر و آرشیو گفتگوها منابع جداگانه‌اند و به مخزن کد منتقل نمی‌شوند.

## محدودیت بررسی

Recursive tree کامل و بدون truncation دریافت شد. این سند شمارش مسیرها و مسئولیت‌های قابل استنباط از نام مسیر را ثبت می‌کند؛ شمارش فایل‌ها به معنای بررسی امنیتی محتوای همه فایل‌ها یا اثبات عملکرد عملیاتی آن‌ها نیست.
