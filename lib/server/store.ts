import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { BACKUP_DIR, DATA_DIR, DB_FILE, FILES_DIR, TMP_DIR } from "./paths";
import { applyOp, OpError, emptyDB } from "./ops";
import { seedDemo } from "./seed";
import type { DB, Op, OpResult } from "../types";
import { COLLECTIONS } from "../schema";

interface Persisted extends DB {
  processedOps?: Record<string, { at: string; result: OpResult }>;
}

const G = globalThis as unknown as { __vetbi?: { db: Persisted | null; chain: Promise<unknown> } };
if (!G.__vetbi) G.__vetbi = { db: null, chain: Promise.resolve() };
const state = G.__vetbi;

/** همه نوشتن‌ها پشت سر هم اجرا می‌شوند تا هیچ تغییری روی تغییر دیگر بازنویسی نشود */
export function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = state.chain.then(fn, fn);
  state.chain = run.catch(() => undefined);
  return run;
}

async function ensureDirs() {
  for (const d of [DATA_DIR, FILES_DIR, BACKUP_DIR, TMP_DIR]) await fsp.mkdir(d, { recursive: true });
}

function normalize(db: Persisted): Persisted {
  for (const c of COLLECTIONS) if (!Array.isArray(db.data[c])) db.data[c] = [];
  db.audit ||= [];
  db.counters ||= {};
  db.processedOps ||= {};
  const s = db.settings || ({} as DB["settings"]);
  db.settings = {
    userName: s.userName || "مدیر طرح",
    people: Array.isArray(s.people) ? s.people : [],
    irrUnit: s.irrUnit === "rial" ? "rial" : "toman",
    mode: s.mode === "demo" ? "demo" : "real",
    selfApprovalPolicy: !!s.selfApprovalPolicy,
    lastReportAt: s.lastReportAt,
  };
  return db;
}

export async function loadDB(): Promise<Persisted> {
  if (state.db) return state.db;
  await ensureDirs();
  let db: Persisted;
  if (fs.existsSync(DB_FILE)) {
    const raw = await fsp.readFile(DB_FILE, "utf8");
    db = normalize(JSON.parse(raw));
  } else {
    db = normalize(emptyDB() as Persisted);
    seedDemo(db);
    await writeAtomic(db);
  }
  state.db = db;
  return db;
}

