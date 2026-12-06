// قواعد کسب‌وکار سمت سرور. این فایل خالص است (بدون دسترسی به دیسک) تا قابل آزمون باشد.
/* eslint-disable @typescript-eslint/no-explicit-any */
import crypto from "node:crypto";
import { ACTION_OPEN, COLLECTIONS, DEFAULT_LIFECYCLES, ENTITIES, FIELD_MAP, SOURCE_KINDS, lifecycleFor, type CollectionKey, type FieldDef, type StageDef } from "../schema";
import type { Allocation, AuditEvent, DB, OpResult, Op, Proposal, Rec, Settings } from "../types";
import { allocatedToInvoice, allocatedToTarget, invoiceTotal, isIssued, isVoid } from "../calc";

export class OpError extends Error {
  constructor(
    public code: "conflict" | "invalid" | "notfound" | "duplicate",
    message: string,
    public current?: Rec,
    public duplicateOf?: string,
    public conflicts?: { key: string; message: string }[],
  ) {
    super(message);
  }
}

export function defaultSettings(): Settings {
  return {
    userName: "مدیرعامل",
    irrUnit: "toman",
    mode: "real",
    selfApprovalPolicy: false,
    reviewLog: [],
    staleDays: 14,
    lifecycles: structuredClone(DEFAULT_LIFECYCLES),
    folders: [],
    ai: { enabled: false, allowConfidential: false },
  };
}

export function emptyDB(): DB {
  const data = Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as DB["data"];
  return { schemaVersion: 2, rev: 0, updatedAt: new Date().toISOString(), counters: {}, settings: defaultSettings(), data, audit: [], migrations: [] };
}

/* ---------------- ابزارها ---------------- */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const SENSITIVE_KINDS = new Set(["تأیید", "تغییر دامنه"]);
const FINANCE = new Set<CollectionKey>(["contracts", "billing", "budgets", "commitments", "expenses", "invoices", "receipts", "payments", "renewals"]);
/** فیلدهای غیرفرمی مجاز برای ورود (توسط عملیات ساخته می‌شوند) */
const EXTRA_KEYS: Partial<Record<CollectionKey, string[]>> = {
  actions: ["eventId", "origin", "sourceIds"],
  events: ["sourceIds", "items"],
  decisions: ["approvalType", "sourceIds"],
  milestones: ["sourceIds"],
  risks: ["sourceIds"],
  sources: ["text", "sha256", "importId", "fileName"],
};

export function nextId(db: DB, collection: CollectionKey, demo: boolean): string {
  const ent = ENTITIES[collection];
  const key = (demo ? "demo:" : "") + collection;
  const n = (db.counters[key] || 0) + 1;
  db.counters[key] = n;
  return `${ent.prefix}-${demo ? "D" : ""}${String(n).padStart(demo ? 3 : 4, "0")}`;
}

function find(db: DB, collection: CollectionKey, id: string): Rec {
  const r = db.data[collection].find((x) => x.id === id);
  if (!r) throw new OpError("notfound", "رکورد پیدا نشد؛ ممکن است در پنجره دیگری تغییر کرده باشد.");
  return r;
}

function checkVersion(r: Rec, baseVersion: number) {
  if (r.version !== baseVersion) {
    throw new OpError("conflict", `این رکورد پس از باز شدن شما تغییر کرده است (نسخه شما ${baseVersion}، نسخه فعلی ${r.version}). تغییرات جدید را ببینید و دوباره اعمال کنید.`, r);
  }
}

export const isEmpty = (v: any) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);
const sameValue = (a: any, b: any) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const today = (now: string) => now.slice(0, 10);

function coerceField(db: DB, f: FieldDef, v: any, demo: boolean): any {
  if (isEmpty(v)) return f.type === "refs" ? [] : f.type === "bool" ? false : null;
  switch (f.type) {
    case "text":
    case "textarea":
    case "person":
    case "phone":
    case "email":
      if (typeof v !== "string") throw new OpError("invalid", `مقدار «${f.label}» باید متن باشد.`);
      if (v.length > 20000) throw new OpError("invalid", `«${f.label}» بیش از حد طولانی است.`);
      return v.trim();
    case "select":
      if (typeof v !== "string") throw new OpError("invalid", `مقدار «${f.label}» نامعتبر است.`);
      {
        const opts = f.dynamic === "projectTypes" ? Object.keys(db.settings.lifecycles) : f.options;
        if (opts && !opts.includes(v)) throw new OpError("invalid", `گزینه «${v}» برای «${f.label}» مجاز نیست.`);
      }
      return v;
    case "currency":
      if (!["IRR", "USD", "EUR"].includes(v)) throw new OpError("invalid", "ارز نامعتبر است.");
      return v;
    case "date":
      if (typeof v !== "string" || !ISO_DATE.test(v)) throw new OpError("invalid", `تاریخ «${f.label}» نامعتبر است.`);
      return v;
    case "money":
      if (typeof v !== "number" || !Number.isSafeInteger(v)) throw new OpError("invalid", `مبلغ «${f.label}» باید عدد صحیح معتبر باشد.`);
      return v;
    case "number":
      if (typeof v !== "number" || !Number.isFinite(v) || v < 0) throw new OpError("invalid", `«${f.label}» باید عدد مثبت باشد.`);
      return v;
    case "bool":
      return !!v;
    case "ref": {
      if (typeof v !== "string") throw new OpError("invalid", `ارجاع «${f.label}» نامعتبر است.`);
      const t = db.data[f.ref!].find((x) => x.id === v);
      if (!t) throw new OpError("invalid", `رکورد مرتبط «${v}» برای «${f.label}» وجود ندارد.`);
      if (t.demo !== demo) throw new OpError("invalid", "داده نمایشی و واقعی به هم متصل نمی‌شوند.");
      return v;
    }
    case "refs": {
      if (!Array.isArray(v)) throw new OpError("invalid", `«${f.label}» نامعتبر است.`);
      const out: string[] = [];
      for (const id of v) {
        const t = db.data[f.ref!].find((x) => x.id === id);
        if (!t) throw new OpError("invalid", `رکورد مرتبط «${id}» وجود ندارد.`);
        if (t.demo !== demo) throw new OpError("invalid", "داده نمایشی و واقعی به هم متصل نمی‌شوند.");
        if (!out.includes(id)) out.push(id);
      }
      return out;
    }
  }
}

/** فقط فیلدهای تعریف‌شده پذیرفته می‌شوند؛ بقیه دور ریخته می‌شوند */
function cleanInput(db: DB, collection: CollectionKey, input: Record<string, any>, demo: boolean) {
  const ent = ENTITIES[collection];
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(input)) {
    const f = FIELD_MAP[collection][k];
    if (f) out[k] = coerceField(db, f, v, demo);
    else if ((EXTRA_KEYS[collection] || []).includes(k)) out[k] = v;
    else if (k === "projectId" && ent.project) out[k] = v;
  }
  return out;
}

function checkRequired(collection: CollectionKey, rec: Record<string, any>) {
  for (const f of ENTITIES[collection].fields) {
    if (f.required && isEmpty(rec[f.key])) throw new OpError("invalid", `«${f.label}» اجباری است.`);
  }
  if (ENTITIES[collection].projectRequired && !rec.projectId) throw new OpError("invalid", `${ENTITIES[collection].single} باید به یک پروژه وصل باشد.`);
}

