import path from "node:path";
import { FILES_DIR } from "./paths";

const BLOCKED = new Set([".app", ".command", ".sh", ".bash", ".zsh", ".exe", ".bat", ".cmd", ".msi", ".scr", ".pkg", ".dmg", ".jar", ".vbs", ".ps1", ".workflow"]);
export const MAX_UPLOAD = 1024 * 1024 * 1024; // ۱ گیگابایت

/** نام امن: بدون مسیر، کاراکتر کنترلی یا دونقطه؛ حروف فارسی حفظ می‌شود */
export function safeName(name: string): string {
  let n = name.normalize("NFC").replace(/[\/\\:\u0000-\u001f\u007f"*?<>|]/g, "_").trim();
  n = n.replace(/^\.+/, "");
  if (!n) n = "file";
  if (n.length > 150) {
    const ext = path.extname(n).slice(0, 20);
    n = n.slice(0, 150 - ext.length) + ext;
  }
  return n;
}

export function blockedType(name: string) {
  return BLOCKED.has(path.extname(name).toLowerCase());
}

/** مسیر مطلق فایل؛ از خروج از پوشه فایل‌ها جلوگیری می‌کند */
export function absFile(stored: string): string | null {
  const abs = path.resolve(FILES_DIR, stored);
  if (!abs.startsWith(path.resolve(FILES_DIR) + path.sep)) return null;
  return abs;
}
