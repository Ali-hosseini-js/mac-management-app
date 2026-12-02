// قواعد کسب‌وکار سمت سرور. این فایل خالص است (بدون دسترسی به دیسک) تا قابل آزمون باشد.
/* eslint-disable @typescript-eslint/no-explicit-any */
import crypto from "node:crypto";
import { COLLECTIONS, ENTITIES, FIELD_MAP, STAGES, type CollectionKey, type FieldDef } from "../schema";
import type { Allocation, AuditEvent, DB, MeetingItem, Op, OpResult, Rec } from "../types";
import { allocatedToInvoice, allocatedToTarget, invoiceTotal, isIssued, isVoid } from "../calc";

export class OpError extends Error {
  constructor(
    public code: "conflict" | "invalid" | "notfound" | "duplicate",
    message: string,
    public current?: Rec,
    public duplicateOf?: string,
  ) {
    super(message);
  }
}

export function emptyDB(): DB {
  const data = Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as DB["data"];
  return {
    schemaVersion: 1,
    rev: 0,
    updatedAt: new Date().toISOString(),
    counters: {},
    settings: { userName: "مدیر طرح", people: [], irrUnit: "toman", mode: "real", selfApprovalPolicy: false },
    data,
    audit: [],
  };
}

/* ---------------- ابزارها ---------------- */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const SENSITIVE_APPROVALS = new Set(["تغییر دامنه", "هزینه", "پذیرش", "تعهد مالی", "ارسال بیرونی"]);
const EXTRA_KEYS: Partial<Record<CollectionKey, string[]>> = {
  projects: ["gateChecks", "discoverySteps"],
  tasks: ["meetingId"],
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
    throw new OpError(
      "conflict",
      `این رکورد پس از باز شدن شما تغییر کرده است (نسخه شما ${baseVersion}، نسخه فعلی ${r.version}). تغییرات جدید را ببینید و دوباره اعمال کنید.`,
      r,
    );
  }
}

const isEmpty = (v: any) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

function sameValue(a: any, b: any) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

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
      if (f.options && !f.options.includes(v)) throw new OpError("invalid", `گزینه «${v}» برای «${f.label}» مجاز نیست.`);
      return v;
    case "currency":
      if (!["IRR", "USD", "EUR"].includes(v)) throw new OpError("invalid", "ارز نامعتبر است.");
      return v;
    case "date":
      if (typeof v !== "string" || !ISO_DATE.test(v)) throw new OpError("invalid", `تاریخ «${f.label}» نامعتبر است.`);
      return v;
    case "money":
      if (typeof v !== "number" || !Number.isSafeInteger(v)) {
        throw new OpError("invalid", `مبلغ «${f.label}» باید عدد صحیح معتبر باشد.`);
      }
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
}

function checkProject(db: DB, projectId: any, demo: boolean) {
  if (!projectId || typeof projectId !== "string") throw new OpError("invalid", "پروژه را انتخاب کنید.");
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
  const ent = ENTITIES[collection];
  if (ent.fields.some((f) => f.key === "currency") && !rec.currency) d.currency = "IRR";
  switch (collection) {
    case "projects":
      d.stage = "opportunity";
      d.status = rec.status || "فعال";
      d.stageHistory = [];
      d.gateChecks = {};
      break;
    case "tasks":
      d.status = rec.status || "آماده‌سازی";
      d.side = rec.side || "تیم";
      break;
    case "decisions":
      d.status = rec.status || "پیشنهاد";
      break;
    case "approvals":
      d.status = rec.status || "درخواست‌شده";
      break;
    case "changes":
      d.status = rec.status || "پیشنهادی";
      break;
    case "risks":
      d.status = rec.status || "باز";
      break;
    case "invoices":
      d.status = rec.status || "پیش‌نویس";
      break;
    case "expenses":
      d.status = rec.status || "ثبت‌شده";
      break;
    case "receipts":
    case "payments":
      d.status = "ثبت‌شده";
      d.allocations = [];
      break;
    case "commitments":
      d.status = "باز";
      break;
    case "meetings":
      d.approvalStatus = rec.approvalStatus || "پیش‌نویس";
      d.items = [];
      break;
    case "deliverables":
      d.acceptance = rec.acceptance || "پذیرفته‌نشده";
      d.teamStatus = rec.teamStatus || "در حال آماده‌سازی";
      break;
    case "tests":
      d.result = rec.result || "اجرا نشده";
      break;
    case "tickets":
      d.status = rec.status || "باز";
      break;
    case "billing":
      d.status = rec.status || "در انتظار شرط";
      break;
    case "renewals":
      d.status = rec.status || "در انتظار تصمیم";
      break;
    case "documents":
      d.versions = [];
      d.category = rec.category || "سایر";
      break;
  }
  return d;
}

