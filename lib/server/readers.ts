// خواندن فایل‌های ورودی مرکز دریافت. فقط قالب‌های مجاز، با سقف حجم؛ محتوا فقط «داده» است.
/* eslint-disable @typescript-eslint/no-explicit-any */
import zlib from "node:zlib";
import path from "node:path";
import type { InputLine } from "../extract/extract";

export const IMPORT_MAX_BYTES = 20 * 1024 * 1024;
export const IMPORT_EXTS = [".md", ".markdown", ".txt", ".json", ".html", ".htm", ".docx", ".pdf"];

export interface ReadResult {
  ok: boolean;
  error?: string;
  kind: string;
  title: string;
  text: string;
  lines?: InputLine[];
  warnings: string[];
}

export function readImportFile(fileName: string, buf: Buffer): ReadResult {
  const ext = path.extname(fileName).toLowerCase();
  const title = path.basename(fileName, ext).slice(0, 150) || "فایل";
  const fail = (error: string): ReadResult => ({ ok: false, error, kind: "فایل", title, text: "", warnings: [] });
  if (!IMPORT_EXTS.includes(ext)) return fail(`قالب «${ext || "بدون پسوند"}» پشتیبانی نمی‌شود. قالب‌های مجاز: ${IMPORT_EXTS.join("، ")}`);
  if (buf.length > IMPORT_MAX_BYTES) return fail("حجم فایل بیش از ۲۰ مگابایت است.");
  if (buf.length === 0) return fail("فایل خالی است.");
  try {
    switch (ext) {
      case ".md":
      case ".markdown":
      case ".txt": {
        const text = decodeText(buf);
        const chatgpt = /(snp[- ]?handoff|خلاصه برای snp|chatgpt)/i.test(text.slice(0, 600));
        return { ok: true, kind: chatgpt ? "خلاصه ChatGPT" : "فایل", title, text, warnings: [] };
      }
      case ".json":
        return readTelegramJson(buf, title);
      case ".html":
      case ".htm":
        return readTelegramHtml(buf, title);
      case ".docx":
        return readDocx(buf, title);
      case ".pdf":
        return readPdf(buf, title);
    }
  } catch (e) {
    return fail(`فایل خوانده نشد: ${(e as Error).message}`);
  }
  return fail("قالب ناشناخته");
}

function decodeText(buf: Buffer): string {
  let s = buf.toString("utf8");
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
  return s.replace(/\r\n/g, "\n");
}

/* ---------- تلگرام ---------- */

function flattenTg(t: any): string {
  if (typeof t === "string") return t;
  if (Array.isArray(t)) return t.map((x) => (typeof x === "string" ? x : x?.text || "")).join("");
  return "";
}

/** خروجی JSON تلگرام دسکتاپ (result.json) — تاریخ هر پیام تاریخ رویداد همان سطر است */
function readTelegramJson(buf: Buffer, title: string): ReadResult {
  const j = JSON.parse(decodeText(buf));
  const chats: any[] = Array.isArray(j?.messages) ? [j] : Array.isArray(j?.chats?.list) ? j.chats.list : [];
  if (!chats.length) return { ok: false, error: "این فایل JSON خروجی تلگرام نیست (فیلد messages پیدا نشد).", kind: "خروجی تلگرام", title, text: "", warnings: [] };
  const lines: InputLine[] = [];
  let skipped = 0;
  for (const chat of chats) {
    for (const m of chat.messages || []) {
      if (m?.type !== "message") {
        skipped += 1;
        continue;
      }
      const text = flattenTg(m.text).trim();
      if (!text) {
        skipped += 1;
        continue;
      }
      const date = typeof m.date === "string" && /^\d{4}-\d{2}-\d{2}/.test(m.date) ? m.date.slice(0, 10) : undefined;
      for (const part of text.split(/\n+/)) if (part.trim()) lines.push({ text: part.trim(), date, author: typeof m.from === "string" ? m.from.slice(0, 60) : undefined });
    }
  }
  const name = chats.length === 1 && chats[0].name ? String(chats[0].name).slice(0, 100) : title;
  const text = lines.map((l) => `[${l.date || "?"}] ${l.author ? l.author + ": " : ""}${l.text}`).join("\n");
  return { ok: true, kind: "خروجی تلگرام", title: `تلگرام — ${name}`, text, lines, warnings: skipped ? [`${skipped} پیام غیرمتنی (عکس، فایل، سرویس) نادیده گرفته شد.`] : [] };
}

