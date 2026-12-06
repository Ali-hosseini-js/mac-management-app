// مهاجرت داده نسخه ۱ (VetBI / SNP 1.x، ۲۵ فرم F01–F25) به مدل SNP 2.
// تابع خالص: ورودی را تغییر نمی‌دهد. شناسه‌ها حفظ می‌شوند، هیچ رکوردی حذف نمی‌شود
// و هر فیلدی که جای مستقیم ندارد در rec.legacy.fields نگه داشته می‌شود.
/* eslint-disable @typescript-eslint/no-explicit-any */
import crypto from "node:crypto";
import { COLLECTIONS, type CollectionKey } from "../schema";
import { ENTITIES as V1_ENTITIES, COLLECTIONS as V1_COLLECTIONS } from "../legacy/schemaV1";
import type { AuditEvent, DB, Rec, Settings } from "../types";
export { defaultSettings };
import { financeSummary } from "../calc";
import { defaultSettings, nextId } from "./ops";

/** فیلدهای سیستمی که بدون تغییر منتقل می‌شوند */
const SYSTEM = ["id", "demo", "version", "createdAt", "updatedAt", "createdBy", "updatedBy", "archived", "archivedReason", "dedupeKey", "voidReason", "voidedAt", "projectId", "currency"];

export interface CollectionMapping {
  form: string;
  from: string;
  to: CollectionKey;
  /** فیلد نسخه ۱ ← فیلد نسخه ۲ */
  fields: Record<string, string>;
  /** فیلدهای ساختاری غیرفرمی که منتقل می‌شوند */
  passthrough?: string[];
  /** مقادیر ثابت یا تبدیل‌شده */
  set?: (r: any, ctx: MigrationCtx) => Record<string, any>;
  note: string;
}

interface MigrationCtx {
  v1: any;
  v2: DB;
  orgName: (projectId?: string) => string | undefined;
  orgIdOfProject: (projectId?: string) => string | undefined;
}

const TASK_STATUS: Record<string, string> = {
  "آماده‌سازی": "باز",
  "آماده اجرا": "باز",
  "در حال انجام": "در حال انجام",
  مسدود: "مسدود",
  "در بررسی": "گزارش انجام",
  "انجام‌شده": "انجام‌شده",
  لغوشده: "لغوشده",
};
const TICKET_STATUS: Record<string, string> = { باز: "باز", "در حال رسیدگی": "در حال انجام", "منتظر مشتری": "منتظر دیگران", "حل‌شده": "انجام‌شده", بسته: "انجام‌شده" };
const PROJECT_STATUS: Record<string, string> = { فعال: "فعال", "منتظر مشتری": "منتظر دیگران", "منتظر تیم": "فعال", متوقف: "متوقف", لغوشده: "لغوشده", مختومه: "مختومه" };
const APPROVAL_STATUS: Record<string, string> = { "درخواست‌شده": "در انتظار تصمیم", تأیید: "مصوب", رد: "رد", "نیازمند اصلاح": "نیازمند اصلاح", "پس‌گرفته‌شده": "پس‌گرفته‌شده" };
const CHANGE_STATUS: Record<string, string> = { پیشنهادی: "پیشنهاد", "در انتظار تأیید": "در انتظار تصمیم", مصوب: "مصوب", رد: "رد", "پس‌گرفته‌شده": "پس‌گرفته‌شده" };
const SEVERITY: Record<string, string> = { بحرانی: "بالا", بالا: "بالا", متوسط: "متوسط", پایین: "پایین" };

function milestoneStatus(r: any): string {
  if (r.acceptance === "پذیرفته‌شده توسط مشتری") return "پذیرفته‌شده";
  if (r.acceptance === "ردشده") return "ردشده";
  if (r.acceptance === "در انتظار پذیرش") return "در انتظار پذیرش";
  if (r.teamStatus === "انجام‌شده توسط تیم" || r.teamStatus === "آماده بررسی") return "گزارش تکمیل";
  if (r.teamStatus === "در حال آماده‌سازی") return "در حال انجام";
  return "برنامه‌ریزی";
}