function businessRules(db: DB, collection: CollectionKey, before: Rec | null, after: Rec, ctx: Ctx, reason?: string) {
  // موعد مبنا: اولین موعد ثبت‌شده، مبنا می‌شود و بعداً فقط با دلیل تغییر می‌کند
  if (collection === "tasks" || collection === "deliverables") {
    if (!after.dueBaseline && after.due) after.dueBaseline = after.due;
  }
  for (const f of ENTITIES[collection].fields) {
    if (f.guarded && before && !isEmpty(before[f.key]) && !sameValue(before[f.key], after[f.key]) && !reason?.trim()) {
      throw new OpError("invalid", `تغییر «${f.label}» فقط با ذکر دلیل ممکن است؛ برنامه مبنا بی‌ردپا تغییر نمی‌کند.`);
    }
  }

  switch (collection) {
    case "clients": {
      const name = String(after.name || "").trim().replace(/\s+/g, " ");
      const dup = db.data.clients.find(
        (c) => c.id !== after.id && !c.archived && c.demo === after.demo && String(c.name || "").trim().replace(/\s+/g, " ") === name,
      );
      if (dup) throw new OpError("duplicate", `مجموعه‌ای با همین نام قبلاً ثبت شده (${dup.id}).`, undefined, dup.id);
      break;
    }
    case "invoices": {
      const dup = db.data.invoices.find(
        (c) => c.id !== after.id && c.demo === after.demo && String(c.number).trim() === String(after.number).trim(),
      );
      if (dup) throw new OpError("duplicate", `صورتحساب با شماره «${after.number}» قبلاً ثبت شده (${dup.id}).`, undefined, dup.id);
      if (before) {
        if (isVoid(before)) throw new OpError("invalid", "صورتحساب ابطال‌شده قابل ویرایش نیست.");
        if (isIssued(before)) {
          for (const k of ["amount", "adjustments", "currency", "number"]) {
            if (!sameValue(before[k], after[k])) {
              throw new OpError("invalid", "مبلغ و شماره صورتحساب صادرشده قابل تغییر نیست؛ آن را ابطال و صورتحساب اصلاحی صادر کنید.");
            }
          }
          if (!isIssued(after) && after.status !== "ابطال‌شده") {
            throw new OpError("invalid", "صورتحساب صادرشده به پیش‌نویس برنمی‌گردد.");
          }
        }
        if (allocatedToInvoice(db, after.id) > invoiceTotal(after)) {
          throw new OpError("invalid", "مبلغ جدید کمتر از دریافت‌های تخصیص‌یافته است.");
        }
      }
      if (after.status === "ابطال‌شده" && before?.status !== "ابطال‌شده") {
        throw new OpError("invalid", "برای ابطال از دکمه «ابطال» استفاده کنید تا دلیل ثبت شود.");
      }
      break;
    }
    case "expenses": {
      if (before) {
        if (isVoid(before)) throw new OpError("invalid", "هزینه ابطال‌شده قابل ویرایش نیست.");
        if (before.status === "تأییدشده" && (!sameValue(before.amount, after.amount) || before.currency !== after.currency)) {
          throw new OpError("invalid", "مبلغ هزینه تأییدشده قابل تغییر نیست؛ آن را ابطال و هزینه اصلاحی ثبت کنید.");
        }
      }
      if (after.status === "تأییدشده" && !after.approvedBy) throw new OpError("invalid", "برای هزینه تأییدشده، تأییدکننده را مشخص کنید.");
      if (after.status === "ابطال‌شده" && before?.status !== "ابطال‌شده") {
        throw new OpError("invalid", "برای ابطال از دکمه «ابطال» استفاده کنید.");
      }
      break;
    }
    case "receipts":
    case "payments": {
      if (before) {
        if (isVoid(before)) throw new OpError("invalid", "رکورد ابطال‌شده قابل ویرایش نیست.");
        if (!sameValue(before.amount, after.amount) || before.currency !== after.currency) {
          throw new OpError("invalid", "مبلغ دریافت/پرداخت ثبت‌شده تغییر نمی‌کند؛ آن را ابطال و رکورد اصلاحی ثبت کنید.");
        }
      }
      if ((after.amount || 0) <= 0) throw new OpError("invalid", "مبلغ باید بیشتر از صفر باشد.");
      break;
    }
    case "commitments":
      if (before && before.status !== "باز") throw new OpError("invalid", "تعهد تبدیل‌شده یا ابطال‌شده قابل ویرایش نیست.");
      break;
    case "decisions":
      if (before && before.status === "مصوب") {
        for (const k of ["subject", "decision", "decider", "date"]) {
          if (!sameValue(before[k], after[k])) {
            throw new OpError("invalid", "تصمیم مصوب مستقیم ویرایش نمی‌شود؛ از «اصلاح تصمیم» استفاده کنید تا نسخه قبلی حفظ شود.");
          }
        }
      }
      if (before?.status === "جایگزین‌شده" && after.status !== "جایگزین‌شده") {
        throw new OpError("invalid", "تصمیم جایگزین‌شده دوباره معتبر نمی‌شود.");
      }
      break;
    case "approvals": {
      if (["تأیید", "رد", "نیازمند اصلاح"].includes(after.status)) {
        if (!after.approver) throw new OpError("invalid", "تأییدکننده را مشخص کنید.");
        if (
          SENSITIVE_APPROVALS.has(after.type) &&
          after.requester &&
          after.requester === after.approver &&
          !db.settings.selfApprovalPolicy
        ) {
          throw new OpError(
            "invalid",
            "در موارد حساس، درخواست‌کننده نمی‌تواند همان تأییدکننده نهایی باشد (مگر سیاست مصوب در تنظیمات فعال شده باشد).",
          );
        }
        if (!after.decidedAt) after.decidedAt = ctx.now.slice(0, 10);
      }
      break;
    }
    case "changes":
      if (after.status === "مصوب" && !after.decisionId) {
        throw new OpError("invalid", "تغییر فقط با تصمیم مصوب، «مصوب» می‌شود؛ تصمیم مرتبط را انتخاب کنید.");
      }
      if (after.status === "مصوب" && after.decisionId) {
        const d = db.data.decisions.find((x) => x.id === after.decisionId);
        if (!d || d.status !== "مصوب") throw new OpError("invalid", "تصمیم مرتبط هنوز مصوب نیست.");
      }
      break;
    case "deliverables":
      if (after.acceptance === "پذیرفته‌شده توسط مشتری") {
        if (!after.acceptedBy) throw new OpError("invalid", "نام فرد مجاز پذیرنده را وارد کنید.");
        if (!after.acceptedAt) after.acceptedAt = ctx.now.slice(0, 10);
        if (before?.acceptance !== "پذیرفته‌شده توسط مشتری") {
          // پذیرش خروجی فقط «پیشنهاد بررسی مطالبه» می‌سازد؛ صورتحساب صادر نمی‌شود
          for (const b of db.data.billing) {
            if (b.deliverableId === after.id && !b.archived && b.status === "در انتظار شرط") {
              const old = { ...b };
              b.status = "آماده بررسی مطالبه";
              b.version += 1;
              b.updatedAt = ctx.now;
              ctx.touched("billing", b);
              ctx.log("update", "billing", old, b, `پیشنهاد بررسی مطالبه ${b.id} پس از پذیرش ${after.id}`);
            }
          }
        }
      }
      break;
    case "projects":
      if (before && before.stage !== after.stage) throw new OpError("invalid", "تغییر مرحله فقط از مسیر «عبور از مرحله» ممکن است.");
      break;
    case "tasks":
      // کار مسدود بدون دلیل ثبت‌شده نمی‌ماند: مسدود شدن فقط با مانع باز مرتبط
      if (after.status === "مسدود" && before?.status !== "مسدود" && !openBlockerFor(db, after.id)) {
        throw new OpError("invalid", "برای مسدود کردن کار از «مسدود کردن» استفاده کنید تا دلیل، مسئول و موعد رفع مانع ثبت شود.");
      }
      break;
  }
}

