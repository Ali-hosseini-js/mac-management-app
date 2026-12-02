// electron-builder پوشه‌های node_modules را از extraResources حذف می‌کند؛
// اینجا کتابخانه‌های سرور داخلی را پیش از امضا کپی می‌کنیم.
const fs = require("node:fs");
const path = require("node:path");

exports.default = async function afterPack(context) {
  const appName = context.packager.appInfo.productFilename;
  const serverDir = path.join(context.appOutDir, `${appName}.app`, "Contents", "Resources", "server");
  const src = path.join(__dirname, "..", "build", "server", "node_modules");
  const dest = path.join(serverDir, "node_modules");
  if (!fs.existsSync(serverDir)) return;
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(src, dest, { recursive: true, verbatimSymlinks: true });
};
