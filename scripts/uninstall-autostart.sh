#!/bin/zsh
# حذف اجرای خودکار (داده‌ها و فایل‌ها حذف نمی‌شوند)
LABEL="ir.sananik.vetbi"
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
rm -f "$HOME/Library/LaunchAgents/$LABEL.plist"
echo "اجرای خودکار حذف شد. داده‌ها در ~/Documents/VetBI-Data باقی است."