/* ---------------- عملیات ---------------- */

function create(ctx: Ctx, collection: CollectionKey, input: Record<string, any>, dedupeKey?: string, demoOverride?: boolean): Rec {
  const db = ctx.db;
  if (!COLLECTIONS.includes(collection)) throw new OpError("invalid", "نوع رکورد نامعتبر است.");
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
    ...Object.fromEntries(Object.entries(clean).filter(([, v]) => !isEmpty(v))),
    id: nextId(db, collection, demo),
    demo,
    version: 1,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    createdBy: ctx.by,
    updatedBy: ctx.by,
  } as Rec;
  if (ent.project) rec.projectId = input.projectId;
  if (dedupeKey) rec.dedupeKey = dedupeKey;
  // مرحله کار و خروجی جدید، اگر وارد نشده، همان مرحله فعلی پروژه است (دوباره انتخاب نمی‌شود)
  if ((collection === "tasks" || collection === "deliverables") && !rec.stage) {
    const label = STAGES.find((s) => s.key === db.data.projects.find((p) => p.id === rec.projectId)?.stage)?.label;
    if (label) rec.stage = label;
  }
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
  delete clean.projectId; // انتقال رکورد بین پروژه‌ها مجاز نیست
  const before = structuredClone(r);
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
  const idx = db.data[collection].indexOf(r);
  db.data[collection][idx] = after;
  ctx.touched(collection, after);
  ctx.log("update", collection, before, after, `ویرایش ${ENTITIES[collection].single} ${id}`, reason);
  return after;
}

