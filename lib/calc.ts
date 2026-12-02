// محاسبات مشترک (سمت سرور برای کنترل و سمت رابط برای نمایش).
// همه مبالغ عدد صحیح در کوچک‌ترین واحد هستند؛ ارزها هرگز با هم جمع نمی‌شوند.

import type { DB, Rec, Allocation } from "./types";
import { addMoney, type Currency, type MoneyByCur } from "./format";
import { diffDays, todayIso } from "./jalali";
import { CLOSED_STATES, STAGES, TASK_OPEN, HEALTH_DIMS } from "./schema";

export const live = (r: Rec) => !r.archived;
export const isVoid = (r: Rec) => r.status === "ابطال‌شده";

/** مبلغ نهایی معتبر صورتحساب */
export function invoiceTotal(inv: Rec): number {
  return (inv.amount || 0) + (inv.adjustments || 0);
}

/** مجموع تخصیص‌های معتبر از دریافت‌ها به یک صورتحساب */
export function allocatedToInvoice(db: Pick<DB, "data">, invoiceId: string, excludeReceiptId?: string): number {
  let sum = 0;
  for (const r of db.data.receipts) {
    if (!live(r) || isVoid(r) || r.id === excludeReceiptId) continue;
    for (const a of (r.allocations || []) as Allocation[]) if (a.targetId === invoiceId) sum += a.amount;
  }
  return sum;
}

export function invoiceBalance(db: Pick<DB, "data">, inv: Rec): number {
  if (isVoid(inv)) return 0;
  return invoiceTotal(inv) - allocatedToInvoice(db, inv.id);
}

export function allocatedToTarget(db: Pick<DB, "data">, targetId: string, excludePaymentId?: string): number {
  let sum = 0;
  for (const p of db.data.payments) {
    if (!live(p) || isVoid(p) || p.id === excludePaymentId) continue;
    for (const a of (p.allocations || []) as Allocation[]) if (a.targetId === targetId) sum += a.amount;
  }
  return sum;
}

export function unallocated(rec: Rec): number {
  const used = ((rec.allocations || []) as Allocation[]).reduce((s, a) => s + a.amount, 0);
  return (rec.amount || 0) - used;
}

export const isIssued = (inv: Rec) => ["صادرشده", "ارسال‌شده"].includes(inv.status);

export function isOverdue(due: string | undefined, status: string | undefined, today = todayIso()) {
  if (!due) return false;
  if (status && CLOSED_STATES.has(status)) return false;
  return diffDays(today, due) > 0;
}

/* ---------- خلاصه مالی ---------- */
export interface FinanceSummary {
  agreed: MoneyByCur;
  invoiced: MoneyByCur;
  received: MoneyByCur;
  receivable: MoneyByCur;
  overdue: MoneyByCur;
  advances: MoneyByCur;
  expenses: MoneyByCur;
  openCommitments: MoneyByCur;
  paid: MoneyByCur;
  budget: MoneyByCur;
  netCash: MoneyByCur;
  upcomingBilling: MoneyByCur;
}

export function financeSummary(db: Pick<DB, "data">, filter: (r: Rec) => boolean, asOf = todayIso()): FinanceSummary {
  const s: FinanceSummary = {
    agreed: {},
    invoiced: {},
    received: {},
    receivable: {},
    overdue: {},
    advances: {},
    expenses: {},
    openCommitments: {},
    paid: {},
    budget: {},
    netCash: {},
    upcomingBilling: {},
  };
  const ok = (r: Rec) => live(r) && filter(r);
  for (const c of db.data.contracts.filter(ok)) {
    if (c.status !== "امضاشده") continue;
    addMoney(s.agreed, (c.baseAmount || 0) - (c.discount || 0) - (c.deductions || 0), c.currency);
  }
  for (const inv of db.data.invoices.filter(ok)) {
    if (isVoid(inv) || !isIssued(inv)) continue;
    addMoney(s.invoiced, invoiceTotal(inv), inv.currency);
    const bal = invoiceBalance(db, inv);
    addMoney(s.receivable, bal, inv.currency);
    if (bal > 0 && inv.due && diffDays(asOf, inv.due) > 0) addMoney(s.overdue, bal, inv.currency);
  }
  for (const r of db.data.receipts.filter(ok)) {
    if (isVoid(r)) continue;
    addMoney(s.received, r.amount, r.currency);
    const un = unallocated(r);
    if (un > 0) addMoney(s.advances, un, r.currency);
  }
  for (const e of db.data.expenses.filter(ok)) {
    if (isVoid(e)) continue;
    addMoney(s.expenses, e.amount, e.currency);
  }
  for (const c of db.data.commitments.filter(ok)) {
    if (c.status && c.status !== "باز") continue; // تعهد تبدیل‌شده دوباره شمرده نمی‌شود
    addMoney(s.openCommitments, c.amount, c.currency);
  }
  for (const p of db.data.payments.filter(ok)) {
    if (isVoid(p)) continue;
    addMoney(s.paid, p.amount, p.currency);
  }
  for (const b of db.data.budgets.filter(ok)) addMoney(s.budget, b.amount, b.currency);
  for (const b of db.data.billing.filter(ok)) {
    if (["صورتحساب شده", "لغوشده"].includes(b.status)) continue;
    addMoney(s.upcomingBilling, b.amount, b.currency);
  }
  const curs = new Set<Currency>([...Object.keys(s.received), ...Object.keys(s.paid)] as Currency[]);
  for (const c of curs) s.netCash[c] = (s.received[c] || 0) - (s.paid[c] || 0);
  return s;
}

