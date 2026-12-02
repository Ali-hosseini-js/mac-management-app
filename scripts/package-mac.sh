#!/bin/zsh
# ساخت فایل نصب مک: dist/SNP-<نسخه>.dmg
set -e
cd "$(dirname "$0")/.."

echo "• ساخت Next.js…"
npx next build

echo "• آماده‌سازی سرور داخلی…"
rm -rf build/server
mkdir -p build
cp -R .next/standalone build/server
mkdir -p build/server/.next
cp -R .next/static build/server/.next/static
cp -R public build/server/public
# ماژول‌های بومی بهینه‌سازی تصویر استفاده نمی‌شوند (تصاویر بدون بهینه‌سازی)؛ حذف تا یک .dmg برای هر دو نوع مک کار کند
rm -rf build/server/node_modules/sharp build/server/node_modules/@img build/server/node_modules/@emnapi build/server/node_modules/detect-libc
# کد منبع ردیابی‌شده لازم نیست
rm -rf build/server/app build/server/lib
# خروجی ساخت‌های قبلی هرگز داخل برنامه جدید نرود
rm -rf build/server/dist build/server/build
find build/server -name ".env*" -delete
if find build/server -type f -print0 | xargs -0 file | grep -q "Mach-O"; then
  echo "خطا: فایل بومی در سرور داخلی باقی مانده است:"; find build/server -type f -print0 | xargs -0 file | grep "Mach-O"; exit 1
fi

echo "• ساخت برنامه و .dmg…"
npx electron-builder --mac --config electron-builder.yml
echo "✓ آماده: $(ls dist/*.dmg)"