function setFields(ctx: Ctx, collection: CollectionKey, r: Rec, fields: Record<string, any>, summary: string, reason?: string, op = "update") {
  const before = structuredClone(r);
  Object.assign(r, fields);
  r.version += 1;
  r.updatedAt = ctx.now;
  r.updatedBy = ctx.by;
  ctx.touched(collection, r);
  ctx.log(op, collection, before, r, summary, reason);
}

/** ساخت کار و تصمیم پیشنهادی از ردیف‌های صورت‌جلسه؛ ورود دوباره همان ردیف، رکورد تکراری نمی‌سازد */
function applyMeetingItems(ctx: Ctx, m: Rec, rawItems: MeetingItem[]) {
  const db = ctx.db;
  const items: MeetingItem[] = [];
  for (const raw of rawItems) {
    if (!raw || typeof raw.key !== "string" || !raw.text?.trim()) continue;
    if (!["task", "decision"].includes(raw.kind)) throw new OpError("invalid", "نوع مورد نامعتبر است.");
    const item: MeetingItem = {
      key: raw.key.slice(0, 60),
      kind: raw.kind,
      text: raw.text.trim(),
      owner: raw.owner?.trim() || undefined,
      side: raw.side,
      due: raw.due && ISO_DATE.test(raw.due) ? raw.due : undefined,
      createdRef: raw.createdRef,
    };
    const coll = item.kind === "task" ? "tasks" : "decisions";
    const dk = `meeting:${m.id}:${item.key}`;
    const existing = db.data[coll].find((r) => r.dedupeKey === dk);
    if (existing) item.createdRef = existing.id; // ورود دوباره، رکورد تکراری نمی‌سازد
    else if (!item.createdRef) {
      const rec =
        item.kind === "task"
          ? create(ctx, "tasks", { title: item.text, owner: item.owner, side: item.side || "تیم", due: item.due, projectId: m.projectId, meetingId: m.id }, dk, m.demo)
          : create(ctx, "decisions", { subject: item.text, status: "پیشنهاد", date: m.date, meetingId: m.id, source: `صورت‌جلسه ${m.id}`, projectId: m.projectId }, dk, m.demo);
      item.createdRef = rec.id;
    }
    items.push(item);
  }
  setFields(ctx, "meetings", m, { items }, `به‌روزرسانی اقدام‌ها و تصمیم‌های صورت‌جلسه ${m.id}`);
}

const TASK_DONE = ["انجام‌شده", "لغوشده"];
const openBlockerFor = (db: DB, taskId: string, exceptId?: string) =>
  db.data.risks.find((k) => k.id !== exceptId && !k.archived && k.kind === "مانع" && k.status !== "بسته" && (k.blockedTasks || []).includes(taskId));

