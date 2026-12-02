#!/bin/zsh
# پس از تغییر کد: ساخت دوباره و راه‌اندازی مجدد سرویس
set -e
cd "$(dirname "$0")/.."
npm run build
launchctl kickstart -k "gui/$(id -u)/ir.sananik.vetbi" && echo "سرویس با نسخه جدید راه‌اندازی شد."