const firstLine = (s: any, n = 160) => {
  const t = String(s || "").trim().split(/\n/)[0];
  return t.length > n ? t.slice(0, n - 1) + "…" : t;
};

/** جدول نگاشت ۲۵ فرم نسخه ۱؛ سند نگاشت فیلدبه‌فیلد از همین جدول ساخته می‌شود */
export const MAPPINGS: CollectionMapping[] = [
  {
    form: "F01",
    from: "clients",
    to: "organizations",
    fields: { name: "name", industry: "industry", legalName: "legalName", negotiationStage: "relationshipStage", owner: "owner", goal: "goal", confidentiality: "confidentiality", continueReason: "continueReason", notes: "notes" },
    set: () => ({ kind: "مشتری" }),
    note: "مجموعه/فرصت ← سازمان. رابط، تصمیم‌گیر و صاحب مسئله ← «افراد» مرتبط با سازمان. «اقدام بعدی» ← یک اقدام پیگیری.",
  },
  {
    form: "F02",
    from: "projects",
    to: "projects",
    fields: { title: "title", manager: "owner", stage: "stage", clientId: "organizationId", startDate: "startDate", why: "summary", weightsApproved: "weightsApproved", weightMethod: "weightMethod" },
    passthrough: ["stageHistory", "gateChecks"],
    set: (r) => ({ type: "تجاری", level: "پروژه", status: PROJECT_STATUS[r.status] || "فعال" }),
    note: "پروژه‌های نسخه ۱ همه پروژه تجاری مشتری بودند؛ نوع «تجاری» با همان دروازه‌های مرحله. «اقدام بعدی» دستی ← اقدام (فقط اگر کار باز نداشت). سلامت دستی و یادداشت‌ها در سوابق حفظ می‌شوند.",
  },
  { form: "F03", from: "problems", to: "references", fields: { state: "state", description: "body" }, set: (r) => ({ kind: "مسئله", title: firstLine(r.description) }), note: "سابقه فنی پیشرفته (فقط‌خواندنی در زبانه منابع پروژه)." },
  { form: "F04", from: "requirements", to: "references", fields: { question: "title", state: "state", kpiDefinition: "body" }, set: () => ({ kind: "نیازمندی و شاخص" }), note: "شناسنامه شاخص در سوابق فنی؛ فرمول‌ها در SNP دوباره وارد نمی‌شوند." },
  { form: "F05", from: "fitgaps", to: "references", fields: { need: "title", category: "state", gap: "body" }, set: () => ({ kind: "تطبیق با هسته" }), note: "سابقه فنی پیشرفته." },
  { form: "F06", from: "demos", to: "references", fields: { scenario: "title", decision: "state", feedback: "body" }, set: () => ({ kind: "دمو" }), note: "سابقه فنی پیشرفته." },
  {
    form: "F07",
    from: "deliverables",
    to: "milestones",
    fields: { title: "title", acceptedBy: "acceptedBy", acceptedAt: "acceptedAt", weight: "weight", dueBaseline: "dueBaseline", due: "due", description: "description" },
    set: (r) => ({ status: milestoneStatus(r) }),
    note: "خروجی ← نقطه عطف. «انجام‌شده توسط تیم» ← «گزارش تکمیل» (نه پذیرفته‌شده). پذیرش مشتری ← «پذیرفته‌شده» با پذیرنده و تاریخ.",
  },
  {
    form: "F08",
    from: "tasks",
    to: "actions",
    fields: { title: "title", owner: "owner", priority: "priority", due: "due", dueBaseline: "dueBaseline", deliverableId: "milestoneId", dependsOn: "dependsOn", description: "description", evidence: "evidence" },
    passthrough: ["meetingId"],
    set: (r, ctx) => {
      const open = !["انجام‌شده", "لغوشده"].includes(r.status);
      const status = TASK_STATUS[r.status] || "باز";
      const out: Record<string, any> = { status, kind: "اقدام", eventId: r.meetingId };
      if (r.side === "مشتری" && open && status !== "مسدود") {
        out.status = status === "گزارش انجام" ? status : "منتظر دیگران";
        out.waitingOn = ctx.orgName(r.projectId) || "مشتری";
      }
      return out;
    },
    note: "کار ← اقدام. «طرف مشتری» ← «منتظر دیگران» با نام سازمان پروژه. «در بررسی» ← «گزارش انجام» (منتظر تأیید شما).",
  },
  {
    form: "F09",
    from: "meetings",
    to: "events",
    fields: { subject: "title", date: "eventDate", participants: "participants", findings: "findings", proposals: "proposals", ambiguities: "ambiguities" },
    passthrough: ["items"],
    set: () => ({ kind: "جلسه", material: true }),
    note: "صورت‌جلسه ← رویداد از نوع جلسه. ردیف‌های اقدام/تصمیم صورت‌جلسه و پیوندشان حفظ می‌شود.",
  },
  {
    form: "F10",
    from: "decisions",
    to: "decisions",
    fields: { subject: "subject", decision: "decision", status: "status", options: "options", reason: "reason", decider: "decider", authority: "authority", date: "date", source: "source", affected: "affected", meetingId: "eventId", supersedes: "supersedes" },
    passthrough: ["supersededBy"],
    set: () => ({ kind: "تصمیم" }),
    note: "نسخه‌بندی تصمیم (جایگزین/جایگزین‌شده) دست‌نخورده می‌ماند.",
  },
  {
    form: "F11",
    from: "approvals",
    to: "decisions",
    fields: { subject: "subject", requester: "requester", approver: "decider", content: "decision", relatedRef: "affected", decidedAt: "date", note: "reason" },
    set: (r) => ({ kind: "تأیید", status: APPROVAL_STATUS[r.status] || "در انتظار تصمیم", approvalType: r.type }),
    note: "درخواست تأیید ← تصمیم از نوع «تأیید». تأییدهای انجام‌شده «مصوب» می‌مانند.",
  },
  {
    form: "F12",
    from: "changes",
    to: "decisions",
    fields: { requester: "requester", reason: "reason", description: "decision" },
    set: (r) => ({
      kind: "تغییر دامنه",
      subject: firstLine(r.description),
      status: CHANGE_STATUS[r.status] || "پیشنهاد",
      impact: [r.impactScope && `دامنه: ${r.impactScope}`, r.impactTime && `زمان: ${r.impactTime}`, r.impactCost && `هزینه: ${r.impactCost}`, r.impactSecurity && `امنیت: ${r.impactSecurity}`].filter(Boolean).join("\n") || undefined,
      approvedByDecision: r.decisionId,
    }),
    note: "درخواست تغییر ← تصمیم از نوع «تغییر دامنه». تصمیم مصوب پیوندی جداگانه حفظ می‌شود.",
  },
  {
    form: "F13",
    from: "risks",
    to: "risks",
    fields: { kind: "kind", description: "description", probability: "probability", impact: "impact", owner: "owner", response: "response", blockedTasks: "blockedActions", startedAt: "startedAt", due: "due", status: "status" },
    passthrough: ["resolvedAt"],
    set: (r) => (r.restoreStatus ? { restoreStatus: Object.fromEntries(Object.entries(r.restoreStatus).map(([k, v]) => [k, TASK_STATUS[v as string] || "باز"])) } : {}),
    note: "کارهای متوقف ← اقدام‌های متوقف (همان شناسه‌ها).",
  },
  { form: "F14", from: "tests", to: "references", fields: { title: "title", result: "state", deliverableId: "milestoneId", actual: "body" }, set: () => ({ kind: "آزمون و پذیرش" }), note: "شاهد آزمون و پذیرش، پیوندخورده به نقطه عطف." },
  {
    form: "F15",
    from: "contracts",
    to: "contracts",
    fields: { title: "title", docVersion: "docVersion", status: "status", signedAt: "signedAt", baseAmount: "baseAmount", discount: "discount", deductions: "deductions", scope: "scope", obligations: "obligations" },
    set: (r, ctx) => ({ direction: "درآمدی (فروش)", organizationId: ctx.orgIdOfProject(r.projectId) }),
    note: "مبالغ و وضعیت بدون تغییر؛ متن کامل سند در سوابق حفظ می‌شود.",
  },
  { form: "F16", from: "billing", to: "billing", fields: { milestone: "milestone", contractId: "contractId", condition: "condition", amount: "amount", due: "due", deliverableId: "milestoneId", status: "status" }, note: "بدون تغییر مالی." },
  { form: "F17", from: "invoices", to: "invoices", fields: { number: "number", billingId: "billingId", amount: "amount", adjustments: "adjustments", date: "date", due: "due", status: "status", accountingRef: "accountingRef" }, set: (r, ctx) => ({ organizationId: ctx.orgIdOfProject(r.projectId) }), note: "قفل صورتحساب صادرشده حفظ می‌شود." },
  { form: "F18", from: "receipts", to: "receipts", fields: { title: "title", amount: "amount", date: "date", account: "account", evidence: "evidence", status: "status" }, passthrough: ["allocations"], note: "تخصیص‌ها بدون تغییر." },
  { form: "F19", from: "budgets", to: "budgets", fields: { category: "category", amount: "amount", period: "period", budgetVersion: "budgetVersion" }, note: "بدون تغییر." },
  { form: "F20", from: "commitments", to: "commitments", fields: { title: "title", category: "category", amount: "amount", due: "due", reference: "reference", approvedBy: "approvedBy", status: "status", expenseId: "expenseId" }, note: "تعهد تبدیل‌شده دوباره شمرده نمی‌شود." },
  { form: "F21", from: "expenses", to: "expenses", fields: { title: "title", category: "category", amount: "amount", date: "date", payee: "payee", evidence: "evidence", approvedBy: "approvedBy", status: "status", commitmentId: "commitmentId" }, note: "بدون تغییر مالی." },
  { form: "F22", from: "payments", to: "payments", fields: { title: "title", amount: "amount", date: "date", account: "account", evidence: "evidence", approvedBy: "approvedBy", status: "status" }, passthrough: ["allocations"], note: "تخصیص‌ها بدون تغییر." },
  {
    form: "F23",
    from: "tickets",
    to: "actions",
    fields: { title: "title", owner: "owner", responseDue: "due", description: "description" },
    set: (r, ctx) => {
      const status = TICKET_STATUS[r.status] || "باز";
      return { kind: "پشتیبانی", status, priority: SEVERITY[r.severity], ...(status === "منتظر دیگران" ? { waitingOn: ctx.orgName(r.projectId) || "مشتری" } : {}) };
    },
    note: "تیکت پشتیبانی ← اقدام پیگیری از نوع «پشتیبانی». شدت، هدف رفع و نتیجه در سوابق.",
  },
  { form: "F24", from: "renewals", to: "renewals", fields: { title: "title", kind: "kind", decisionDue: "decisionDue", paymentDue: "paymentDue", amount: "amount", status: "status", note: "note" }, note: "پیگیری تمدید در «مالی» و «اتاق فرمان»." },
  { form: "F25", from: "documents", to: "sources", fields: { title: "title", confidentiality: "confidentiality", description: "description" }, passthrough: ["versions"], set: () => ({ kind: "فایل" }), note: "سند ← منبع. فایل‌ها و نسخه‌ها در همان مسیر می‌مانند." },
];