function checkProject(db: DB, projectId: any, demo: boolean) {
  if (projectId === undefined || projectId === null || projectId === "") return undefined;
  if (typeof projectId !== "string") throw new OpError("invalid", "پروژه نامعتبر است.");
  const p = db.data.projects.find((x) => x.id === projectId);
  if (!p) throw new OpError("invalid", "پروژه انتخاب‌شده وجود ندارد.");
  if (p.demo !== demo) throw new OpError("invalid", "داده نمایشی و واقعی به هم متصل نمی‌شوند.");
  if (p.archived) throw new OpError("invalid", "پروژه بایگانی شده است.");
  return p;
}

function diff(before: Rec | null, after: Rec) {
  const skip = new Set(["version", "updatedAt", "updatedBy"]);
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after)]);
  const ch: { field: string; before: any; after: any }[] = [];
  for (const k of keys) {
    if (skip.has(k)) continue;
    const b = before ? before[k] : undefined;
    if (!sameValue(b, after[k])) ch.push({ field: k, before: b ?? null, after: after[k] ?? null });
  }
  return ch;
}

class Ctx {
  records: { collection: CollectionKey; record: Rec }[] = [];
  audit: AuditEvent[] = [];
  importId?: string;
  constructor(
    public db: DB,
    public now: string,
  ) {}
  get by() {
    return this.db.settings.userName;
  }
  get demo() {
    return this.db.settings.mode === "demo";
  }
  touched(collection: CollectionKey, record: Rec) {
    const i = this.records.findIndex((x) => x.collection === collection && x.record.id === record.id);
    if (i >= 0) this.records[i] = { collection, record };
    else this.records.push({ collection, record });
  }
  log(op: string, collection: CollectionKey, before: Rec | null, after: Rec, summary: string, reason?: string) {
    const ev: AuditEvent = {
      id: crypto.randomUUID(),
      at: this.now,
      by: this.by,
      op,
      collection,
      recordId: after.id,
      projectId: collection === "projects" ? after.id : after.projectId,
      demo: after.demo,
      summary,
      changes: diff(before, after),
      reason,
      ...(this.importId ? { importId: this.importId } : {}),
    };
    this.db.audit.push(ev);
    this.audit.push(ev);
  }
  result(): OpResult {
    return { ok: true, records: this.records, audit: this.audit };
  }
}

/* ---------------- قواعد هر نوع رکورد ---------------- */

function defaults(collection: CollectionKey, rec: Record<string, any>) {
  const d: Record<string, any> = {};
  if (ENTITIES[collection].fields.some((f) => f.key === "currency") && !rec.currency) d.currency = "IRR";
  const st: Partial<Record<CollectionKey, string>> = {
    objectives: "فعال",
    projects: "فعال",
    actions: "باز",
    milestones: "برنامه‌ریزی",
    decisions: "پیشنهاد",
    risks: "باز",
    invoices: "پیش‌نویس",
    expenses: "ثبت‌شده",
    receipts: "ثبت‌شده",
    payments: "ثبت‌شده",
    commitments: "باز",
    billing: "در انتظار شرط",
    renewals: "در انتظار تصمیم",
    contracts: "پیش‌نویس",
  };
  if (st[collection] && !rec.status) d.status = st[collection];
  if (collection === "receipts" || collection === "payments") {
    d.status = "ثبت‌شده";
    d.allocations = [];
  }
  if (collection === "commitments") d.status = "باز";
  if (collection === "projects") d.stageHistory = [];
  if (collection === "risks" && !rec.kind) d.kind = "ریسک";
  if (collection === "decisions" && !rec.kind) d.kind = "تصمیم";
  if (collection === "events" && !rec.kind) d.kind = "یادداشت";
  if (collection === "sources") {
    d.versions = [];
    if (!rec.kind) d.kind = "یادداشت";
    if (!rec.confidentiality) d.confidentiality = "داخلی";
  }
  return d;
}

function wouldCycle(db: DB, collection: "projects" | "objectives", id: string, parentId?: string) {
  let cur = parentId;
  const seen = new Set<string>();
  while (cur) {
    if (cur === id || seen.has(cur)) return true;
    seen.add(cur);
    cur = db.data[collection].find((x) => x.id === cur)?.parentId;
  }
  return false;
}