export function applyOp(db: DB, op: Op, now: string): OpResult {
  const ctx = new Ctx(db, now);
  switch (op.type) {
    case "create": {
      if (op.items !== undefined && op.collection !== "meetings") throw new OpError("invalid", "ردیف اقدام و تصمیم فقط برای صورت‌جلسه است.");
      try {
        const rec = create(ctx, op.collection, op.data || {}, op.dedupeKey);
        if (op.collection === "meetings" && op.items?.length) applyMeetingItems(ctx, rec, op.items);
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
        if (op.collection === "invoices" && allocatedToInvoice(db, r.id) > 0) {
          throw new OpError("invalid", "به این صورتحساب دریافت تخصیص یافته است.");
        }
      }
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
      if (op.collection === "invoices" && allocatedToInvoice(db, r.id) > 0) {
        throw new OpError("invalid", "ابتدا تخصیص دریافت‌ها به این صورتحساب را بردارید یا آن دریافت‌ها را ابطال کنید.");
      }
      if ((op.collection === "expenses" || op.collection === "commitments") && allocatedToTarget(db, r.id) > 0) {
        throw new OpError("invalid", "به این مورد پرداخت تخصیص یافته است؛ ابتدا تخصیص پرداخت را اصلاح کنید.");
      }
      if (op.collection === "commitments" && r.status !== "باز") throw new OpError("invalid", "فقط تعهد باز ابطال می‌شود.");
      setFields(ctx, op.collection, r, { status: "ابطال‌شده", voidReason: op.reason.trim(), voidedAt: now }, `ابطال ${ent.single} ${r.id}`, op.reason, "void");
      return ctx.result();
    }
    case "settings": {
      const p = op.patch || {};
      const s = db.settings;
      const before = { ...s };
      if (p.userName !== undefined) {
        if (typeof p.userName !== "string" || !p.userName.trim()) throw new OpError("invalid", "نام کاربر خالی است.");
        s.userName = p.userName.trim();
      }
      if (p.people !== undefined) {
        if (!Array.isArray(p.people) || p.people.some((x) => typeof x !== "string")) throw new OpError("invalid", "فهرست افراد نامعتبر است.");
        s.people = [...new Set(p.people.map((x) => x.trim()).filter(Boolean))];
      }
      if (p.irrUnit !== undefined) s.irrUnit = p.irrUnit === "rial" ? "rial" : "toman";
      if (p.mode !== undefined) s.mode = p.mode === "demo" ? "demo" : "real";
      if (p.selfApprovalPolicy !== undefined) s.selfApprovalPolicy = !!p.selfApprovalPolicy;
      if (p.lastReportAt !== undefined) s.lastReportAt = String(p.lastReportAt);
      const changes = Object.keys(s)
        .filter((k) => !sameValue((before as any)[k], (s as any)[k]))
        .map((k) => ({ field: k, before: (before as any)[k], after: (s as any)[k] }));
      if (changes.length && !(changes.length === 1 && changes[0].field === "lastReportAt")) {
        const ev: AuditEvent = { id: crypto.randomUUID(), at: now, by: s.userName, op: "settings", collection: "settings", summary: "تغییر تنظیمات", changes };
        db.audit.push(ev);
        ctx.audit.push(ev);
      }
      return { ok: true, settings: s, audit: ctx.audit, records: [] };
    }
    case "reviseDecision": {
      const old = find(db, "decisions", op.id);
      checkVersion(old, op.baseVersion);
      if (!["مصوب", "پیشنهاد"].includes(old.status)) throw new OpError("invalid", "فقط تصمیم معتبر یا پیشنهادی اصلاح می‌شود.");
      if (!op.reason?.trim()) throw new OpError("invalid", "دلیل اصلاح را بنویسید.");
      const base = Object.fromEntries(
        ENTITIES.decisions.fields.filter((f) => !f.hideInForm).map((f) => [f.key, old[f.key]]),
      );
      const fresh = create(ctx, "decisions", { ...base, ...op.data, projectId: old.projectId, status: op.data.status || old.status }, undefined, old.demo);
      fresh.supersedes = old.id;
      setFields(ctx, "decisions", old, { status: "جایگزین‌شده", supersededBy: fresh.id }, `جایگزینی تصمیم ${old.id} با ${fresh.id}`, op.reason);
      ctx.touched("decisions", fresh);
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
      // پرداخت‌های تخصیص‌یافته به تعهد، به هزینه منتقل می‌شوند (دوباره‌شماری نمی‌شود)
      for (const p of db.data.payments) {
        if ((p.allocations || []).some((a: Allocation) => a.targetId === c.id)) {
          setFields(
            ctx,
            "payments",
            p,
            { allocations: p.allocations.map((a: Allocation) => (a.targetId === c.id ? { ...a, targetId: e.id } : a)) },
            `انتقال تخصیص پرداخت ${p.id} از ${c.id} به ${e.id}`,
          );
        }
      }
      setFields(ctx, "commitments", c, { status: "تبدیل‌شده به هزینه", expenseId: e.id }, `تبدیل تعهد ${c.id} به هزینه ${e.id}`);
      return ctx.result();
    }
    case "advanceStage": {
      const p = find(db, "projects", op.id);
      checkVersion(p, op.baseVersion);
      const cur = STAGES.findIndex((s) => s.key === p.stage);
      const to = STAGES.findIndex((s) => s.key === op.to);
      if (to < 0) throw new OpError("invalid", "مرحله مقصد نامعتبر است.");
      if (cur < 0) {
        // مرحله هنوز تعیین نشده: تعیین اولیه مرحله با دلیل
        if (!op.exception?.reason?.trim()) throw new OpError("invalid", "برای تعیین مرحله فعلی، مبنای آن (منبع تأیید) را بنویسید.");
        const item = { from: "", to: op.to, at: now, by: ctx.by, checks: [], missing: [], exception: { reason: op.exception.reason.trim(), approver: op.exception.approver?.trim() || "" } };
        setFields(ctx, "projects", p, { stage: op.to, stageHistory: [...(p.stageHistory || []), item] }, `تعیین مرحله ${p.id}: «${STAGES[to].label}»`, item.exception.reason, "stage");
        return ctx.result();
      }
      const isClosure = op.to === "closure";
      if (!isClosure && to !== cur + 1) throw new OpError("invalid", "عبور فقط به مرحله بعدی ممکن است (یا اختتام/توقف).");
      if (to === cur) throw new OpError("invalid", "پروژه همین حالا در این مرحله است.");
      const gate = STAGES[cur].gate as readonly string[];
      const checks = (op.checks || []).filter((c) => gate.includes(c));
      const missing = gate.filter((g) => !checks.includes(g));
      if (missing.length && !isClosure) {
        if (!op.exception?.reason?.trim() || !op.exception?.approver?.trim()) {
          throw new OpError("invalid", `شرط عبور کامل نیست (${missing.join("، ")}). عبور استثنا فقط با دلیل و نام مجوزدهنده ممکن است.`);
        }
      }
      const item = {
        from: p.stage,
        to: op.to,
        at: now,
        by: ctx.by,
        checks,
        missing,
        exception: missing.length && op.exception ? { reason: op.exception.reason.trim(), approver: op.exception.approver.trim() } : undefined,
      };
      setFields(
        ctx,
        "projects",
        p,
        {
          stage: op.to,
          stageHistory: [...(p.stageHistory || []), item],
          gateChecks: { ...(p.gateChecks || {}), [p.stage]: checks },
        },
        `عبور ${p.id} از «${STAGES[cur].label}» به «${STAGES[to].label}»${item.exception ? " (استثنا)" : ""}`,
        item.exception?.reason,
        "stage",
      );
      return ctx.result();
    }
    case "meetingItems": {
      const m = find(db, "meetings", op.id);
      checkVersion(m, op.baseVersion);
      applyMeetingItems(ctx, m, op.items || []);
      return ctx.result();
    }
    case "clientToProject": {
      const c = find(db, "clients", op.id);
      checkVersion(c, op.baseVersion);
      const linked = c.projectId && db.data.projects.find((p) => p.id === c.projectId && !p.archived);
      if (linked) throw new OpError("duplicate", `این مجموعه قبلاً به پروژه ${linked.id} تبدیل شده است.`, linked, linked.id);
      const p = create(
        ctx,
        "projects",
        {
          title: op.data.title || c.name,
          clientId: c.id,
          manager: op.data.manager || c.owner,
          why: c.goal,
          nextAction: c.nextAction,
          nextActionDue: c.nextActionDue,
          startDate: op.data.startDate,
        },
        `client:${c.id}`,
        c.demo,
      );
      setFields(ctx, "clients", c, { projectId: p.id, negotiationStage: "تبدیل به پروژه" }, `تبدیل ${c.id} به پروژه ${p.id}`);
      return ctx.result();
    }
    case "blockTask": {
      const t = find(db, "tasks", op.id);
      checkVersion(t, op.baseVersion);
      if (t.archived) throw new OpError("invalid", "کار بایگانی شده است.");
      if (TASK_DONE.includes(t.status)) throw new OpError("invalid", "کار بسته شده است.");
      if (t.status === "مسدود" && openBlockerFor(db, t.id)) throw new OpError("invalid", "این کار همین حالا مانع باز دارد.");
      const reason = op.data?.reason?.trim();
      if (!reason) throw new OpError("invalid", "دلیل مسدود شدن را بنویسید.");
      const k = create(
        ctx,
        "risks",
        {
          kind: "مانع",
          description: reason,
          owner: op.data.owner?.trim() || t.owner,
          due: op.data.due,
          startedAt: now.slice(0, 10),
          blockedTasks: [t.id],
          status: "باز",
          projectId: t.projectId,
        },
        undefined,
        t.demo,
      );
      // وضعیت قبل نگه داشته می‌شود تا با رفع مانع برگردد
      k.restoreStatus = { [t.id]: t.status || "آماده‌سازی" };
      setFields(ctx, "tasks", t, { status: "مسدود" }, `مسدود شدن ${t.id} با مانع ${k.id}`, reason);
      return ctx.result();
    }
    case "resolveBlocker": {
      const k = find(db, "risks", op.id);
      checkVersion(k, op.baseVersion);
      if (k.kind !== "مانع") throw new OpError("invalid", "این رکورد مانع نیست.");
      if (k.status === "بسته") throw new OpError("invalid", "این مانع قبلاً رفع شده است.");
      setFields(ctx, "risks", k, { status: "بسته", resolvedAt: now.slice(0, 10) }, `رفع مانع ${k.id}`, op.note?.trim() || undefined);
      if (op.unblock) {
        for (const id of k.blockedTasks || []) {
          const t = db.data.tasks.find((x) => x.id === id);
          if (!t || t.archived || t.status !== "مسدود" || openBlockerFor(db, t.id, k.id)) continue;
          const to = k.restoreStatus?.[t.id] && k.restoreStatus[t.id] !== "مسدود" ? k.restoreStatus[t.id] : "آماده اجرا";
          setFields(ctx, "tasks", t, { status: to }, `رفع مسدودی ${t.id} پس از رفع مانع ${k.id}`);
        }
      }
      return ctx.result();
    }
    case "approveChange": {
      const c = find(db, "changes", op.id);
      checkVersion(c, op.baseVersion);
      if (c.archived) throw new OpError("invalid", "درخواست تغییر بایگانی شده است.");
      if (!["پیشنهادی", "در انتظار تأیید"].includes(c.status)) throw new OpError("invalid", "فقط تغییر پیشنهادی یا در انتظار تأیید تصویب می‌شود.");
      const decider = op.data?.decider?.trim();
      if (!decider) throw new OpError("invalid", "تصمیم‌گیر را مشخص کنید.");
      // مانند تأییدهای حساس: درخواست‌کننده تغییر دامنه، تصویب‌کننده نهایی خودش نیست
      if (c.requester && c.requester.trim() === decider && !db.settings.selfApprovalPolicy) {
        throw new OpError("invalid", "درخواست‌کننده تغییر نمی‌تواند همان تصمیم‌گیر نهایی باشد (مگر سیاست مصوب در تنظیمات فعال شده باشد).");
      }
      const d = create(
        ctx,
        "decisions",
        {
          subject: `تصویب درخواست تغییر ${c.id}`,
          decision: op.data.decision?.trim() || c.description,
          status: "مصوب",
          decider,
          date: op.data.date || now.slice(0, 10),
          source: `درخواست تغییر ${c.id}`,
          affected: c.id,
          reason: c.reason,
          projectId: c.projectId,
        },
        `change:${c.id}:approve`,
        c.demo,
      );
      const patch: Record<string, unknown> = { status: "مصوب", decisionId: d.id };
      if (op.data.newBaseline?.trim()) patch.newBaseline = op.data.newBaseline.trim();
      setFields(ctx, "changes", c, patch, `تصویب تغییر ${c.id} با تصمیم ${d.id}`);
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
        if (!a || typeof a.targetId !== "string" || !Number.isSafeInteger(a.amount) || a.amount <= 0) {
          throw new OpError("invalid", "مبلغ تخصیص باید عدد مثبت باشد.");
        }
        const ex = allocs.find((x) => x.targetId === a.targetId);
        if (ex) ex.amount += a.amount;
        else allocs.push({ targetId: a.targetId, amount: a.amount });
      }
      const total = allocs.reduce((s, a) => s + a.amount, 0);
      if (total > r.amount) throw new OpError("invalid", "جمع تخصیص‌ها از مبلغ این رکورد بیشتر است.");
      for (const a of allocs) {
        if (coll === "receipts") {
          const inv = db.data.invoices.find((x) => x.id === a.targetId);
          if (!inv) throw new OpError("invalid", `صورتحساب ${a.targetId} پیدا نشد.`);
          if (inv.demo !== r.demo) throw new OpError("invalid", "داده نمایشی و واقعی به هم متصل نمی‌شوند.");
          if (isVoid(inv) || inv.archived) throw new OpError("invalid", `صورتحساب ${inv.id} ابطال یا بایگانی شده است.`);
          if (!isIssued(inv)) throw new OpError("invalid", `صورتحساب ${inv.id} هنوز صادر نشده است.`);
          if ((inv.currency || "IRR") !== (r.currency || "IRR")) throw new OpError("invalid", "ارز دریافت و صورتحساب یکسان نیست.");
          const others = allocatedToInvoice(db, inv.id, r.id);
          if (others + a.amount > invoiceTotal(inv)) {
            throw new OpError("invalid", `تخصیص به ${inv.id} بیش از مانده صورتحساب است.`);
          }
        } else {
          const t = db.data.expenses.find((x) => x.id === a.targetId) || db.data.commitments.find((x) => x.id === a.targetId);
          if (!t) throw new OpError("invalid", `هزینه یا تعهد ${a.targetId} پیدا نشد.`);
          if (t.demo !== r.demo) throw new OpError("invalid", "داده نمایشی و واقعی به هم متصل نمی‌شوند.");
          if (isVoid(t) || t.archived) throw new OpError("invalid", `${t.id} ابطال یا بایگانی شده است.`);
          if ((t.currency || "IRR") !== (r.currency || "IRR")) throw new OpError("invalid", "ارز یکسان نیست.");
          if (allocatedToTarget(db, t.id, r.id) + a.amount > t.amount) {
            throw new OpError("invalid", `تخصیص به ${t.id} بیش از مبلغ آن است.`);
          }
        }
      }
      setFields(ctx, coll, r, { allocations: allocs }, `تخصیص ${r.id}`);
      return ctx.result();
    }
  }
  throw new OpError("invalid", "عملیات ناشناخته است.");
}

