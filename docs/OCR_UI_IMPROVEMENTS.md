# بهبود رابط OCR اسناد

تاریخ: ۱۴۰۵/۱۰/۰۲

## انجام‌شده در API
فایل `src/app/api/documents/ocr/route.ts` به‌روز شد:
- کد خطای ساختاریافته (`code`) برای تشخیص علت شکست
- پیام راهنما وقتی `OCR_WORKER_URL` / `OCR_WORKER_TOKEN` تنظیم نشده
- جلوگیری از اجرای موازی وقتی وضعیت `processing` است (HTTP 409)
- خواندن جزئیات خطای worker در پاسخ غیر 200

## بهبود پیشنهادی UI (module-client)

برای اسناد قبلی که در `pending` مانده‌اند، این چهار تغییر در `src/app/dashboard/[module]/module-client.tsx` لازم است:

### ۱) ستون وضعیت
در `configs.documents.columns` مقدار `extraction_status` را اضافه کنید و در labels برچسب `وضعیت OCR`.

### ۲) ترجمه‌ها
```
pending: "در انتظار OCR"
processing: "در حال OCR"
failed: "OCR ناموفق"
```

### ۳) تابع `runOcr`
همان الگوی `uploadDocument` که `POST /api/documents/ocr` با `{ document_id }` می‌زند.

### ۴) دکمه کنار «دریافت»
برای ردیف‌هایی با وضعیت `pending` | `failed` | `processing` دکمه `OCR` نمایش داده شود.

پس از deploy نسخه API، از داشبورد اسناد می‌توانید با دکمه OCR اسناد قبلی را دوباره پردازش کنید (به شرط تنظیم env ورکر).