function businessRules(db: DB, collection: CollectionKey, before: Rec | null, after: Rec, ctx: Ctx, reason?: string) {
  // موعد مبنا: اولین موعد ثبت‌شده مبنا می‌شود و بعداً فقط با دلیل تغییر می‌کند
  if ((collection === "actions" || collection === "milestones") && !after.dueBaseline && after.due) after.dueBaseline = after.due;
  for (const f of ENTITIES[collection].fields) {
    if (f.guarded && before && !isEmpty(before[f.key]) && !sameValue(before[f.key], after[f.key]) && !reason?.trim()) {
      throw new OpError("invalid", `تغییر «${f.label}» فقط با ذکر دلیل ممکن است؛ برنامه مبنا بی‌ردپا تغییر نمی‌کند.`);
    }
  }

  switch (collection) {
    case "organizations": {
      const norm = (s: any) => String(s || "").trim().replace(/\s+/g, " ");
      const dup = db.data.organizations.find((c) => c.id !== after.id && !c.archived && c.demo === after.demo && norm(c.name) === norm(after.name));
      if (dup) throw new OpError("duplicate", `سازمانی با همین نام قبلاً ثبت شده (${dup.id}).`, dup, dup.id);
      break;
    }
    case "contacts": {
      const norm = (s: any) => String(s || "").trim().replace(/\s+/g, " ");
      const dup = db.data.contacts.find((c) => c.id !== after.id && !c.archived && c.demo === after.demo && norm(c.name) === norm(after.name) && (c.organizationId || "") === (after.organizationId || ""));
      if (dup) throw new OpError("duplicate", `فردی با همین نام قبلاً ثبت شده (${dup.id}).`, dup, dup.id);
      break;
    }
    case "projects":
      if (before && before.stage !== after.stage) throw new OpError("invalid", "تغییر مرحله فقط از مسیر «تغییر مرحله» ممکن است.");
      if (after.parentId && wouldCycle(db, "projects", after.id, after.parentId)) throw new OpError("invalid", "پروژه نمی‌تواند زیرمجموعه خودش یا زیرپروژه‌هایش باشد.");
      if (before && before.type !== after.type && after.stage && !lifecycleFor(after.type, db.settings.lifecycles).some((s) => s.key === after.stage)) {
        // نوع عوض شد و مرحله فعلی در چرخه جدید نیست: مرحله نامعلوم می‌شود (حدس زده نمی‌شود)
        after.stageHistory = [...(after.stageHistory || []), { from: after.stage, to: "", at: ctx.now, by: ctx.by, checks: [], missing: [], exception: { reason: `تغییر نوع به «${after.type}»`, approver: ctx.by } }];
        delete after.stage;
      }
      break;
    case "objectives":
      if (after.parentId && wouldCycle(db, "objectives", after.id, after.parentId)) throw new OpError("invalid", "هدف نمی‌تواند زیرمجموعه خودش باشد.");
      break;
    case "actions":
      if (after.status === "مسدود" && before?.status !== "مسدود" && !openBlockerFor(db, after.id)) {
        throw new OpError("invalid", "برای مسدود کردن اقدام از «مسدود کردن» استفاده کنید تا دلیل و مسئول رفع مانع ثبت شود.");
      }
      if (after.status === "منتظر دیگران" && before?.status !== "منتظر دیگران" && !after.waitingSince) after.waitingSince = today(ctx.now);
      if (after.status === "انجام‌شده" && before?.status !== "انجام‌شده") after.completedAt = ctx.now;
      if (after.status !== "انجام‌شده" && before?.status === "انجام‌شده") delete after.completedAt;
      break;
    case "milestones":
      if (after.status === "پذیرفته‌شده") {
        if (!after.acceptedBy) throw new OpError("invalid", "نام پذیرنده را وارد کنید؛ پذیرش بدون پذیرنده ثبت نمی‌شود.");
        if (!after.acceptedAt) after.acceptedAt = today(ctx.now);
        if (before?.status !== "پذیرفته‌شده") {
          // پذیرش فقط «آماده بررسی مطالبه» می‌سازد؛ صورتحساب صادر نمی‌شود
          for (const b of db.data.billing) {
            if (b.milestoneId === after.id && !b.archived && b.status === "در انتظار شرط") {
              const old = { ...b };
              b.status = "آماده بررسی مطالبه";
              b.version += 1;
              b.updatedAt = ctx.now;
              ctx.touched("billing", b);
              ctx.log("update", "billing", old, b, `آماده بررسی مطالبه ${b.id} پس از پذیرش ${after.id}`);
            }
          }
        }
      }
      break;
    case "decisions":
      if (before && before.status === "مصوب") {
        for (const k of ["subject", "decision", "decider", "date"]) {
          if (!sameValue(before[k], after[k])) throw new OpError("invalid", "تصمیم مصوب مستقیم ویرایش نمی‌شود؛ از «اصلاح تصمیم» استفاده کنید تا نسخه قبلی حفظ شود.");
        }
      }
      if (before?.status === "جایگزین‌شده" && after.status !== "جایگزین‌شده") throw new OpError("invalid", "تصمیم جایگزین‌شده دوباره معتبر نمی‌شود.");
      if (after.status === "جایگزین‌شده" && before?.status !== "جایگزین‌شده") throw new OpError("invalid", "جایگزینی فقط از مسیر «اصلاح تصمیم» انجام می‌شود.");
      if (after.status === "مصوب" && before?.status !== "مصوب") checkApproval(db, after, ctx);
      break;
    case "invoices": {
      const dup = db.data.invoices.find((c) => c.id !== after.id && c.demo === after.demo && String(c.number).trim() === String(after.number).trim());
      if (dup) throw new OpError("duplicate", `صورتحساب با شماره «${after.number}» قبلاً ثبت شده (${dup.id}).`, undefined, dup.id);
      if (before) {
        if (isVoid(before)) throw new OpError("invalid", "صورتحساب ابطال‌شده قابل ویرایش نیست.");
        if (isIssued(before)) {
          for (const k of ["amount", "adjustments", "currency", "number"]) {
            if (!sameValue(before[k], after[k])) throw new OpError("invalid", "مبلغ و شماره صورتحساب صادرشده قابل تغییر نیست؛ آن را ابطال و صورتحساب اصلاحی صادر کنید.");
          }
          if (!isIssued(after) && after.status !== "ابطال‌شده") throw new OpError("invalid", "صورتحساب صادرشده به پیش‌نویس برنمی‌گردد.");
        }
        if (allocatedToInvoice(db, after.id) > invoiceTotal(after)) throw new OpError("invalid", "مبلغ جدید کمتر از دریافت‌های تخصیص‌یافته است.");
      }
      if (after.status === "ابطال‌شده" && before?.status !== "ابطال‌شده") throw new OpError("invalid", "برای ابطال از دکمه «ابطال» استفاده کنید تا دلیل ثبت شود.");
      break;
    }
    case "expenses":
      if (before) {
        if (isVoid(before)) throw new OpError("invalid", "هزینه ابطال‌شده قابل ویرایش نیست.");
        if (before.status === "تأییدشده" && (!sameValue(before.amount, after.amount) || before.currency !== after.currency)) {
          throw new OpError("invalid", "مبلغ هزینه تأییدشده قابل تغییر نیست؛ آن را ابطال و هزینه اصلاحی ثبت کنید.");
        }
      }
      if (after.status === "تأییدشده" && !after.approvedBy) throw new OpError("invalid", "برای هزینه تأییدشده، تأییدکننده را مشخص کنید.");
      if (after.status === "ابطال‌شده" && before?.status !== "ابطال‌شده") throw new OpError("invalid", "برای ابطال از دکمه «ابطال» استفاده کنید.");
      break;
    case "receipts":
    case "payments":
      if (before) {
        if (isVoid(before)) throw new OpError("invalid", "رکورد ابطال‌شده قابل ویرایش نیست.");
        if (!sameValue(before.amount, after.amount) || before.currency !== after.currency) {
          throw new OpError("invalid", "مبلغ دریافت/پرداخت ثبت‌شده تغییر نمی‌کند؛ آن را ابطال و رکورد اصلاحی ثبت کنید.");
        }
      }
      if ((after.amount || 0) <= 0) throw new OpError("invalid", "مبلغ باید بیشتر از صفر باشد.");
      break;
    case "commitments":
      if (before && before.status !== "باز") throw new OpError("invalid", "تعهد تبدیل‌شده یا ابطال‌شده قابل ویرایش نیست.");
      break;
  }
}

/** در موارد حساس (تأیید، تغییر دامنه) درخواست‌کننده همان تصویب‌کننده نهایی نیست، مگر سیاست مصوب فعال باشد */
function checkApproval(db: DB, d: Rec, ctx: Ctx) {
  if (!d.decider) d.decider = ctx.by;
  if (!d.date) d.date = today(ctx.now);
  if (SENSITIVE_KINDS.has(d.kind) && d.requester && d.requester.trim() === d.decider.trim() && !db.settings.selfApprovalPolicy) {
    throw new OpError("invalid", "در موارد حساس، درخواست‌کننده نمی‌تواند همان تصویب‌کننده نهایی باشد (مگر سیاست مصوب در تنظیمات فعال شده باشد).");
  }
}

/* ---------------- عملیات پایه ---------------- */

function create(ctx: Ctx, collection: CollectionKey, input: Record<string, any>, dedupeKey?: string, demoOverride?: boolean): Rec {
  const db = ctx.db;
  if (!COLLECTIONS.includes(collection)) throw new OpError("invalid", "نوع رکورد نامعتبر است.");
  if (collection === "imports") throw new OpError("invalid", "دسته ورود فقط از «مرکز دریافت» ساخته می‌شود.");
  const demo = demoOverride ?? ctx.demo;
  if (dedupeKey) {
    const existing = db.data[collection].find((r) => r.dedupeKey === dedupeKey && !r.archived);
    if (existing) throw new OpError("duplicate", "این مورد قبلاً ثبت شده است.", existing, existing.id);
  }
  const ent = ENTITIES[collection];
  const clean = cleanInput(db, collection, input, demo);
  if (ent.project) checkProject(db, input.projectId, demo);
  const rec: Rec = {
    ...defaults(collection, clean),
    ...Object.fromEntries(Object.entries(clean).filter(([, v]) => !isEmpty(v) && v !== false)),
    id: nextId(db, collection, demo),
    demo,
    version: 1,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    createdBy: ctx.by,
    updatedBy: ctx.by,
  } as Rec;
  for (const [k, v] of Object.entries(clean)) if (v === true) rec[k] = true;
  if (ent.project && input.projectId) rec.projectId = input.projectId;
  if (dedupeKey) rec.dedupeKey = dedupeKey;
  if (ctx.importId) rec.importId = ctx.importId;
  checkRequired(collection, rec);
  businessRules(db, collection, null, rec, ctx);
  db.data[collection].push(rec);
  ctx.touched(collection, rec);
  ctx.log("create", collection, null, rec, `ایجاد ${ent.single} ${rec.id}`);
  return rec;
}

