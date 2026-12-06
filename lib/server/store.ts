import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { BACKUP_DIR, DATA_DIR, DB_FILE, FILES_DIR, TMP_DIR } from "./paths";
import { applyOp, OpError, emptyDB, defaultSettings } from "./ops";
import { seedDemo } from "./seed";
import { migrateV1toV2, reportToText } from "./migrate";
import type { DB, Op, OpResult } from "../types";
import { COLLECTIONS } from "../schema";

interface Persisted extends DB {
  processedOps?: Record<string, { at: string; result: OpResult }>;
}

const G = globalThis as unknown as { __vetbi?: { db: Persisted | null; chain: Promise<unknown>; loading?: Promise<Persisted> | null } };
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
  db.migrations ||= [];
  const d = defaultSettings();
  const s = (db.settings || {}) as Partial<DB["settings"]>;
  db.settings = {
    userName: s.userName || d.userName,
    irrUnit: s.irrUnit === "rial" ? "rial" : "toman",
    mode: s.mode === "demo" ? "demo" : "real",
    selfApprovalPolicy: !!s.selfApprovalPolicy,
    lastReviewAt: s.lastReviewAt,
    reviewLog: Array.isArray(s.reviewLog) ? s.reviewLog : [],
    staleDays: Number.isInteger(s.staleDays) ? s.staleDays! : d.staleDays,
    lifecycles: s.lifecycles && typeof s.lifecycles === "object" ? s.lifecycles : d.lifecycles,
    folders: Array.isArray(s.folders) ? s.folders : [],
    ai: { enabled: !!s.ai?.enabled, allowConfidential: !!s.ai?.allowConfidential, provider: s.ai?.provider },
    ...(s.people ? { people: s.people } : {}),
  };
  return db;
}

const stampNow = () => new Date().toISOString().replace(/[:.]/g, "-");

/**
 * داده نسخه ۱ را به ۲ می‌برد: اول نسخه کامل قبلی در backups ذخیره می‌شود،
 * گزارش مهاجرت کنار آن نوشته می‌شود و اگر کنترل‌های تطبیق رد شوند هیچ چیز نوشته نمی‌شود.
 */
async function migrateFile(raw: unknown): Promise<Persisted> {
  const stamp = stampNow();
  const backupFile = `pre-migration-v1-${stamp}.json`;
  const reportFile = `migration-report-${stamp}.txt`;
  await fsp.writeFile(path.join(BACKUP_DIR, backupFile), JSON.stringify(raw, null, 1), "utf8");
  const { db, report } = migrateV1toV2(raw);
  await fsp.writeFile(path.join(BACKUP_DIR, reportFile), reportToText(report) + "\n\n" + JSON.stringify(report, null, 1), "utf8");
  if (!report.ok) {
    throw new Error(`مهاجرت متوقف شد؛ کنترل تطبیق رد شد. داده نسخه ۱ دست‌نخورده است. گزارش: ${reportFile}`);
  }
  db.migrations = [...(db.migrations || []), { from: 1, to: 2, at: report.at, backupFile, reportFile }];
  return db as Persisted;
}

/**
 * بارگذاری یک‌باره: درخواست‌های هم‌زمان در شروع برنامه منتظر همان بارگذاری می‌مانند
 * (مهاجرت یا ساخت داده اولیه فقط یک بار اجرا می‌شود).
 */
export async function loadDB(): Promise<Persisted> {
  if (state.db) return state.db;
  if (!state.loading) {
    state.loading = (async () => {
      await ensureDirs();
      let db: Persisted;
      if (fs.existsSync(DB_FILE)) {
        const raw = JSON.parse(await fsp.readFile(DB_FILE, "utf8"));
        if (raw?.schemaVersion === 1) {
          db = normalize(await migrateFile(raw));
          await writeAtomic(db);
        } else {
          db = normalize(raw);
        }
      } else {
        db = normalize(emptyDB() as Persisted);
        seedDemo(db);
        await writeAtomic(db);
      }
      state.db = db;
      return db;
    })();
  }
  try {
    return await state.loading;
  } finally {
    state.loading = null;
  }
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
  const tmp = path.join(TMP_DIR, `db-${process.pid}-${Date.now()}-${crypto.randomUUID()}.json`);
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
        return { ok: false, code: e.code, error: e.message, current: e.current, duplicateOf: e.duplicateOf, conflicts: e.conflicts };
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
export async function restoreDB(incoming: unknown): Promise<{ ok: boolean; error?: string; backup?: string; migrated?: boolean }> {
  return withLock(async () => {
    let x = incoming as Persisted;
    if (!x || typeof x !== "object" || !x.data || typeof x.data !== "object" || ![1, 2].includes((x as { schemaVersion: number }).schemaVersion)) {
      return { ok: false, error: "فایل پشتیبان معتبر نیست (نسخه یا ساختار ناشناخته)." };
    }
    await ensureDirs();
    let migrated = false;
    if ((x as { schemaVersion: number }).schemaVersion === 1) {
      try {
        x = await migrateFile(x);
        migrated = true;
      } catch (e) {
        return { ok: false, error: (e as Error).message };
      }
    }
    for (const c of COLLECTIONS) {
      if (x.data[c] !== undefined && !Array.isArray(x.data[c])) return { ok: false, error: `بخش ${c} معتبر نیست.` };
      for (const r of x.data[c] || []) {
        if (!r || typeof r.id !== "string" || typeof r.version !== "number") return { ok: false, error: `رکورد نامعتبر در بخش ${c}.` };
      }
    }
    const backupName = `before-restore-${stampNow()}.json`;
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
      summary: `بازیابی کامل از فایل پشتیبان${migrated ? " نسخه ۱ (پس از مهاجرت)" : ""} (نسخه قبلی در ${backupName})`,
    });
    await writeAtomic(db);
    state.db = db;
    return { ok: true, backup: backupName, migrated };
  });
}

/** برای آزمون‌ها: پاک کردن حافظه تا بارگذاری دوباره از دیسک انجام شود (شبیه اجرای مجدد برنامه) */
export function resetMemory() {
  state.db = null;
  state.loading = null;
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
