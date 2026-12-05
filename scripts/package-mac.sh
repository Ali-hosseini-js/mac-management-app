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
# خروجی ساخت‌های قبلی و فایل‌های غیرسروری هرگز داخل برنامه جدید نرود (فقط سطح اول build/server، نه node_modules)
rm -rf build/server/{dist,build,docs,logo,build-resources,electron-app,scripts,tests}
find build/server -maxdepth 1 -name "*.md" -delete
find build/server -name ".env*" -delete
if find build/server -type f -print0 | xargs -0 file | grep -q "Mach-O"; then
  echo "خطا: فایل بومی در سرور داخلی باقی مانده است:"; find build/server -type f -print0 | xargs -0 file | grep "Mach-O"; exit 1
fi

echo "• آزمایش سرور داخلی بیرون از پوشه پروژه…"
# بیرون از پروژه اجرا می‌شود تا Node نتواند فایل‌های جاافتاده را از node_modules پروژه بردارد
CHECK_DIR=$(mktemp -d)
cp -R build/server "$CHECK_DIR/server"
mkdir -p "$CHECK_DIR/data"
(cd "$CHECK_DIR/server" && PORT=37490 HOSTNAME=127.0.0.1 NODE_ENV=production VETBI_DATA_DIR="$CHECK_DIR/data" node server.js > "$CHECK_DIR/server.log" 2>&1) &
CHECK_PID=$!
CHECK_OK=0
for i in {1..60}; do
  if [[ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:37490/api/db)" == "200" ]]; then CHECK_OK=1; break; fi
  sleep 0.5
done
kill $CHECK_PID 2>/dev/null; lsof -ti tcp:37490 -sTCP:LISTEN | xargs kill 2>/dev/null || true
if [[ $CHECK_OK != 1 ]]; then
  echo "خطا: سرور داخلی بسته‌بندی‌شده به /api/db پاسخ نداد:"; cat "$CHECK_DIR/server.log"; rm -rf "$CHECK_DIR"; exit 1
fi
rm -rf "$CHECK_DIR"

echo "• ساخت برنامه و .dmg…"
npx electron-builder --mac --config electron-builder.yml
echo "✓ آماده: $(ls dist/*.dmg)"