function update(ctx: Ctx, collection: CollectionKey, id: string, baseVersion: number, patch: Record<string, any>, reason?: string) {
  const db = ctx.db;
  const r = find(db, collection, id);
  checkVersion(r, baseVersion);
  if (r.archived) throw new OpError("invalid", "رکورد بایگانی‌شده ویرایش نمی‌شود؛ ابتدا آن را از بایگانی خارج کنید.");
  const clean = cleanInput(db, collection, patch, r.demo);
  const before = structuredClone(r);
  if ("projectId" in clean) {
    // اتصال اقدام شرکتی به پروژه مجاز است؛ جابه‌جایی بین دو پروژه فقط برای رکوردهای غیرمالی
    if (clean.projectId && r.projectId && clean.projectId !== r.projectId && ENTITIES[collection].finance) {
      throw new OpError("invalid", "رکورد مالی بین پروژه‌ها جابه‌جا نمی‌شود؛ ابطال و ثبت مجدد کنید.");
    }
    checkProject(db, clean.projectId, r.demo);
  }
  const after: Rec = { ...r, ...clean };
  for (const [k, v] of Object.entries(clean)) if (isEmpty(v) && !Array.isArray(v) && typeof v !== "boolean") delete after[k];
  checkRequired(collection, after);
  if (["receipts", "payments"].includes(collection) && !sameValue(before.currency, after.currency) && (r.allocations || []).length) {
    throw new OpError("invalid", "رکورد دارای تخصیص است؛ ارز قابل تغییر نیست.");
  }
  businessRules(db, collection, before, after, ctx, reason);
  if (diff(before, after).length === 0) return r;
  after.version = r.version + 1;
  after.updatedAt = ctx.now;
  after.updatedBy = ctx.by;
  db.data[collection][db.data[collection].indexOf(r)] = after;
  ctx.touched(collection, after);
  ctx.log("update", collection, before, after, `ویرایش ${ENTITIES[collection].single} ${id}`, reason);
  return after;
}

function setFields(ctx: Ctx, collection: CollectionKey, r: Rec, fields: Record<string, any>, summary: string, reason?: string, op = "update") {
  const before = structuredClone(r);
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) delete r[k];
    else r[k] = v;
  }
  r.version += 1;
  r.updatedAt = ctx.now;
  r.updatedBy = ctx.by;
  ctx.touched(collection, r);
  ctx.log(op, collection, before, r, summary, reason);
}

const openBlockerFor = (db: DB, actionId: string, exceptId?: string) =>
  db.data.risks.find((k) => k.id !== exceptId && !k.archived && k.kind === "مانع" && k.status !== "بسته" && (k.blockedActions || []).includes(actionId));

function validateLifecycles(v: any): Record<string, StageDef[]> {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new OpError("invalid", "چرخه عمر نامعتبر است.");
  const out: Record<string, StageDef[]> = {};
  for (const [type, stages] of Object.entries(v)) {
    if (!type.trim() || type.length > 60) throw new OpError("invalid", "نام نوع پروژه نامعتبر است.");
    if (!Array.isArray(stages) || !stages.length) throw new OpError("invalid", `برای «${type}» دست‌کم یک مرحله لازم است.`);
    const keys = new Set<string>();
    out[type.trim()] = stages.map((s: any) => {
      if (!s || typeof s.key !== "string" || !s.key.trim() || typeof s.label !== "string" || !s.label.trim()) throw new OpError("invalid", `مرحله نامعتبر در «${type}».`);
      if (keys.has(s.key)) throw new OpError("invalid", `کلید مرحله تکراری در «${type}».`);
      keys.add(s.key);
      return { key: s.key.trim(), label: s.label.trim(), gate: Array.isArray(s.gate) ? s.gate.filter((g: any) => typeof g === "string" && g.trim()).map((g: string) => g.trim()) : [] };
    });
  }
  return out;
}

/* ---------------- اعمال پیشنهادهای ورود (تأیید بنیان‌گذار) ---------------- */

/** ورود هرگز وضعیت قطعی نمی‌سازد: تأیید، پذیرش و انجام نهایی فقط با تصمیم مستقیم شما */
function sanitizeImported(collection: CollectionKey, data: Record<string, any>) {
  const d = { ...data };
  if (collection === "decisions" && "status" in d && !["پیشنهاد", "در انتظار تصمیم"].includes(d.status)) d.status = "پیشنهاد";
  if (collection === "milestones" && ["پذیرفته‌شده"].includes(d.status)) d.status = "گزارش تکمیل";
  if (collection === "actions" && d.status === "انجام‌شده") d.status = "گزارش انجام";
  if (collection === "actions" && d.status === "مسدود") d.status = "باز";
  delete d.acceptedBy;
  delete d.acceptedAt;
  return d;
}

const IMPORT_ORDER: CollectionKey[] = ["organizations", "contacts", "objectives", "projects", "milestones", "events", "actions", "decisions", "risks"];