async function dailyBackup() {
  if (!fs.existsSync(DB_FILE)) return;
  const day = new Date().toISOString().slice(0, 10);
  const target = path.join(BACKUP_DIR, `db-${day}.json`);
  if (fs.existsSync(target)) return;
  await fsp.copyFile(DB_FILE, target);
  // فقط ۳۰ نسخه روزانه آخر نگه داشته می‌شود
  const all = (await fsp.readdir(BACKUP_DIR)).filter((f) => /^db-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  for (const f of all.slice(0, Math.max(0, all.length - 30))) await fsp.unlink(path.join(BACKUP_DIR, f));
}

async function writeAtomic(db: Persisted) {
  await ensureDirs();
  const tmp = path.join(TMP_DIR, `db-${process.pid}-${Date.now()}.json`);
  const fh = await fsp.open(tmp, "w");
  try {
    await fh.writeFile(JSON.stringify(db, null, 1), "utf8");
    await fh.sync();
  } finally {
    await fh.close();
  }
  await fsp.rename(tmp, DB_FILE);
}

/** نسخه قابل ارسال به رابط (بدون شناسه‌های عملیات داخلی) */
export function publicDB(db: Persisted): DB {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { processedOps, ...rest } = db;
  return { ...rest, audit: db.audit.slice(-4000) };
}

/**
 * اجرای یک عملیات با:
 *  - شناسه یکتا (تلاش مجدد با همان opId رکورد تکراری نمی‌سازد)
 *  - اجرای روی کپی و ذخیره اتمی (یا همه تغییرات ذخیره می‌شود یا هیچ‌کدام)
 */
export async function execute(opId: string, op: Op): Promise<OpResult> {
  if (!opId || typeof opId !== "string" || opId.length > 100) {
    return { ok: false, code: "invalid", error: "شناسه عملیات نامعتبر است" };
  }
  return withLock(async () => {
    const db = await loadDB();
    const prev = db.processedOps![opId];
    if (prev) return { ...prev.result, replayed: true };

    const draft = structuredClone(db) as Persisted;
    let result: OpResult;
    try {
      result = applyOp(draft, op, new Date().toISOString());
    } catch (e) {
      if (e instanceof OpError) {
        return { ok: false, code: e.code, error: e.message, current: e.current, duplicateOf: e.duplicateOf };
      }
      console.error(e);
      return { ok: false, code: "server", error: "خطای داخلی در اعمال تغییر؛ هیچ تغییری ذخیره نشد." };
    }
    draft.rev += 1;
    draft.updatedAt = new Date().toISOString();
    result.rev = draft.rev;
    draft.processedOps![opId] = { at: draft.updatedAt, result };
    const keys = Object.keys(draft.processedOps!);
    if (keys.length > 3000) for (const k of keys.slice(0, keys.length - 3000)) delete draft.processedOps![k];

    await dailyBackup();
    await writeAtomic(draft); // اگر نوشتن شکست بخورد، حافظه تغییر نمی‌کند و خطا گزارش می‌شود
    state.db = draft;
    return result;
  });
}

/** جایگزینی کامل داده‌ها از فایل پشتیبان JSON (پس از گرفتن نسخه از وضعیت فعلی) */
export async function restoreDB(incoming: unknown): Promise<{ ok: boolean; error?: string; backup?: string }> {
  return withLock(async () => {
    const x = incoming as Persisted;
    if (!x || typeof x !== "object" || x.schemaVersion !== 1 || !x.data || typeof x.data !== "object") {
      return { ok: false, error: "فایل پشتیبان معتبر نیست (نسخه یا ساختار ناشناخته)." };
    }
    for (const c of COLLECTIONS) {
      if (x.data[c] !== undefined && !Array.isArray(x.data[c])) return { ok: false, error: `بخش ${c} معتبر نیست.` };
      for (const r of x.data[c] || []) {
        if (!r || typeof r.id !== "string" || typeof r.version !== "number") {
          return { ok: false, error: `رکورد نامعتبر در بخش ${c}.` };
        }
      }
    }
    await ensureDirs();
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backupName = `before-restore-${stamp}.json`;
    if (fs.existsSync(DB_FILE)) await fsp.copyFile(DB_FILE, path.join(BACKUP_DIR, backupName));
    const db = normalize(structuredClone(x));
    db.processedOps = {};
    db.rev = (state.db?.rev || 0) + 1;
    db.updatedAt = new Date().toISOString();
    db.audit.push({
      id: crypto.randomUUID(),
      at: db.updatedAt,
      by: db.settings.userName,
      op: "restore",
      collection: "system",
      summary: `بازیابی کامل از فایل پشتیبان (نسخه قبلی در ${backupName})`,
    });
    await writeAtomic(db);
    state.db = db;
    return { ok: true, backup: backupName };
  });
}

/** ثبت مستقیم تغییر (برای بارگذاری فایل که خارج از applyOp انجام می‌شود) */
export async function mutate(opId: string, fn: (db: Persisted, now: string) => OpResult): Promise<OpResult> {
  return withLock(async () => {
    const db = await loadDB();
    const prev = db.processedOps![opId];
    if (prev) return { ...prev.result, replayed: true };
    const draft = structuredClone(db) as Persisted;
    let result: OpResult;
    try {
      result = fn(draft, new Date().toISOString());
    } catch (e) {
      if (e instanceof OpError) return { ok: false, code: e.code, error: e.message, duplicateOf: e.duplicateOf };
      console.error(e);
      return { ok: false, code: "server", error: "خطای داخلی؛ هیچ تغییری ذخیره نشد." };
    }
    draft.rev += 1;
    draft.updatedAt = new Date().toISOString();
    result.rev = draft.rev;
    draft.processedOps![opId] = { at: draft.updatedAt, result };
    await dailyBackup();
    await writeAtomic(draft);
    state.db = draft;
    return result;
  });
}

export async function wasProcessed(opId: string): Promise<OpResult | null> {
  const db = await loadDB();
  const p = db.processedOps?.[opId];
  return p ? { ...p.result, replayed: true } : null;
}