/* ---------- سلامت و پیشرفت پروژه ---------- */
const HEALTH_RANK: Record<string, number> = { خوب: 0, نامعلوم: 1, "نیازمند توجه": 2, بحرانی: 3 };

export function overallHealth(p: Rec): { level: string; reason: string } {
  let worst = "خوب";
  let anyUnknown = false;
  const parts: string[] = [];
  for (const d of HEALTH_DIMS) {
    const v = p[d.key] || "نامعلوم";
    if (v === "نامعلوم") anyUnknown = true;
    else if (v !== "خوب") parts.push(`${d.label}: ${v}`);
    if (HEALTH_RANK[v] > HEALTH_RANK[worst]) worst = v;
  }
  if (worst === "خوب" && anyUnknown) worst = "نامعلوم";
  let reason = p.healthReason || "";
  if (!reason) reason = parts.length ? parts.join("، ") : anyUnknown ? "سلامت برخی ابعاد ثبت نشده" : "";
  return { level: worst, reason };
}

export function progress(db: Pick<DB, "data">, p: Rec) {
  const dels = db.data.deliverables.filter((d) => live(d) && d.projectId === p.id);
  const accepted = dels.filter((d) => d.acceptance === "پذیرفته‌شده توسط مشتری");
  const allWeighted = dels.length > 0 && dels.every((d) => typeof d.weight === "number" && d.weight > 0);
  if (p.weightsApproved && allWeighted) {
    const total = dels.reduce((s, d) => s + d.weight, 0);
    const done = accepted.reduce((s, d) => s + d.weight, 0);
    return { mode: "percent" as const, percent: Math.round((done / total) * 100), accepted: accepted.length, total: dels.length };
  }
  return { mode: "count" as const, percent: null, accepted: accepted.length, total: dels.length };
}

export function stageIndex(key?: string) {
  const i = STAGES.findIndex((s) => s.key === key);
  return i < 0 ? 0 : i;
}

/** آخرین تصمیم معتبر پروژه */
export function lastValidDecision(db: Pick<DB, "data">, projectId: string): Rec | undefined {
  return db.data.decisions
    .filter((d) => live(d) && d.projectId === projectId && d.status === "مصوب")
    .sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt))[0];
}

/** آخرین ثبت معتبر (جدیدترین تغییر در هر رکورد پروژه) */
export function lastActivity(db: Pick<DB, "data">, projectId: string): string | undefined {
  let last: string | undefined;
  for (const list of Object.values(db.data)) {
    for (const r of list) {
      if (r.projectId === projectId || r.id === projectId) {
        if (!last || r.updatedAt > last) last = r.updatedAt;
      }
    }
  }
  return last;
}

export function openTasks(db: Pick<DB, "data">) {
  return db.data.tasks.filter((t) => live(t) && TASK_OPEN.includes(t.status || "آماده‌سازی"));
}

/** کارهای وابسته‌ای که به خاطر تأخیر یک کار در خطرند */
export function dependents(db: Pick<DB, "data">, taskId: string): Rec[] {
  return db.data.tasks.filter((t) => live(t) && (t.dependsOn || []).includes(taskId));
}

