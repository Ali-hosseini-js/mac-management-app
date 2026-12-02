#!/bin/zsh
# نصب اجرای خودکار SNP هنگام ورود به macOS (فقط روی 127.0.0.1:3417)
set -e
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
LABEL="ir.sananik.vetbi"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
NODE="$(command -v node)"
LOG="$HOME/Library/Logs/vetbi.log"

if [ -z "$NODE" ]; then echo "Node.js پیدا نشد."; exit 1; fi
cd "$APP_DIR"
echo "• ساخت نسخه نهایی…"
npm run build >/dev/null

mkdir -p "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>WorkingDirectory</key><string>$APP_DIR</string>
  <key>ProgramArguments</key>
  <array>
    <string>$NODE</string>
    <string>$APP_DIR/node_modules/next/dist/bin/next</string>
    <string>start</string>
    <string>-H</string><string>127.0.0.1</string>
    <string>-p</string><string>3417</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict><key>NODE_ENV</key><string>production</string></dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>$LOG</string>
  <key>StandardErrorPath</key><string>$LOG</string>
</dict>
</plist>
PL

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "• سرویس نصب شد. برنامه در http://localhost:3417 در دسترس است."
sleep 3
open "http://localhost:3417"
