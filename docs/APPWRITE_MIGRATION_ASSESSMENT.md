# ارزیابی جایگزینی Supabase با Appwrite

تاریخ بررسی: ۲۰۲۷-۰۱-۰۱

## نتیجه اجرایی
جایگزینی Supabase با Appwrite با تغییر دو متغیر محیطی یا فقط endpoint انجام نمی‌شود. این پروژه در وضعیت فعلی، Supabase را برای Auth، Database، Storage و session/cookie به‌کار می‌برد. در مقابل، Appwrite در کد فعلی صرفاً client و endpoint وضعیت اتصال دارد؛ مسیر status نیز فقط با `APPWRITE_API_KEY` وجود پایگاه داده و مجوز read را بررسی می‌کند. این پیاده‌سازی، مهاجرت کامل یا جایگزین عملیاتی نیست.

## مشاهدات از مخزن
- `package.json` هر دو SDK را دارد: `@supabase/ssr`، `@supabase/supabase-js` و `appwrite`.
- `src/lib/supabase/server.ts`، Supabase server client را با cookie/session می‌سازد.
- `src/lib/appwrite.ts`، endpoint و شناسه پروژه Appwrite را تعیین و health check انجام می‌دهد.
- `src/app/api/integrations/appwrite/status/route.ts` فقط API key را در سمت سرور می‌خواند و درخواست read-only به Appwrite می‌فرستد.
- README مخزن نیز Supabase را پایگاه داده عملیاتی و سیستم Auth/Storage معرفی می‌کند.
- بنابراین، بخش عمده مسیرهای فعلی برنامه هنوز به Supabase وابسته‌اند.

## تفکیک میزبانی Appwrite
### Appwrite Cloud
- زیرساخت و محل داده را Appwrite اداره می‌کند.
- منطقه پروژه باید در Console و تنظیمات همان پروژه بررسی شود.
- Cloud region فهرست‌شده در مستندات فعلی شامل Frankfurt، New York، San Francisco، Singapore، Sydney و Toronto است؛ منطقه ایران در این فهرست نیست.
### Appwrite Self-hosted
- نرم‌افزار Appwrite روی VPS یا سرور اختصاصی‌ای نصب می‌شود که مالک/مدیر انتخاب می‌کند.
- محل داده تابع محل فیزیکی دیتاسنتر میزبان است، نه نام Appwrite.
- اگر VPS واقعاً در دیتاسنتر ایران باشد و دیسک، backup و سرویس‌های وابسته نیز داخل ایران نگهداری شوند، استقرار می‌تواند داخل ایران باشد.
- نصب self-hosted نیازمند Docker و نگهداری عملیاتی، پایش، backup، به‌روزرسانی و بازیابی توسط مدیر سامانه است.

## اثر مهاجرت بر اجزای دستیار دانیال

| جزء فعلی | اقدام لازم برای Appwrite |
|---|---|
| Supabase Auth و session/cookie | بازنویسی ورود، خروج، بازیابی گذرواژه، refresh/session و کنترل مجوز |
| PostgreSQL tables | نگاشت schema و روابط به TablesDB یا تصمیم جداگانه برای PostgreSQL |
| RLS | بازطراحی permissions در سطح user/team/row و آزمون منفی جداسازی دفترها |
| Supabase Storage | انتقال فایل‌ها، metadata، bucketها و مجوزها؛ کنترل hash و تعداد فایل |
| Edge Functions / database functions | بازنویسی دستی به Appwrite Functions یا API routeهای امن |
| Realtime / triggers / scheduled jobs | بازطراحی جداگانه و آزمون رفتار و تحویل رویداد |
| Supabase migrations | تبدیل و نسخه‌بندی schema جدید؛ migrations قبلی خودکار معادل Appwrite نیستند |
| env و SDK | جایگزینی endpoint/keyها فقط پس از تکمیل بازنویسی و آزمون کل مسیرها |

## محدودیت مهاجرت خودکار
Appwrite ابزار مهاجرت از Supabase دارد، اما همه قابلیت‌ها یک‌به‌یک منتقل نمی‌شوند:
- جدول‌ها و داده‌ها قابل انتقال‌اند، ولی برخی ویژگی‌های اختصاصی PostgreSQL مانند indexها، functionها و scheduling به‌صورت خودکار منتقل نمی‌شوند.
- OAuth کاربران نیازمند احراز هویت مجدد از سوی ارائه‌دهنده OAuth خواهد بود؛ sessionهای قبلی قابل انتقال مستقیم نیستند.
- Functions باید دستی بازنویسی شوند.
- مجوزهای منابع مهاجرت‌شده باید دوباره بررسی و به‌درستی تنظیم شوند.
- شمارش رکوردها، فایل‌ها، روابط، تاریخ‌ها و دسترسی نقش‌ها باید بعد از انتقال کنترل شود.

## طرح مهاجرت کم‌خطر
۱. Supabase فعلی را تا پایان آزمون، منبع حقیقت نگه دار و backup قابل‌بازیابی تهیه کن.
۲. یک محیط آزمایشی Appwrite بساز؛ منطقه یا محل دیتاسنتر را قبل از انتقال اطلاعات محرمانه احراز کن.
۳. schema mapping برای profiles، offices، memberships، clients، cases، case parties/events، deadlines، documents، financial records، research، chat history، audit logs و archive conversations تهیه کن.
۴. شناسه‌های پایدار پرونده، office_id، case_id، روابط و کلیدهای خارجی را حفظ کن.
۵. permissions معادل RLS را طراحی و با حساب‌های owner/lawyer/staff/viewer آزمون مثبت و منفی انجام بده.
۶. داده آزمایشی ناشناس را منتقل و شمارش، hash فایل‌ها، روابط، session، ورود و بازیابی رمز را کنترل کن.
۷. توابع، OCR، Dropbox/Slack callbacks، MCP، تاریخ شمسی، مواعد و گفتگوهای پرونده‌محور را در staging آزمایش کن.
۸. پس از تأیید، پنجره کوتاه توقف نوشتن، انتقال delta نهایی و تغییر کنترل‌شده endpointها را اجرا کن.
۹. Supabase را تا پایان دوره بازگشت نگه دار؛ حذف یا توقف منبع قبلی فقط پس از تأیید مستقل و backup آزموده‌شده انجام شود.

## حداقل‌های زیرساخت Self-hosted
مستندات نصب Appwrite حداقل ۲ هسته CPU، رم ۴ گیگابایت، swap دو گیگابایت، سیستم‌عامل پشتیبان Docker و Docker Compose v2 را اعلام می‌کند. این حداقل نصب است؛ برای بار عملیاتی دفتر، فایل و OCR باید ظرفیت، دیسک، backup و رشد بار جداگانه ارزیابی شود.

## تصمیم معماری پیشنهادی
تا زمانی که مشکل دسترسی Supabase دقیقاً مشخص و مسیر migration در staging آزموده نشده است، Supabase حذف یا از مدار خارج نشود. Appwrite را ابتدا به‌صورت محیط آزمایشی و نه منبع حقیقت دوم فعال کن. ایجاد دو منبع حقیقت موازی بدون سیاست تعارض، idempotency و آزمون بازگشت ممنوع است.

## منابع رسمی
- Appwrite self-hosting: https://appwrite.io/docs/advanced/self-hosting
- Appwrite regions: https://appwrite.io/docs/products/network/regions
- Appwrite installation: https://appwrite.io/docs/advanced/self-hosting/installation
- Supabase migration guide: https://appwrite.io/docs/advanced/migrations/supabase