const COLLECTION_RENAME: Record<string, CollectionKey> = Object.fromEntries(MAPPINGS.map((m) => [m.from, m.to]));

export interface MigrationReport {
  at: string;
  from: 1;
  to: 2;
  ok: boolean;
  counts: { form: string; from: string; to: string; in: number; out: number; real: number; demo: number }[];
  created: { collection: string; count: number; reason: string }[];
  retainedFields: Record<string, string[]>;
  checks: { name: string; ok: boolean; detail: string }[];
}

const isEmpty = (v: any) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

export function migrateV1toV2(v1in: any, now = new Date().toISOString()): { db: DB; report: MigrationReport } {
  if (!v1in || v1in.schemaVersion !== 1 || !v1in.data) throw new Error("ورودی نسخه ۱ معتبر نیست.");
  const v1 = structuredClone(v1in);
  for (const c of V1_COLLECTIONS) v1.data[c] ||= [];
  const s1 = v1.settings || {};
  const settings: Settings = {
    ...defaultSettings(),
    userName: s1.userName || "مدیرعامل",
    irrUnit: s1.irrUnit === "rial" ? "rial" : "toman",
    mode: s1.mode === "demo" ? "demo" : "real",
    selfApprovalPolicy: !!s1.selfApprovalPolicy,
    lastReviewAt: s1.lastReportAt,
    people: Array.isArray(s1.people) ? s1.people : [],
  };
  const v2: DB = {
    schemaVersion: 2,
    rev: (v1.rev || 0) + 1,
    updatedAt: now,
    counters: {},
    settings,
    data: Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as DB["data"],
    audit: [],
    migrations: [...(v1.migrations || [])],
  };
  // شمارنده‌ها: مجموعه‌هایی که نام و پیشوندشان ثابت مانده ادامه پیدا می‌کنند
  for (const [k, n] of Object.entries(v1.counters || {})) {
    const demo = k.startsWith("demo:");
    const coll = demo ? k.slice(5) : k;
    const to = COLLECTION_RENAME[coll];
    if (to && to === coll) v2.counters[k] = n as number;
  }

  const projectsById = new Map<string, any>(v1.data.projects.map((p: any) => [p.id, p]));
  const clientsById = new Map<string, any>(v1.data.clients.map((c: any) => [c.id, c]));
  const ctx: MigrationCtx = {
    v1,
    v2,
    orgIdOfProject: (pid) => {
      const p = pid ? projectsById.get(pid) : undefined;
      return p?.clientId && clientsById.has(p.clientId) ? p.clientId : undefined;
    },
    orgName: (pid) => {
      const p = pid ? projectsById.get(pid) : undefined;
      return p?.clientId ? clientsById.get(p.clientId)?.name : undefined;
    },
  };

  const report: MigrationReport = { at: now, from: 1, to: 2, ok: true, counts: [], created: [], retainedFields: {}, checks: [] };

  for (const m of MAPPINGS) {
    const list: any[] = v1.data[m.from] || [];
    const v1Fields = new Set((V1_ENTITIES as any)[m.from].fields.map((f: any) => f.key));
    const retained = new Set<string>();
    for (const r of list) {
      const out: Rec = {} as Rec;
      for (const k of SYSTEM) if (r[k] !== undefined) (out as any)[k] = r[k];
      for (const [a, b] of Object.entries(m.fields)) if (!isEmpty(r[a])) out[b] = r[a];
      for (const k of m.passthrough || []) if (r[k] !== undefined) out[k] = r[k];
      if (m.set) for (const [k, v] of Object.entries(m.set(r, ctx))) if (!isEmpty(v)) out[k] = v;
      // هر فیلد دیگر (فرمی یا ساختاری) در سوابق نگه داشته می‌شود
      const handled = new Set([...SYSTEM, ...Object.keys(m.fields), ...(m.passthrough || [])]);
      const legacy: Record<string, any> = {};
      for (const [k, v] of Object.entries(r)) {
        if (handled.has(k) || isEmpty(v)) continue;
        legacy[k] = v;
        retained.add(v1Fields.has(k) ? k : `${k} (ساختاری)`);
      }
      // مقدار اصلی فیلدهایی که با تبدیل وضعیت منتقل شدند هم در سوابق می‌ماند
      out.legacy = { from: m.from, fields: legacy };
      if (m.from === "projects" && !out.stage) delete out.stage;
      v2.data[m.to].push(out);
    }
    report.retainedFields[`${m.form} ${m.from}`] = [...retained];
    report.counts.push({ form: m.form, from: m.from, to: m.to, in: list.length, out: list.length, real: list.filter((r) => !r.demo).length, demo: list.filter((r) => r.demo).length });
  }

  // ---- رکوردهای مشتق (بدون حدس): افراد و اقدام‌های پیگیری ----
  const createdCount: Record<string, number> = {};
  const mk = (collection: CollectionKey, demo: boolean, data: Record<string, any>, reason: string): Rec => {
    const rec: Rec = { ...data, id: nextId(v2, collection, demo), demo, version: 1, createdAt: now, updatedAt: now, createdBy: "مهاجرت به SNP 2", updatedBy: "مهاجرت به SNP 2" } as Rec;
    v2.data[collection].push(rec);
    createdCount[`${collection}|${reason}`] = (createdCount[`${collection}|${reason}`] || 0) + 1;
    return rec;
  };
  const contactKey = (name: string, orgId?: string) => `${name.trim().replace(/\s+/g, " ")}|${orgId || ""}`;
  const contacts = new Map<string, Rec>();
  const addContact = (name: string | undefined, demo: boolean, data: Record<string, any>, reason: string) => {
    if (!name?.trim()) return;
    const key = contactKey(name, data.organizationId);
    const ex = contacts.get(key);
    if (ex) {
      for (const [k, v] of Object.entries(data)) if (!isEmpty(v) && isEmpty(ex[k])) ex[k] = v;
      return;
    }
    contacts.set(key, mk("contacts", demo, { name: name.trim(), ...Object.fromEntries(Object.entries(data).filter(([, v]) => !isEmpty(v))) }, reason));
  };
  // اعضای تیم از تنظیمات («نام — نقش»)
  for (const raw of settings.people || []) {
    const [name, ...rest] = String(raw).split(/\s+[—–-]\s+/);
    addContact(name, false, { isTeam: true, role: rest.join(" — ") || undefined }, "اعضای تیم از تنظیمات نسخه ۱");
  }
  for (const c of v1.data.clients) {
    addContact(c.contactName, c.demo, { organizationId: c.id, role: c.contactRole, phone: c.contactPhone, email: c.contactEmail }, "رابط سازمان (F01)");
    addContact(c.decisionMaker, c.demo, { organizationId: c.id, role: "تصمیم‌گیر" }, "تصمیم‌گیر سازمان (F01)");
    addContact(c.problemOwner, c.demo, { organizationId: c.id, role: "صاحب مسئله" }, "صاحب مسئله (F01)");
  }
  const openTaskProjects = new Set(v1.data.tasks.filter((t: any) => !t.archived && !["انجام‌شده", "لغوشده"].includes(t.status)).map((t: any) => t.projectId));
  for (const c of v1.data.clients) {
    if (!c.nextAction?.trim() || c.archived) continue;
    const linkedProject = c.projectId && projectsById.get(c.projectId);
    if (linkedProject && (openTaskProjects.has(linkedProject.id) || linkedProject.nextAction)) continue;
    mk("actions", c.demo, { title: c.nextAction.trim(), due: c.nextActionDue, dueBaseline: c.nextActionDue, owner: c.owner, kind: "پیگیری", status: "باز", organizationId: c.id, projectId: linkedProject?.id, origin: `اقدام بعدی ${c.id}` }, "«اقدام بعدی» سازمان (F01)");
  }
  for (const p of v1.data.projects) {
    if (!p.nextAction?.trim() || p.archived || openTaskProjects.has(p.id)) continue;
    mk("actions", p.demo, { title: p.nextAction.trim(), due: p.nextActionDue, dueBaseline: p.nextActionDue, owner: p.manager, kind: "اقدام", status: "باز", projectId: p.id, origin: `اقدام بعدی دستی ${p.id}` }, "«اقدام بعدی» دستی پروژه (F02)");
  }
  for (const [k, n] of Object.entries(createdCount)) {
    const [collection, reason] = k.split("|");
    report.created.push({ collection, count: n, reason });
  }

  // ---- سوابق تغییرات: همه رویدادها حفظ و نام مجموعه‌ها به‌روز می‌شود ----
  for (const ev of (v1.audit || []) as AuditEvent[]) {
    const coll = ev.collection as string;
    const to = COLLECTION_RENAME[coll];
    v2.audit.push({ ...ev, collection: (to || coll) as AuditEvent["collection"], ...(to && to !== coll ? { legacyCollection: coll } : {}) } as AuditEvent);
  }

  report.checks = validateMigration(v1, v2);
  report.ok = report.checks.every((c) => c.ok);
  v2.audit.push({
    id: crypto.randomUUID(),
    at: now,
    by: "مهاجرت به SNP 2",
    op: "migrate",
    collection: "system",
    summary: `مهاجرت نسخه ۱ به ۲: ${report.counts.reduce((s, c) => s + c.in, 0)} رکورد منتقل شد، ${report.created.reduce((s, c) => s + c.count, 0)} رکورد مشتق ساخته شد.`,
  });
  return { db: v2, report };
}