/* ---------- مرجع واحد: وضعیت پروژه از کار و خروجی ثبت‌شده (مرحله ۲) ---------- */

const byDueThenCreated = (a: Rec, b: Rec) =>
  (a.due || "9999-99-99").localeCompare(b.due || "9999-99-99") || a.createdAt.localeCompare(b.createdAt);

export interface NextAction {
  text?: string;
  due?: string;
  /** از کدام رکورد خوانده شده؛ اگر نباشد، مقدار دستی پروژه است */
  taskId?: string;
  source: "task" | "manual" | "none";
}

/**
 * اقدام بعدی پروژه = نزدیک‌ترین کار باز (بر اساس موعد، بعد زمان ثبت).
 * فقط وقتی پروژه هیچ کار بازی ندارد، متن دستی پروژه استفاده می‌شود.
 */
export function nextAction(db: Pick<DB, "data">, p: Rec): NextAction {
  const open = db.data.tasks.filter((t) => live(t) && t.projectId === p.id && TASK_OPEN.includes(t.status || "آماده‌سازی")).sort(byDueThenCreated);
  if (open.length) return { text: open[0].title, due: open[0].due, taskId: open[0].id, source: "task" };
  if (p.nextAction) return { text: p.nextAction, due: p.nextActionDue, source: "manual" };
  return { source: "none" };
}

export const hasOpenTasks = (db: Pick<DB, "data">, projectId: string) =>
  db.data.tasks.some((t) => live(t) && t.projectId === projectId && TASK_OPEN.includes(t.status || "آماده‌سازی"));

const ACCEPTED = "پذیرفته‌شده توسط مشتری";

export function unacceptedDeliverables(db: Pick<DB, "data">, projectId: string): Rec[] {
  return db.data.deliverables.filter((d) => live(d) && d.projectId === projectId && d.acceptance !== ACCEPTED && d.acceptance !== "ردشده").sort(byDueThenCreated);
}

export interface NextOutput {
  text?: string;
  due?: string;
  deliverableId?: string;
  source: "deliverable" | "manual" | "none";
}

/** خروجی بعد = نزدیک‌ترین خروجی پذیرفته‌نشده؛ متن دستی فقط وقتی خروجی بازی نیست */
export function nextOutput(db: Pick<DB, "data">, p: Rec): NextOutput {
  const d = unacceptedDeliverables(db, p.id)[0];
  if (d) return { text: d.title, due: d.due, deliverableId: d.id, source: "deliverable" };
  if (p.nextOutput) return { text: p.nextOutput, source: "manual" };
  return { source: "none" };
}

export interface WaitingOn {
  who: "مشتری" | "تیم" | "مانع باز" | "هیچ‌کس";
  /** کارهای طرف مشتری و خروجی‌های منتظر پذیرش */
  customer: { collection: "tasks" | "deliverables"; rec: Rec }[];
  blockers: Rec[];
}

/**
 * منتظر چه کسی هستیم = کارهای باز طرف مشتری و خروجی‌های «در انتظار پذیرش»؛
 * اگر نباشد و مانع باز باشد «مانع باز»، اگر کار باز تیم باشد «تیم».
 */
export function waitingOn(db: Pick<DB, "data">, p: Rec): WaitingOn {
  const open = (t: Rec) => live(t) && t.projectId === p.id && TASK_OPEN.includes(t.status || "آماده‌سازی");
  const customer = [
    ...db.data.tasks.filter((t) => open(t) && t.side === "مشتری").sort(byDueThenCreated).map((rec) => ({ collection: "tasks" as const, rec })),
    ...db.data.deliverables.filter((d) => live(d) && d.projectId === p.id && d.acceptance === "در انتظار پذیرش").map((rec) => ({ collection: "deliverables" as const, rec })),
  ];
  const blockers = openBlockers(db, p.id);
  const who = customer.length ? "مشتری" : blockers.length ? "مانع باز" : db.data.tasks.some(open) ? "تیم" : "هیچ‌کس";
  return { who, customer, blockers };
}

/** مانع‌های باز (ریسک از نوع «مانع» که بسته نشده) */
export function openBlockers(db: Pick<DB, "data">, projectId?: string): Rec[] {
  return db.data.risks.filter((k) => live(k) && k.kind === "مانع" && k.status !== "بسته" && (!projectId || k.projectId === projectId));
}
