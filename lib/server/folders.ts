// پیوند فقط‌خواندنی به پوشه‌های محلی انتخاب‌شده توسط کاربر.
// - فقط مسیرهای ثبت‌شده در تنظیمات خوانده می‌شوند؛ خروج از ریشه (.. یا پیوند نمادین) ممنوع است.
// - پویش افزایشی: اندازه و زمان تغییر یکسان = بدون خواندن دوباره؛ در غیر این صورت هش SHA-256.
// - هیچ فایلی نوشته، جابه‌جا یا حذف نمی‌شود.
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import type { WatchedFolder } from "../types";
import { IMPORT_EXTS, IMPORT_MAX_BYTES } from "./readers";
import { DATA_DIR } from "./paths";

const MAX_FILES = 5000;
const MAX_DEPTH = 8;

export class FolderError extends Error {}

/** اعتبارسنجی پوشه پیش از ثبت */
export async function validateFolderPath(input: string): Promise<string> {
  if (typeof input !== "string" || !input.trim()) throw new FolderError("مسیر پوشه را وارد کنید.");
  let p = input.trim();
  if (p.startsWith("~/")) p = path.join(os.homedir(), p.slice(2));
  if (!path.isAbsolute(p)) throw new FolderError("مسیر باید کامل باشد (مثل /Users/…/Documents/Projects).");
  let real: string;
  try {
    real = await fsp.realpath(p);
  } catch {
    throw new FolderError("این پوشه وجود ندارد یا قابل دسترسی نیست.");
  }
  const st = await fsp.stat(real);
  if (!st.isDirectory()) throw new FolderError("این مسیر پوشه نیست.");
  if (real === path.parse(real).root || real === os.homedir()) throw new FolderError("کل دیسک یا پوشه خانه قابل پیوند نیست؛ یک زیرپوشه مشخص انتخاب کنید.");
  const dataReal = fs.existsSync(DATA_DIR) ? await fsp.realpath(DATA_DIR) : DATA_DIR;
  if (real === dataReal || real.startsWith(dataReal + path.sep) || dataReal.startsWith(real + path.sep)) throw new FolderError("پوشه داده خود SNP قابل پیوند نیست.");
  return real;
}

/** مسیر مطلق امن یک فایل درون پوشه ثبت‌شده؛ در غیر این صورت خطا */
export async function safeFolderFile(folder: WatchedFolder, rel: string): Promise<string> {
  if (typeof rel !== "string" || !rel || rel.includes("\0") || path.isAbsolute(rel)) throw new FolderError("مسیر فایل نامعتبر است.");
  const root = await fsp.realpath(folder.path);
  const abs = path.resolve(root, rel);
  if (!abs.startsWith(root + path.sep)) throw new FolderError("خروج از پوشه مجاز نیست.");
  const lst = await fsp.lstat(abs).catch(() => null);
  if (!lst || !lst.isFile() || lst.isSymbolicLink()) throw new FolderError("فایل پیدا نشد یا پیوند نمادین است.");
  const real = await fsp.realpath(abs);
  if (!real.startsWith(root + path.sep)) throw new FolderError("خروج از پوشه مجاز نیست.");
  if (!IMPORT_EXTS.includes(path.extname(real).toLowerCase())) throw new FolderError("قالب فایل پشتیبانی نمی‌شود.");
  return real;
}

export interface ScanResult {
  scanned: number;
  added: string[];
  changed: string[];
  unchanged: number;
  removed: string[];
  hashed: number;
  truncated: boolean;
  files: WatchedFolder["files"];
}

async function hashFile(abs: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash("sha256");
    fs.createReadStream(abs, { flags: "r" })
      .on("data", (c) => h.update(c))
      .on("end", () => resolve(h.digest("hex")))
      .on("error", reject);
  });
}

export async function scanFolder(folder: WatchedFolder, now = new Date().toISOString()): Promise<ScanResult> {
  const root = await fsp.realpath(folder.path);
  const prev = folder.files || {};
  const files: WatchedFolder["files"] = {};
  const res: ScanResult = { scanned: 0, added: [], changed: [], unchanged: 0, removed: [], hashed: 0, truncated: false, files };
  const walk = async (dir: string, depth: number) => {
    if (depth > MAX_DEPTH || res.scanned >= MAX_FILES) return;
    let entries: fs.Dirent[];
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (e.name.startsWith(".") || e.name === "node_modules") continue;
      const abs = path.join(dir, e.name);
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) {
        await walk(abs, depth + 1);
        continue;
      }
      if (!e.isFile() || !IMPORT_EXTS.includes(path.extname(e.name).toLowerCase())) continue;
      if (res.scanned >= MAX_FILES) {
        res.truncated = true;
        return;
      }
      res.scanned += 1;
      const st = await fsp.stat(abs);
      if (st.size > IMPORT_MAX_BYTES) continue;
      const rel = path.relative(root, abs);
      const old = prev[rel];
      if (old && old.size === st.size && old.mtimeMs === st.mtimeMs) {
        files[rel] = old;
        res.unchanged += 1;
        continue;
      }
      const sha256 = await hashFile(abs);
      res.hashed += 1;
      files[rel] = { sha256, size: st.size, mtimeMs: st.mtimeMs, seenAt: now, importedSha: old?.importedSha };
      if (!old) res.added.push(rel);
      else if (old.sha256 !== sha256) res.changed.push(rel);
      else res.unchanged += 1;
    }
  };
  await walk(root, 0);
  for (const rel of Object.keys(prev)) if (!files[rel]) res.removed.push(rel);
  return res;
}