/** کنترل‌های تطبیق پس از مهاجرت */
export function validateMigration(v1: any, v2: DB): { name: string; ok: boolean; detail: string }[] {
  const checks: { name: string; ok: boolean; detail: string }[] = [];
  const v2ids = new Map<string, string>();
  for (const c of COLLECTIONS) for (const r of v2.data[c]) v2ids.set(r.id, c);

  // ۱) هر رکورد نسخه ۱ دقیقاً یک بار در مجموعه مقصد
  const missing: string[] = [];
  let total = 0;
  for (const m of MAPPINGS) {
    for (const r of v1.data[m.from] || []) {
      total += 1;
      if (v2ids.get(r.id) !== m.to) missing.push(`${m.from}/${r.id}`);
    }
  }
  checks.push({ name: "همه رکوردهای نسخه ۱ منتقل شده‌اند", ok: missing.length === 0, detail: missing.length ? `گم‌شده: ${missing.join("، ")}` : `${total} رکورد، شناسه‌ها بدون تغییر` });

  // ۲) شناسه تکراری
  const seen = new Set<string>();
  const dups: string[] = [];
  for (const c of COLLECTIONS) {
    for (const r of v2.data[c]) {
      if (seen.has(r.id)) dups.push(r.id);
      seen.add(r.id);
    }
  }
  checks.push({ name: "شناسه تکراری وجود ندارد", ok: dups.length === 0, detail: dups.length ? dups.join("، ") : "یکتا" });

  // ۳) یکپارچگی ارجاع‌ها
  const broken: string[] = [];
  const refFields: [CollectionKey, string, boolean][] = [
    ["projects", "organizationId", false], ["actions", "milestoneId", false], ["actions", "dependsOn", true], ["actions", "organizationId", false], ["actions", "projectId", false],
    ["milestones", "projectId", false], ["events", "projectId", false], ["decisions", "eventId", false], ["decisions", "supersedes", false], ["risks", "blockedActions", true],
    ["billing", "milestoneId", false], ["billing", "contractId", false], ["invoices", "billingId", false], ["contracts", "organizationId", false], ["contacts", "organizationId", false],
    ["references", "milestoneId", false], ["sources", "projectId", false],
  ];
  for (const [c, f, multi] of refFields) {
    for (const r of v2.data[c]) {
      const vals = multi ? r[f] || [] : r[f] ? [r[f]] : [];
      for (const v of vals) if (!v2ids.has(v)) broken.push(`${r.id}.${f}→${v}`);
    }
  }
  for (const c of ["receipts", "payments"] as const) for (const r of v2.data[c]) for (const a of r.allocations || []) if (!v2ids.has(a.targetId)) broken.push(`${r.id}.allocation→${a.targetId}`);
  checks.push({ name: "ارجاع‌ها سالم‌اند", ok: broken.length === 0, detail: broken.length ? broken.slice(0, 20).join("، ") : "همه ارجاع‌ها به رکورد موجود اشاره می‌کنند" });

  // ۴) تطبیق مالی (به تفکیک ارز، واقعی و نمایشی جدا)
  for (const demo of [false, true]) {
    const a = financeSummary(v1, (r) => !!r.demo === demo);
    const b = financeSummary(v2, (r) => !!r.demo === demo);
    const same = JSON.stringify(a) === JSON.stringify(b);
    checks.push({ name: `تطبیق مالی ${demo ? "داده نمایشی" : "داده واقعی"}`, ok: same, detail: same ? "همه جمع‌ها به تفکیک ارز برابرند" : `قبل ${JSON.stringify(a)} / بعد ${JSON.stringify(b)}` });
  }

  // ۵) تصمیم‌های مصوب، قفل‌های مالی و شواهد پذیرش
  const approvedBefore = (v1.data.decisions || []).filter((d: any) => d.status === "مصوب").length + (v1.data.approvals || []).filter((d: any) => d.status === "تأیید").length + (v1.data.changes || []).filter((d: any) => d.status === "مصوب").length;
  const approvedAfter = v2.data.decisions.filter((d) => d.status === "مصوب").length;
  checks.push({ name: "تصمیم‌ها و تأییدهای مصوب حفظ شده‌اند", ok: approvedBefore === approvedAfter, detail: `${approvedBefore} قبل، ${approvedAfter} بعد` });
  const acceptedBefore = (v1.data.deliverables || []).filter((d: any) => d.acceptance === "پذیرفته‌شده توسط مشتری").length;
  const acceptedAfter = v2.data.milestones.filter((d) => d.status === "پذیرفته‌شده" && d.acceptedBy).length;
  checks.push({ name: "شواهد پذیرش حفظ شده‌اند", ok: acceptedBefore === acceptedAfter, detail: `${acceptedBefore} قبل، ${acceptedAfter} بعد (با پذیرنده)` });
  const lockedBefore = (v1.data.invoices || []).filter((i: any) => ["صادرشده", "ارسال‌شده", "ابطال‌شده"].includes(i.status)).length;
  const lockedAfter = v2.data.invoices.filter((i) => ["صادرشده", "ارسال‌شده", "ابطال‌شده"].includes(i.status)).length;
  checks.push({ name: "قفل صورتحساب‌های صادرشده/ابطال‌شده حفظ شده", ok: lockedBefore === lockedAfter, detail: `${lockedBefore} قبل، ${lockedAfter} بعد` });

  // ۶) فایل‌ها و سوابق تغییرات
  const verBefore = (v1.data.documents || []).reduce((s: number, d: any) => s + (d.versions || []).length, 0);
  const verAfter = v2.data.sources.reduce((s, d) => s + (d.versions || []).length, 0);
  checks.push({ name: "نسخه‌های فایل حفظ شده‌اند", ok: verBefore === verAfter, detail: `${verBefore} نسخه فایل، مسیرها بدون تغییر` });
  const auditBefore = (v1.audit || []).length;
  const auditMigrated = v2.audit.filter((e) => e.op !== "migrate").length;
  checks.push({ name: "سوابق تغییرات حفظ شده‌اند", ok: auditBefore === auditMigrated, detail: `${auditBefore} رویداد` });
  return checks;
}

/** خلاصه خوانا برای نمایش در خط فرمان و صفحه تنظیمات */
export function reportToText(r: MigrationReport): string {
  const lines = [`مهاجرت SNP نسخه ۱ → ۲ (${r.at})`, `نتیجه: ${r.ok ? "موفق" : "ناموفق"}`, "", "فرم | از | به | ورودی | خروجی | واقعی | نمایشی"];
  for (const c of r.counts) lines.push(`${c.form} | ${c.from} | ${c.to} | ${c.in} | ${c.out} | ${c.real} | ${c.demo}`);
  lines.push("", "رکوردهای مشتق:");
  for (const c of r.created) lines.push(`- ${c.collection}: ${c.count} (${c.reason})`);
  if (!r.created.length) lines.push("- هیچ");
  lines.push("", "کنترل‌ها:");
  for (const c of r.checks) lines.push(`${c.ok ? "✔" : "✘"} ${c.name} — ${c.detail}`);
  lines.push("", "فیلدهای حفظ‌شده در سوابق (بدون جای مستقیم در فرم‌های جدید):");
  for (const [k, v] of Object.entries(r.retainedFields)) if (v.length) lines.push(`- ${k}: ${v.join("، ")}`);
  return lines.join("\n");
}