function commitImport(ctx: Ctx, op: Extract<Op, { type: "commitImport" }>): OpResult {
  const db = ctx.db;
  const b = op.batch || ({} as any);
  if (typeof b.sourceText !== "string" || b.sourceText.length > 2_000_000) throw new OpError("invalid", "متن منبع نامعتبر یا بیش از حد بزرگ است.");
  if (typeof b.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(b.sha256)) throw new OpError("invalid", "اثر منبع نامعتبر است.");
  const proposals = Array.isArray(op.proposals) ? op.proposals : [];
  if (proposals.length > 500) throw new OpError("invalid", "تعداد پیشنهادها بیش از حد است.");
  for (const p of proposals) {
    if (!p || typeof p.key !== "string" || !["create", "update"].includes(p.action) || !COLLECTIONS.includes(p.collection)) throw new OpError("invalid", "ساختار پیشنهاد نامعتبر است.");
    if (FINANCE.has(p.collection)) throw new OpError("invalid", "ورود خودکار، رکورد یا تعهد مالی نمی‌سازد؛ مبلغ‌ها فقط به‌صورت رویداد ثبت می‌شوند.");
    if (!IMPORT_ORDER.includes(p.collection)) throw new OpError("invalid", `ورود به «${ENTITIES[p.collection].label}» پشتیبانی نمی‌شود.`);
  }
  const approved = proposals.filter((p) => p.approve);
  const keys = new Map(proposals.map((p) => [p.key, p]));
  for (const p of approved) {
    if (p.dependsOn && !keys.get(p.dependsOn)?.approve) {
      throw new OpError("invalid", `«${p.summary}» به «${keys.get(p.dependsOn)?.summary || p.dependsOn}» وابسته است که آن را رد کرده‌اید. هر دو را تأیید یا هر دو را رد کنید.`);
    }
  }

  // منبع: ورود دوباره همان محتوا منبع تازه نمی‌سازد
  let source = db.data.sources.find((s) => s.sha256 === b.sha256 && !s.archived && s.demo === ctx.demo);
  const importId = nextId(db, "imports", ctx.demo);
  ctx.importId = importId;
  if (!source) {
    source = create(ctx, "sources", {
      title: String(b.title || "ورودی").slice(0, 200),
      kind: SOURCE_KINDS.includes(b.sourceKind) ? b.sourceKind : "متن چسبانده",
      confidentiality: ["عادی", "داخلی", "محرمانه"].includes(b.confidentiality || "") ? b.confidentiality : "داخلی",
      documentDate: b.documentDate,
      projectId: b.projectId,
      text: b.sourceText,
      sha256: b.sha256,
      fileName: b.fileName,
      importId,
    });
  }

  if (b.folderRef && typeof b.folderRef.folderId === "string" && typeof b.folderRef.rel === "string") {
    const f = db.settings.folders.find((x) => x.id === b.folderRef!.folderId);
    const entry = f?.files?.[b.folderRef.rel];
    if (entry) entry.importedSha = b.sha256;
    if (!source.url && f) setFields(ctx, "sources", source, { url: `${f.path}/${b.folderRef.rel}`, kind: "فایل پوشه محلی" }, `پیوند ${source.id} به فایل پوشه «${f.label}»`);
  }

  const created = new Map<string, string>();
  const results: Record<string, string> = {};
  const conflicts: { key: string; message: string }[] = [];
  const resolve = (v: any): any => {
    if (typeof v === "string" && v.startsWith("@new:")) {
      const id = created.get(v.slice(5));
      if (!id) throw new OpError("invalid", "ارجاع به پیشنهادی که هنوز ساخته نشده است.");
      return id;
    }
    if (Array.isArray(v)) return v.map(resolve);
    return v;
  };
  const ordered = [...approved].sort((a, z) => IMPORT_ORDER.indexOf(a.collection) - IMPORT_ORDER.indexOf(z.collection));
  for (const p of ordered) {
    if (p.action === "create") {
      const raw = Object.fromEntries(Object.entries(p.data || {}).map(([k, v]) => [k, resolve(v)]));
      if (p.collection === "decisions" && !("status" in raw)) raw.status = "پیشنهاد";
      const data = sanitizeImported(p.collection, raw);
      const ent = ENTITIES[p.collection];
      const fieldKeys = new Set(["sourceIds", ...ent.fields.map((f) => f.key), ...(ent.project ? ["projectId"] : [])]);
      if (ent.fields.some((f) => f.key === "sourceIds") || ["actions", "events", "decisions", "milestones", "risks"].includes(p.collection)) data.sourceIds = [source.id];
      const dk = typeof p.dedupeKey === "string" && p.dedupeKey ? p.dedupeKey.slice(0, 200) : undefined;
      const existing = dk && db.data[p.collection].find((r) => r.dedupeKey === dk && !r.archived);
      if (existing) {
        created.set(p.key, existing.id);
        results[p.key] = `تکراری: ${existing.id}`;
        continue;
      }
      const rec = create(ctx, p.collection, Object.fromEntries(Object.entries(data).filter(([k]) => fieldKeys.has(k))), dk);
      created.set(p.key, rec.id);
      results[p.key] = rec.id;
    } else {
      const target = db.data[p.collection].find((r) => r.id === p.targetId);
      if (!target) {
        conflicts.push({ key: p.key, message: `رکورد ${p.targetId} دیگر وجود ندارد.` });
        continue;
      }
      if (p.targetVersion !== undefined && target.version !== p.targetVersion) {
        conflicts.push({ key: p.key, message: `${target.id} پس از پیش‌نمایش تغییر کرده است (نسخه ${p.targetVersion} → ${target.version}). دوباره پیش‌نمایش بگیرید.` });
        continue;
      }
      const patch: Record<string, any> = {};
      for (const ch of p.changes || []) {
        if (!sameValue(target[ch.field] ?? null, ch.old ?? null)) {
          conflicts.push({ key: p.key, message: `«${ch.field}» در ${target.id} اکنون «${target[ch.field] ?? "خالی"}» است، نه «${ch.old ?? "خالی"}».` });
          continue;
        }
        // مقدار خالی منبع، مقدار موجود را پاک نمی‌کند
        if (!isEmpty(ch.new)) patch[ch.field] = resolve(ch.new);
      }
      const safe = sanitizeImported(p.collection, patch);
      if (Object.keys(safe).length) update(ctx, p.collection, target.id, target.version, safe, `تأیید پیشنهاد ورود ${importId}`);
      const tgt = db.data[p.collection].find((r) => r.id === target.id)!;
      if (!(tgt.sourceIds || []).includes(source.id) && ["actions", "events", "decisions", "milestones", "risks"].includes(p.collection)) setFields(ctx, p.collection, tgt, { sourceIds: [...(tgt.sourceIds || []), source.id] }, `پیوند منبع ${source.id} به ${tgt.id}`);
      results[p.key] = target.id;
    }
  }
  if (conflicts.length) throw new OpError("conflict", "برخی پیشنهادها با وضعیت فعلی تعارض دارند؛ هیچ تغییری ذخیره نشد.", undefined, undefined, conflicts);

  const imp: Rec = {
    id: importId,
    demo: ctx.demo,
    version: 1,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    createdBy: ctx.by,
    updatedBy: ctx.by,
    title: String(b.title || "ورودی").slice(0, 200),
    status: approved.length === 0 ? "ردشده" : approved.length === proposals.length ? "تأییدشده" : "تأیید جزئی",
    sourceId: source.id,
    sourceKind: b.sourceKind,
    sha256: b.sha256,
    documentDate: b.documentDate,
    // ردپای کامل: هر پیشنهاد، تصمیم شما و رکورد حاصل
    proposals: proposals.map((p) => ({ key: p.key, action: p.action, collection: p.collection, summary: p.summary, state: p.state, evidence: p.evidence, ambiguities: p.ambiguities, conflict: p.conflict, duplicateOf: p.duplicateOf, targetId: p.targetId, changes: p.changes, approve: !!p.approve, result: results[p.key] || null })),
    counts: { total: proposals.length, approved: approved.length, rejected: proposals.length - approved.length },
  };
  db.data.imports.push(imp);
  ctx.touched("imports", imp);
  ctx.log("import", "imports", null, imp, `ورود «${imp.title}»: ${approved.length} مورد تأیید، ${proposals.length - approved.length} مورد رد`);
  // وضعیت «واردشده» فایل پوشه در تنظیمات است؛ به رابط برگردانده می‌شود
  return b.folderRef ? { ...ctx.result(), settings: db.settings } : ctx.result();
}

/* ---------------- اجرای عملیات ---------------- */