/** خروجی HTML تلگرام (messages.html) — حالت ساده: متن پیام‌ها با تاریخ */
function readTelegramHtml(buf: Buffer, title: string): ReadResult {
  const html = decodeText(buf);
  const lines: InputLine[] = [];
  const re = /<div class="message default[^"]*"[\s\S]*?(?:title="(\d{2})\.(\d{2})\.(\d{4})[^"]*")?[\s\S]*?(?:<div class="from_name">\s*([\s\S]*?)\s*<\/div>)?[\s\S]*?<div class="text">([\s\S]*?)<\/div>/g;
  let lastAuthor: string | undefined;
  for (const m of html.matchAll(re)) {
    const date = m[3] ? `${m[3]}-${m[2]}-${m[1]}` : undefined;
    if (m[4]) lastAuthor = htmlText(m[4]).trim().slice(0, 60);
    const text = htmlText(m[5]).trim();
    for (const part of text.split(/\n+/)) if (part.trim()) lines.push({ text: part.trim(), date, author: lastAuthor });
  }
  if (!lines.length) {
    const text = htmlText(html);
    return { ok: true, kind: "فایل", title, text, warnings: ["ساختار پیام تلگرام پیدا نشد؛ متن صفحه به‌صورت ساده خوانده شد."] };
  }
  return { ok: true, kind: "خروجی تلگرام", title: `تلگرام — ${title}`, text: lines.map((l) => `[${l.date || "?"}] ${l.author ? l.author + ": " : ""}${l.text}`).join("\n"), lines, warnings: [] };
}

function htmlText(s: string): string {
  return s
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h\d|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n");
}

/* ---------- DOCX (ZIP + XML، بدون وابستگی) ---------- */

export function unzipEntry(buf: Buffer, name: string): Buffer | null {
  // پایان دایرکتوری مرکزی
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("ساختار ZIP معتبر نیست");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("دایرکتوری ZIP خراب است");
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28);
    const xlen = buf.readUInt16LE(p + 30);
    const clen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const ename = buf.toString("utf8", p + 46, p + 46 + nlen);
    if (ename === name) {
      if (usize > 200 * 1024 * 1024) throw new Error("محتوای فشرده بیش از حد بزرگ است");
      const lnl = buf.readUInt16LE(local + 26);
      const lxl = buf.readUInt16LE(local + 28);
      const start = local + 30 + lnl + lxl;
      const data = buf.subarray(start, start + csize);
      if (method === 0) return Buffer.from(data);
      if (method === 8) return zlib.inflateRawSync(data, { maxOutputLength: 200 * 1024 * 1024 });
      throw new Error("روش فشرده‌سازی پشتیبانی نمی‌شود");
    }
    p += 46 + nlen + xlen + clen;
  }
  return null;
}

function readDocx(buf: Buffer, title: string): ReadResult {
  const xml = unzipEntry(buf, "word/document.xml");
  if (!xml) return { ok: false, error: "word/document.xml در فایل نیست؛ DOCX معتبر نیست.", kind: "فایل", title, text: "", warnings: [] };
  const s = xml.toString("utf8");
  const text = s
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<w:br[^>]*\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<w:numPr>[\s\S]*?<\/w:numPr>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { ok: true, kind: "فایل", title, text, warnings: [] };
}

/* ---------- PDF (بهترین تلاش؛ بدون OCR) ---------- */

function readPdf(buf: Buffer, title: string): ReadResult {
  const raw = buf.toString("latin1");
  if (!raw.startsWith("%PDF")) return { ok: false, error: "فایل PDF معتبر نیست.", kind: "فایل", title, text: "", warnings: [] };
  const chunks: string[] = [];
  const re = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  for (const m of raw.matchAll(re)) {
    const header = raw.slice(Math.max(0, m.index! - 300), m.index!);
    let data = Buffer.from(m[1], "latin1");
    if (/FlateDecode/.test(header)) {
      try {
        data = zlib.inflateSync(data);
      } catch {
        continue;
      }
    }
    const s = data.toString("latin1");
    if (!/BT[\s\S]*ET/.test(s)) continue;
    for (const t of s.matchAll(/\[(.*?)\]\s*TJ|\((.*?)\)\s*Tj/g)) {
      const part = t[1] ? [...t[1].matchAll(/\((.*?)\)/g)].map((x) => x[1]).join("") : t[2];
      chunks.push(part.replace(/\\([nrtbf()\\])/g, (_, c) => ({ n: "\n", r: "", t: "\t", b: "", f: "", "(": "(", ")": ")", "\\": "\\" })[c as "n"] ?? c));
    }
    chunks.push("\n");
  }
  const text = chunks.join("").replace(/\n{3,}/g, "\n\n").trim();
  const letters = (text.match(/\p{L}/gu) || []).length;
  if (letters < 30) {
    return {
      ok: true,
      kind: "فایل",
      title,
      text: "",
      warnings: ["متن این PDF قابل استخراج نیست (احتمالاً اسکن‌شده یا با قلم فارسی کدگذاری‌شده). فایل به‌عنوان منبع ذخیره می‌شود؛ خلاصه را در کادر متن بچسبانید."],
    };
  }
  return { ok: true, kind: "فایل", title, text, warnings: ["استخراج PDF ساده است؛ ترتیب سطرها را در پیش‌نمایش بررسی کنید."] };
}
