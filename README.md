# SNP 2 — سیستم‌عامل مدیریتی مدیرعامل (سناتیک پندار)

برنامه فارسی و راست‌به‌چپ، تک‌کاربره و محلی برای مدیرعامل: یک بار ورود، بازبینی پیشنهادها، وضعیت قابل اعتماد کل شرکت، برنامه روزانه و گزارش. اجرا روی همین مک (برنامه مک با Electron یا مرورگر روی localhost).

- راهنمای مدیرعامل: [docs/CEO-GUIDE-FA.md](docs/CEO-GUIDE-FA.md) · قابلیت‌ها و فیلدها: [docs/MANAGER-GUIDE.md](docs/MANAGER-GUIDE.md)
- نصب برای کاربر: [INSTALL-FA.md](INSTALL-FA.md)
- یادداشت انتشار: [docs/RELEASE-NOTES-2.0.md](docs/RELEASE-NOTES-2.0.md) · نتایج آزمون: [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md)
- مدل داده: [docs/DATA-MODEL.md](docs/DATA-MODEL.md) · نگاشت مهاجرت: [docs/MIGRATION-MAPPING.md](docs/MIGRATION-MAPPING.md) · منو و فرم‌ها قبل/بعد: [docs/NAVIGATION-AND-FORMS.md](docs/NAVIGATION-AND-FORMS.md) · یکپارچگی‌ها: [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md)
- تصاویر: [docs/screenshots](docs/screenshots)

## راه‌اندازی فنی

پیش‌نیاز توسعه: macOS، Node.js 22 یا جدیدتر، npm. برای کاربر نهایی (فایل .dmg) هیچ پیش‌نیازی لازم نیست.

```bash
npm install
```

```bash
npm run dev
```

برنامه روی http://localhost:3417 با داده واقعی در `~/Documents/VetBI-Data` اجرا می‌شود. برای اجرا روی پوشه داده جداگانه (مثلاً آزمایش):

```bash
VETBI_DATA_DIR=/path/to/test-data npm run dev
```

آزمون‌ها، بررسی نوع و ساخت:

```bash
npm test
```

```bash
npm run typecheck
```

```bash
npm run build
```

ساخت برنامه مک (`dist/SNP-<نسخه>.dmg`، یک فایل برای Apple Silicon و Intel؛ شامل آزمون دود سرور تولیدی):

```bash
npm run package:mac
```

## مهاجرت از SNP 1.x

برنامه در اولین اجرا خودش مهاجرت می‌کند (پشتیبان `pre-migration-v1-*.json` و گزارش `migration-report-*.txt` در `backups/`). کنترل دستی:

```bash
npm run migrate:dry
```

```bash
npm run migrate:dry -- /path/to/v1-backup.json
```

```bash
npm run migrate
```

```bash
npm run migrate:rollback -- pre-migration-v1-<time>.json
```

سند نگاشت فیلدبه‌فیلد از همان جدول مهاجرت ساخته می‌شود:

```bash
npx tsx scripts/gen-mapping-doc.ts ~/Documents/VetBI-Data/backups/<v1-backup>.json
```

## داده‌ها

```
~/Documents/VetBI-Data/
  db.json        همه رکوردها، روابط و سوابق (schemaVersion 2)
  files/         فایل‌های منابع با نسخه (پروژه یا company/<شناسه منبع>/v1-نام)
  backups/       نسخه روزانه (۳۰ روز)، zip کامل، پیش از بازیابی/مهاجرت، گزارش مهاجرت
```

سرور فقط روی 127.0.0.1 گوش می‌دهد. نوشتن‌ها اتمی‌اند، هر عملیات شناسه یکتا دارد و تغییر هم‌زمان با کنترل نسخه رد می‌شود. رکوردها حذف نمی‌شوند؛ بایگانی یا (مالی) ابطال می‌شوند.

## مجوزها و تنظیماتی که بنیان‌گذار باید انجام دهد

- **اولین اجرای برنامه مک**: System Settings ← Privacy & Security ← «Open Anyway» (برنامه با امضای ad-hoc است). برای حذف این مرحله، Apple Developer ID و notarization لازم است.
- **دسترسی به پوشه Documents**: هنگام درخواست macOS «Allow» بزنید (داده‌ها آنجاست).
- **پوشه‌های محلی**: هر پوشه‌ای که می‌خواهید SNP بخواند را در «مرکز دریافت ← پوشه‌های محلی» اضافه کنید؛ اگر macOS برای پوشه‌های محافظت‌شده اجازه خواست، تأیید کنید.
- **نام شما**: تنظیمات ← عمومی (اقدام‌های «من» با همین نام شناخته می‌شوند).
- هیچ کلید API، رمز یا حساب بیرونی لازم نیست. هوش مصنوعی بیرونی خاموش است و چیزی ارسال نمی‌شود.

## ساختار کد

| مسیر | نقش |
|---|---|
| `lib/schema.ts` | مدل داده ۲۱ مجموعه، چرخه‌های عمر، وضعیت‌ها (فرم‌ها و فهرست‌ها از روی آن ساخته می‌شوند) |
| `lib/server/ops.ts` | همه قواعد کسب‌وکار و عملیات (خالص و قابل آزمون)، شامل ثبت اتمی ورود |
| `lib/server/store.ts` | ذخیره اتمی، قفل، مهاجرت خودکار، پشتیبان و بازیابی |
| `lib/server/migrate.ts` · `lib/legacy/schemaV1.ts` | نگاشت ۲۵ فرم نسخه ۱، کنترل‌های تطبیق |
| `lib/extract/` | استخراج محلی و تشخیص تاریخ |
| `lib/server/readers.ts` · `lib/server/folders.ts` | خواندن MD/TXT/DOCX/PDF/تلگرام؛ پوشه‌های فقط‌خواندنی |
| `lib/analytics.ts` · `lib/calc.ts` · `lib/report.ts` | محاسبات مدیریتی با قاعده و شاهد، مالی، گزارش و حذف محرمانه |
| `app/` | هشت نما، تنظیمات و API |
| `components/` | پوسته، ثبت سریع، صفحه بازبینی، فرم و نمای رکورد |
| `electron-app/` | پوسته مک (انتخاب پوشه، ذخیره PDF، کشیدن فایل) |
| `tests/` | ۴۹ آزمون واحد، پذیرش، مهاجرت و دیسک |