export function applyOp(db: DB, op: Op, now: string): OpResult {
  const ctx = new Ctx(db, now);
  switch (op.type) {
    case "create": {
      try {
        create(ctx, op.collection, op.data || {}, op.dedupeKey);
      } catch (e) {
        if (e instanceof OpError && e.code === "duplicate" && op.dedupeKey && e.current) {
          return { ok: true, records: [{ collection: op.collection, record: e.current }], duplicateOf: e.current.id };
        }
        throw e;
      }
      return ctx.result();
    }
    case "update":
      update(ctx, op.collection, op.id, op.baseVersion, op.patch || {}, op.reason);
      return ctx.result();

    case "archive": {
      const r = find(db, op.collection, op.id);
      checkVersion(r, op.baseVersion);
      if (!op.reason?.trim()) throw new OpError("invalid", "دلیل بایگانی را بنویسید.");
      const ent = ENTITIES[op.collection];
      if (ent.voidable && !isVoid(r)) {
        const final =
          op.collection === "receipts" ||
          op.collection === "payments" ||
          (op.collection === "invoices" && isIssued(r)) ||
          (op.collection === "expenses" && r.status === "تأییدشده") ||
          (op.collection === "commitments" && r.status !== "باز");
        if (final) throw new OpError("invalid", "رکورد مالی قطعی بایگانی نمی‌شود؛ آن را «ابطال» کنید تا ردپا بماند.");
        if (op.collection === "invoices" && allocatedToInvoice(db, r.id) > 0) throw new OpError("invalid", "به این صورتحساب دریافت تخصیص یافته است.");
      }
      if (op.collection === "decisions" && r.status === "مصوب") throw new OpError("invalid", "تصمیم مصوب بایگانی نمی‌شود؛ با «اصلاح تصمیم» نسخه جدید بسازید یا آن را لغو کنید.");
      setFields(ctx, op.collection, r, { archived: true, archivedReason: op.reason.trim() }, `بایگانی ${ent.single} ${r.id}`, op.reason, "archive");
      return ctx.result();
    }
    case "unarchive": {
      const r = find(db, op.collection, op.id);
      checkVersion(r, op.baseVersion);
      setFields(ctx, op.collection, r, { archived: false, archivedReason: undefined }, `خروج از بایگانی ${r.id}`, undefined, "unarchive");
      return ctx.result();
    }
    case "void": {
      const r = find(db, op.collection, op.id);
      checkVersion(r, op.baseVersion);
      const ent = ENTITIES[op.collection];
      if (!ent.voidable) throw new OpError("invalid", "این نوع رکورد ابطال نمی‌شود.");
      if (!op.reason?.trim()) throw new OpError("invalid", "دلیل ابطال را بنویسید.");
      if (isVoid(r)) throw new OpError("invalid", "این رکورد قبلاً ابطال شده است.");
      if (op.collection === "invoices" && allocatedToInvoice(db, r.id) > 0) throw new OpError("invalid", "ابتدا تخصیص دریافت‌ها به این صورتحساب را بردارید یا آن دریافت‌ها را ابطال کنید.");
      if ((op.collection === "expenses" || op.collection === "commitments") && allocatedToTarget(db, r.id) > 0) throw new OpError("invalid", "به این مورد پرداخت تخصیص یافته است؛ ابتدا تخصیص پرداخت را اصلاح کنید.");
      if (op.collection === "commitments" && r.status !== "باز") throw new OpError("invalid", "فقط تعهد باز ابطال می‌شود.");
      setFields(ctx, op.collection, r, { status: "ابطال‌شده", voidReason: op.reason.trim(), voidedAt: now }, `ابطال ${ent.single} ${r.id}`, op.reason, "void");
      return ctx.result();
    }
    case "settings": {
      const p = op.patch || {};
      const s = db.settings;
      const before = structuredClone(s);
      if (p.userName !== undefined) {
        if (typeof p.userName !== "string" || !p.userName.trim()) throw new OpError("invalid", "نام خالی است.");
        s.userName = p.userName.trim().slice(0, 80);
      }
      if (p.irrUnit !== undefined) s.irrUnit = p.irrUnit === "rial" ? "rial" : "toman";
      if (p.mode !== undefined) s.mode = p.mode === "demo" ? "demo" : "real";
      if (p.selfApprovalPolicy !== undefined) s.selfApprovalPolicy = !!p.selfApprovalPolicy;
      if (p.staleDays !== undefined) {
        if (!Number.isInteger(p.staleDays) || p.staleDays < 1 || p.staleDays > 365) throw new OpError("invalid", "روزهای رکود باید بین ۱ تا ۳۶۵ باشد.");
        s.staleDays = p.staleDays;
      }
      if (p.lifecycles !== undefined) s.lifecycles = validateLifecycles(p.lifecycles);
      if (p.ai !== undefined) s.ai = { enabled: !!p.ai.enabled, allowConfidential: !!p.ai.allowConfidential, provider: typeof p.ai.provider === "string" ? p.ai.provider.slice(0, 40) : undefined };
      const changes = Object.keys(s)
        .filter((k) => !sameValue((before as any)[k], (s as any)[k]))
        .map((k) => ({ field: k, before: (before as any)[k], after: (s as any)[k] }));
      if (changes.length) {
        const ev: AuditEvent = { id: crypto.randomUUID(), at: now, by: s.userName, op: "settings", collection: "settings", summary: "تغییر تنظیمات", changes };
        db.audit.push(ev);
        ctx.audit.push(ev);
      }
      return { ok: true, settings: s, audit: ctx.audit, records: [] };
    }
    case "markReviewed": {
      const s = db.settings;
      const prev = s.lastReviewAt;
      s.lastReviewAt = now;
      s.reviewLog = [...(s.reviewLog || []), now].slice(-200);
      const ev: AuditEvent = { id: crypto.randomUUID(), at: now, by: s.userName, op: "review", collection: "settings", summary: "بازبینی مدیریتی انجام شد", changes: [{ field: "lastReviewAt", before: prev ?? null, after: now }] };
      db.audit.push(ev);
      return { ok: true, settings: s, audit: [ev], records: [] };
    }
    case "reviseDecision": {
      const old = find(db, "decisions", op.id);
      checkVersion(old, op.baseVersion);
      if (!["مصوب", "پیشنهاد", "در انتظار تصمیم"].includes(old.status)) throw new OpError("invalid", "فقط تصمیم معتبر یا پیشنهادی اصلاح می‌شود.");
      if (!op.reason?.trim()) throw new OpError("invalid", "دلیل اصلاح را بنویسید.");
      const base = Object.fromEntries(ENTITIES.decisions.fields.filter((f) => !f.hideInForm).map((f) => [f.key, old[f.key]]));
      const fresh = create(ctx, "decisions", { ...base, ...op.data, projectId: old.projectId, status: op.data.status || old.status }, undefined, old.demo);
      fresh.supersedes = old.id;
      setFields(ctx, "decisions", old, { status: "جایگزین‌شده", supersededBy: fresh.id }, `جایگزینی تصمیم ${old.id} با ${fresh.id}`, op.reason);
      ctx.touched("decisions", fresh);
      return ctx.result();
    }
    case "decide": {
      const d = find(db, "decisions", op.id);
      checkVersion(d, op.baseVersion);
      if (d.archived) throw new OpError("invalid", "تصمیم بایگانی شده است.");
      if (!["پیشنهاد", "در انتظار تصمیم", "نیازمند اصلاح"].includes(d.status)) throw new OpError("invalid", "فقط تصمیم در انتظار، تعیین تکلیف می‌شود.");
      if (!["مصوب", "رد", "نیازمند اصلاح", "پس‌گرفته‌شده"].includes(op.status)) throw new OpError("invalid", "وضعیت نامعتبر است.");
      const next: Rec = { ...d, status: op.status, decider: op.decider?.trim() || d.decider || ctx.by, date: d.date || today(now) };
      if (op.status === "مصوب") checkApproval(db, next, ctx);
      setFields(ctx, "decisions", d, { status: next.status, decider: next.decider, date: next.date, ...(op.note?.trim() ? { decisionNote: op.note.trim() } : {}) }, `تعیین تکلیف ${d.id}: ${op.status}`, op.note);
      // تصویب تغییر دامنه: همان رکورد تغییر، مصوب ثبت می‌شود (تصمیم جداگانه ساخته نمی‌شود)
      return ctx.result();
    }
    case "convertCommitment": {
      const c = find(db, "commitments", op.id);
      checkVersion(c, op.baseVersion);
      if (c.status !== "باز") throw new OpError("invalid", "فقط تعهد باز به هزینه تبدیل می‌شود.");
      const e = create(
        ctx,
        "expenses",
        {
          title: c.title,
          category: c.category,
          currency: c.currency,
          amount: c.amount,
          projectId: c.projectId,
          date: op.data.date,
          payee: op.data.payee,
          evidence: op.data.evidence,
          approvedBy: op.data.approvedBy || c.approvedBy,
          status: op.data.approvedBy || c.approvedBy ? "تأییدشده" : "ثبت‌شده",
        },
        `commitment:${c.id}`,
        c.demo,
      );
      e.commitmentId = c.id;
      for (const p of db.data.payments) {
        if ((p.allocations || []).some((a: Allocation) => a.targetId === c.id)) {
          setFields(ctx, "payments", p, { allocations: p.allocations.map((a: Allocation) => (a.targetId === c.id ? { ...a, targetId: e.id } : a)) }, `انتقال تخصیص پرداخت ${p.id} از ${c.id} به ${e.id}`);
        }
      }
      setFields(ctx, "commitments", c, { status: "تبدیل‌شده به هزینه", expenseId: e.id }, `تبدیل تعهد ${c.id} به هزینه ${e.id}`);
      return ctx.result();
    }
    case "setStage": {
      const p = find(db, "projects", op.id);
      checkVersion(p, op.baseVersion);
      const stages = lifecycleFor(p.type, db.settings.lifecycles);
      if (!stages.length) throw new OpError("invalid", "ابتدا نوع پروژه را مشخص کنید تا مراحل آن معلوم شود.");
      const to = stages.findIndex((s) => s.key === op.to);
      if (to < 0) throw new OpError("invalid", "مرحله مقصد در چرخه این نوع پروژه نیست.");
      const cur = stages.findIndex((s) => s.key === p.stage);
      if (cur === to) throw new OpError("invalid", "پروژه همین حالا در این مرحله است.");
      const gate = cur >= 0 ? stages[cur].gate : [];
      const isClosure = op.to === "closure" || to === stages.length - 1;
      const checks = (op.checks || []).filter((c) => gate.includes(c));
      const missing = gate.filter((g) => !checks.includes(g));
      let exception: { reason: string; approver: string } | undefined;
      if (cur < 0) {
        // تعیین اولیه مرحله (پروژه‌ای که مرحله‌اش معلوم نبود): مبنا لازم است
        if (!op.exception?.reason?.trim()) throw new OpError("invalid", "برای تعیین مرحله فعلی، مبنای آن را بنویسید.");
        exception = { reason: op.exception.reason.trim(), approver: op.exception.approver?.trim() || ctx.by };
      } else if (gate.length && !isClosure) {
        // چرخه با دروازه (تجاری): فقط مرحله بعد، با شرط کامل یا استثنای مستند
        if (to !== cur + 1) throw new OpError("invalid", "در این چرخه، عبور فقط به مرحله بعدی ممکن است (یا اختتام/توقف).");
        if (missing.length) {
          if (!op.exception?.reason?.trim() || !op.exception?.approver?.trim()) {
            throw new OpError("invalid", `شرط عبور کامل نیست (${missing.join("، ")}). عبور استثنا فقط با دلیل و نام مجوزدهنده ممکن است.`);
          }
          exception = { reason: op.exception.reason.trim(), approver: op.exception.approver.trim() };
        }
      } else if (op.exception?.reason?.trim()) {
        exception = { reason: op.exception.reason.trim(), approver: op.exception.approver?.trim() || ctx.by };
      }
      const item = { from: p.stage || "", to: op.to, at: now, by: ctx.by, checks, missing: gate.length ? missing : [], exception };
      setFields(
        ctx,
        "projects",
        p,
        { stage: op.to, stageHistory: [...(p.stageHistory || []), item], gateChecks: p.stage ? { ...(p.gateChecks || {}), [p.stage]: checks } : p.gateChecks },
        `مرحله ${p.id}: «${cur >= 0 ? stages[cur].label : "نامعلوم"}» ← «${stages[to].label}»${exception && missing.length ? " (استثنا)" : ""}`,
        exception?.reason,
        "stage",
      );
      return ctx.result();
    }
    case "orgToProject": {
      const o = find(db, "organizations", op.id);
      checkVersion(o, op.baseVersion);
      const linked = db.data.projects.find((p) => p.organizationId === o.id && p.dedupeKey === `org:${o.id}` && !p.archived);
      if (linked) throw new OpError("duplicate", `این سازمان قبلاً به پروژه ${linked.id} تبدیل شده است.`, linked, linked.id);
      const p = create(ctx, "projects", { title: op.data.title || o.name, organizationId: o.id, owner: op.data.owner || o.owner, summary: o.goal, type: op.data.type || "تجاری", level: "پروژه" }, `org:${o.id}`, o.demo);
      // اقدام‌های پیگیری باز سازمان به پروژه وصل می‌شوند (دوباره وارد نمی‌شوند)
      for (const a of db.data.actions) if (a.organizationId === o.id && !a.projectId && !a.archived && ACTION_OPEN.includes(a.status)) setFields(ctx, "actions", a, { projectId: p.id }, `اتصال ${a.id} به پروژه ${p.id}`);
      setFields(ctx, "organizations", o, { relationshipStage: "تبدیل به پروژه" }, `تبدیل ${o.id} به پروژه ${p.id}`);
      return ctx.result();
    }
    case "blockAction": {
      const t = find(db, "actions", op.id);
      checkVersion(t, op.baseVersion);
      if (t.archived) throw new OpError("invalid", "اقدام بایگانی شده است.");
      if (!ACTION_OPEN.includes(t.status)) throw new OpError("invalid", "اقدام بسته شده است.");
      if (t.status === "مسدود" && openBlockerFor(db, t.id)) throw new OpError("invalid", "این اقدام همین حالا مانع باز دارد.");
      const reason = op.data?.reason?.trim();
      if (!reason) throw new OpError("invalid", "دلیل مسدود شدن را بنویسید.");
      const k = create(ctx, "risks", { kind: "مانع", description: reason, owner: op.data.owner?.trim() || t.owner, due: op.data.due, startedAt: today(now), blockedActions: [t.id], status: "باز", projectId: t.projectId }, undefined, t.demo);
      k.restoreStatus = { [t.id]: t.status || "باز" };
      setFields(ctx, "actions", t, { status: "مسدود" }, `مسدود شدن ${t.id} با مانع ${k.id}`, reason);
      return ctx.result();
    }
    case "resolveBlocker": {
      const k = find(db, "risks", op.id);
      checkVersion(k, op.baseVersion);
      if (k.kind !== "مانع") throw new OpError("invalid", "این رکورد مانع نیست.");
      if (k.status === "بسته") throw new OpError("invalid", "این مانع قبلاً رفع شده است.");
      setFields(ctx, "risks", k, { status: "بسته", resolvedAt: today(now) }, `رفع مانع ${k.id}`, op.note?.trim() || undefined);
      if (op.unblock) {
        for (const id of k.blockedActions || []) {
          const t = db.data.actions.find((x) => x.id === id);
          if (!t || t.archived || t.status !== "مسدود" || openBlockerFor(db, t.id, k.id)) continue;
          const to = k.restoreStatus?.[t.id] && k.restoreStatus[t.id] !== "مسدود" ? k.restoreStatus[t.id] : "باز";
          setFields(ctx, "actions", t, { status: to }, `رفع مسدودی ${t.id} پس از رفع مانع ${k.id}`);
        }
      }
      return ctx.result();
    }
    case "completeAction": {
      const t = find(db, "actions", op.id);
      checkVersion(t, op.baseVersion);
      if (t.archived) throw new OpError("invalid", "اقدام بایگانی شده است.");
      if (!ACTION_OPEN.includes(t.status)) throw new OpError("invalid", "اقدام قبلاً بسته شده است.");
      if (t.status === "مسدود" && openBlockerFor(db, t.id)) throw new OpError("invalid", "اقدام مانع باز دارد؛ ابتدا مانع را رفع کنید.");
      setFields(ctx, "actions", t, { status: "انجام‌شده", completedAt: now, ...(op.note?.trim() ? { evidence: op.note.trim() } : {}) }, t.status === "گزارش انجام" ? `تأیید انجام ${t.id} (گزارش‌شده توسط تیم)` : `انجام ${t.id}`);
      return ctx.result();
    }
    case "rescheduleAction": {
      const t = find(db, "actions", op.id);
      checkVersion(t, op.baseVersion);
      if (t.archived) throw new OpError("invalid", "اقدام بایگانی شده است.");
      const patch: Record<string, any> = {};
      for (const k of ["due", "plannedFor"] as const) {
        if (op[k] === undefined) continue;
        if (op[k] !== null && !ISO_DATE.test(String(op[k]))) throw new OpError("invalid", "تاریخ نامعتبر است.");
        patch[k] = op[k] ?? undefined;
      }
      if (!t.dueBaseline && patch.due) patch.dueBaseline = patch.due;
      setFields(ctx, "actions", t, patch, `زمان‌بندی دوباره ${t.id}`, op.reason?.trim() || undefined);
      return ctx.result();
    }
    case "acceptMilestone": {
      const m = find(db, "milestones", op.id);
      checkVersion(m, op.baseVersion);
      if (!op.acceptedBy?.trim()) throw new OpError("invalid", "نام پذیرنده را وارد کنید.");
      update(ctx, "milestones", m.id, m.version, { status: "پذیرفته‌شده", acceptedBy: op.acceptedBy.trim(), acceptedAt: op.date || today(now), acceptanceEvidence: op.evidence?.trim() || m.acceptanceEvidence });
      return ctx.result();
    }
    case "setAllocations": {
      const coll = op.collection;
      if (coll !== "receipts" && coll !== "payments") throw new OpError("invalid", "تخصیص فقط برای دریافت و پرداخت است.");
      const r = find(db, coll, op.id);
      checkVersion(r, op.baseVersion);
      if (isVoid(r)) throw new OpError("invalid", "رکورد ابطال‌شده تخصیص ندارد.");
      const allocs: Allocation[] = [];
      for (const a of op.allocations || []) {
        if (!a || typeof a.targetId !== "string" || !Number.isSafeInteger(a.amount) || a.amount <= 0) throw new OpError("invalid", "مبلغ تخصیص باید عدد مثبت باشد.");
        const ex = allocs.find((x) => x.targetId === a.targetId);
        if (ex) ex.amount += a.amount;
        else allocs.push({ targetId: a.targetId, amount: a.amount });
      }
      if (allocs.reduce((s, a) => s + a.amount, 0) > r.amount) throw new OpError("invalid", "جمع تخصیص‌ها از مبلغ این رکورد بیشتر است.");
      for (const a of allocs) {
        if (coll === "receipts") {
          const inv = db.data.invoices.find((x) => x.id === a.targetId);
          if (!inv) throw new OpError("invalid", `صورتحساب ${a.targetId} پیدا نشد.`);
          if (inv.demo !== r.demo) throw new OpError("invalid", "داده نمایشی و واقعی به هم متصل نمی‌شوند.");
          if (isVoid(inv) || inv.archived) throw new OpError("invalid", `صورتحساب ${inv.id} ابطال یا بایگانی شده است.`);
          if (!isIssued(inv)) throw new OpError("invalid", `صورتحساب ${inv.id} هنوز صادر نشده است.`);
          if ((inv.currency || "IRR") !== (r.currency || "IRR")) throw new OpError("invalid", "ارز دریافت و صورتحساب یکسان نیست.");
          if (allocatedToInvoice(db, inv.id, r.id) + a.amount > invoiceTotal(inv)) throw new OpError("invalid", `تخصیص به ${inv.id} بیش از مانده صورتحساب است.`);
        } else {
          const t = db.data.expenses.find((x) => x.id === a.targetId) || db.data.commitments.find((x) => x.id === a.targetId);
          if (!t) throw new OpError("invalid", `هزینه یا تعهد ${a.targetId} پیدا نشد.`);
          if (t.demo !== r.demo) throw new OpError("invalid", "داده نمایشی و واقعی به هم متصل نمی‌شوند.");
          if (isVoid(t) || t.archived) throw new OpError("invalid", `${t.id} ابطال یا بایگانی شده است.`);
          if ((t.currency || "IRR") !== (r.currency || "IRR")) throw new OpError("invalid", "ارز یکسان نیست.");
          if (allocatedToTarget(db, t.id, r.id) + a.amount > t.amount) throw new OpError("invalid", `تخصیص به ${t.id} بیش از مبلغ آن است.`);
        }
      }
      setFields(ctx, coll, r, { allocations: allocs }, `تخصیص ${r.id}`);
      return ctx.result();
    }
    case "commitImport":
      return commitImport(ctx, op);
  }
  throw new OpError("invalid", "عملیات ناشناخته است.");
}