/**
 * افزودن نسخه فایل به سند. place(docId, v) فایل را در جای نهایی می‌گذارد و مسیر نسبی را برمی‌گرداند.
 * اگر فایلی با همان محتوا (sha256) در همان پروژه باشد، سند تکراری ساخته نمی‌شود.
 */
export function addDocVersion(
  db: DB,
  now: string,
  args: {
    docId?: string;
    projectId: string;
    title?: string;
    category?: string;
    fileName: string;
    size: number;
    mime: string;
    sha256: string;
    note?: string;
    place: (docId: string, v: number) => string;
  },
): OpResult {
  const ctx = new Ctx(db, now);
  const project = checkProject(db, args.projectId, ctx.demo);
  for (const d of db.data.documents) {
    if (d.projectId !== project.id || d.archived) continue;
    const same = (d.versions || []).find((x: any) => x.sha256 === args.sha256);
    if (same) throw new OpError("duplicate", `همین فایل قبلاً در سند ${d.id} (نسخه ${same.v}) ذخیره شده است.`, d, d.id);
  }
  let doc: Rec;
  if (args.docId) {
    doc = find(db, "documents", args.docId);
    if (doc.archived) throw new OpError("invalid", "سند بایگانی شده است.");
    if (doc.projectId !== project.id) throw new OpError("invalid", "سند متعلق به پروژه دیگری است.");
  } else {
    doc = create(ctx, "documents", { title: args.title, category: args.category, projectId: args.projectId });
  }
  const versions = [...(doc.versions || [])];
  const v = versions.length ? Math.max(...versions.map((x: any) => x.v)) + 1 : 1;
  const stored = args.place(doc.id, v);
  versions.push({ v, fileName: args.fileName, stored, size: args.size, mime: args.mime, sha256: args.sha256, at: now, by: ctx.by, note: args.note });
  setFields(ctx, "documents", doc, { versions }, `افزودن نسخه ${v} به ${doc.id} (${args.fileName})`);
  return ctx.result();
}