/**
 * افزودن نسخه فایل به منبع. place(sourceId, v) فایل را در جای نهایی می‌گذارد.
 * اگر فایلی با همان محتوا (sha256) در همان پروژه (یا سطح شرکت) باشد، منبع تکراری ساخته نمی‌شود.
 */
export function addDocVersion(
  db: DB,
  now: string,
  args: { docId?: string; projectId?: string; title?: string; kind?: string; confidentiality?: string; fileName: string; size: number; mime: string; sha256: string; note?: string; place: (docId: string, v: number) => string },
): OpResult {
  const ctx = new Ctx(db, now);
  const project = checkProject(db, args.projectId, ctx.demo);
  for (const d of db.data.sources) {
    if ((d.projectId || "") !== (project?.id || "") || d.archived) continue;
    const same = (d.versions || []).find((x: any) => x.sha256 === args.sha256);
    if (same) throw new OpError("duplicate", `همین فایل قبلاً در منبع ${d.id} (نسخه ${same.v}) ذخیره شده است.`, d, d.id);
  }
  let doc: Rec;
  if (args.docId) {
    doc = find(db, "sources", args.docId);
    if (doc.archived) throw new OpError("invalid", "منبع بایگانی شده است.");
    if ((doc.projectId || "") !== (project?.id || "")) throw new OpError("invalid", "منبع متعلق به پروژه دیگری است.");
  } else {
    doc = create(ctx, "sources", { title: args.title, kind: args.kind || "فایل", confidentiality: args.confidentiality, projectId: project?.id });
  }
  const versions = [...(doc.versions || [])];
  const v = versions.length ? Math.max(...versions.map((x: any) => x.v)) + 1 : 1;
  const stored = args.place(doc.id, v);
  versions.push({ v, fileName: args.fileName, stored, size: args.size, mime: args.mime, sha256: args.sha256, at: now, by: ctx.by, note: args.note });
  setFields(ctx, "sources", doc, { versions }, `افزودن نسخه ${v} به ${doc.id} (${args.fileName})`);
  return ctx.result();
}

export const PROPOSAL_COLLECTIONS = IMPORT_ORDER;
export type { Proposal };
