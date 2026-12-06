// محاسبات مشترک (سمت سرور برای کنترل و سمت رابط برای نمایش).
// همه مبالغ عدد صحیح در کوچک‌ترین واحد هستند؛ ارزها هرگز با هم جمع نمی‌شوند.

import type { Rec, Allocation } from "./types";
import { addMoney, type Currency, type MoneyByCur } from "./format";
import { diffDays, todayIso } from "./jalali";
import { ACTION_OPEN, CLOSED_STATES, MILESTONE_ACCEPTED } from "./schema";

/** هر ساختاری با data (نسخه ۱ یا ۲) برای محاسبات مالی کافی است */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type WithData = { data: Record<string, Rec[]> } | { data: any };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const list = (db: WithData, c: string): Rec[] => ((db as any).data?.[c] || []) as Rec[];

export const live = (r: Rec) => !r.archived;
export const isVoid = (r: Rec) => r.status === "ابطال‌شده";

/** مبلغ نهایی معتبر صورتحساب */
export function invoiceTotal(inv: Rec): number {
  return (inv.amount || 0) + (inv.adjustments || 0);
}

/** مجموع تخصیص‌های معتبر از دریافت‌ها به یک صورتحساب */
export function allocatedToInvoice(db: WithData, invoiceId: string, excludeReceiptId?: string): number {
  let sum = 0;
  for (const r of list(db, "receipts")) {
    if (!live(r) || isVoid(r) || r.id === excludeReceiptId) continue;
    for (const a of (r.allocations || []) as Allocation[]) if (a.targetId === invoiceId) sum += a.amount;
  }
  return sum;
}

export function invoiceBalance(db: WithData, inv: Rec): number {
  if (isVoid(inv)) return 0;
  return invoiceTotal(inv) - allocatedToInvoice(db, inv.id);
}

export function allocatedToTarget(db: WithData, targetId: string, excludePaymentId?: string): number {
  let sum = 0;
  for (const p of list(db, "payments")) {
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

/* ---------- خلاصه مالی ----------
 * وعده‌شده (قرارداد امضاشده + برنامه مطالبه) ≠ صورتحساب‌شده ≠ دریافت‌شده.
 */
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

export function financeSummary(db: WithData, filter: (r: Rec) => boolean, asOf = todayIso()): FinanceSummary {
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
  for (const c of list(db, "contracts").filter(ok)) {
    if (c.status !== "امضاشده") continue;
    if (c.direction === "هزینه‌ای (خرید)") continue;
    addMoney(s.agreed, (c.baseAmount || 0) - (c.discount || 0) - (c.deductions || 0), c.currency);
  }
  for (const inv of list(db, "invoices").filter(ok)) {
    if (isVoid(inv) || !isIssued(inv)) continue;
    addMoney(s.invoiced, invoiceTotal(inv), inv.currency);
    const bal = invoiceBalance(db, inv);
    addMoney(s.receivable, bal, inv.currency);
    if (bal > 0 && inv.due && diffDays(asOf, inv.due) > 0) addMoney(s.overdue, bal, inv.currency);
  }
  for (const r of list(db, "receipts").filter(ok)) {
    if (isVoid(r)) continue;
    addMoney(s.received, r.amount, r.currency);
    const un = unallocated(r);
    if (un > 0) addMoney(s.advances, un, r.currency);
  }
  for (const e of list(db, "expenses").filter(ok)) {
    if (isVoid(e)) continue;
    addMoney(s.expenses, e.amount, e.currency);
  }
  for (const c of list(db, "commitments").filter(ok)) {
    if (c.status && c.status !== "باز") continue; // تعهد تبدیل‌شده دوباره شمرده نمی‌شود
    addMoney(s.openCommitments, c.amount, c.currency);
  }
  for (const p of list(db, "payments").filter(ok)) {
    if (isVoid(p)) continue;
    addMoney(s.paid, p.amount, p.currency);
  }
  for (const b of list(db, "budgets").filter(ok)) addMoney(s.budget, b.amount, b.currency);
  for (const b of list(db, "billing").filter(ok)) {
    if (["صورتحساب شده", "لغوشده"].includes(b.status)) continue;
    addMoney(s.upcomingBilling, b.amount, b.currency);
  }
  const curs = new Set<Currency>([...Object.keys(s.received), ...Object.keys(s.paid)] as Currency[]);
  for (const c of curs) s.netCash[c] = (s.received[c] || 0) - (s.paid[c] || 0);
  return s;
}

/* ---------- پیشرفت: فقط از نقاط عطف پذیرفته‌شده یا وزن مصوب ---------- */

export interface Progress {
  mode: "percent" | "count" | "unknown";
  percent: number | null;
  accepted: number;
  total: number;
  rule: string;
}

export function progress(db: WithData, p: Rec): Progress {
  const ms = list(db, "milestones").filter((d) => live(d) && d.projectId === p.id && !["لغوشده"].includes(d.status));
  const accepted = ms.filter((d) => d.status === MILESTONE_ACCEPTED);
  if (!ms.length) return { mode: "unknown", percent: null, accepted: 0, total: 0, rule: "نقطه عطفی ثبت نشده؛ پیشرفت نامعلوم است." };
  const allWeighted = ms.every((d) => typeof d.weight === "number" && d.weight > 0);
  if (p.weightsApproved && allWeighted) {
    const total = ms.reduce((s, d) => s + d.weight, 0);
    const done = accepted.reduce((s, d) => s + d.weight, 0);
    return { mode: "percent", percent: Math.round((done / total) * 100), accepted: accepted.length, total: ms.length, rule: "مجموع وزن مصوب نقاط عطف پذیرفته‌شده ÷ مجموع وزن مصوب" };
  }
  return {
    mode: "count",
    percent: null,
    accepted: accepted.length,
    total: ms.length,
    rule: p.weightsApproved ? "وزن همه نقاط عطف ثبت نشده؛ فقط شمار پذیرفته‌شده‌ها" : "وزن‌ها مصوب نیستند؛ فقط شمار نقاط عطف پذیرفته‌شده",
  };
}

const byDueThenCreated = (a: Rec, b: Rec) => (a.due || "9999-99-99").localeCompare(b.due || "9999-99-99") || a.createdAt.localeCompare(b.createdAt);

export const isOpenAction = (a: Rec) => live(a) && ACTION_OPEN.includes(a.status || "باز");

export function openActions(db: WithData, projectId?: string): Rec[] {
  return list(db, "actions").filter((a) => isOpenAction(a) && (!projectId || a.projectId === projectId));
}

/** اقدام بعدی پروژه = نزدیک‌ترین اقدام باز (موعد، سپس زمان ثبت) */
export function nextAction(db: WithData, projectId: string): Rec | undefined {
  return openActions(db, projectId)
    .filter((a) => a.status !== "گزارش انجام")
    .sort(byDueThenCreated)[0];
}

/** اقدام‌های وابسته‌ای که به خاطر تأخیر یک اقدام در خطرند */
export function dependents(db: WithData, actionId: string): Rec[] {
  return list(db, "actions").filter((t) => live(t) && (t.dependsOn || []).includes(actionId));
}

/** مانع‌های باز (ریسک از نوع «مانع» که بسته نشده) */
export function openBlockers(db: WithData, projectId?: string): Rec[] {
  return list(db, "risks").filter((k) => live(k) && k.kind === "مانع" && k.status !== "بسته" && (!projectId || k.projectId === projectId));
}

/** آخرین تصمیم مصوب پروژه */
export function lastValidDecision(db: WithData, projectId: string): Rec | undefined {
  return list(db, "decisions")
    .filter((d) => live(d) && d.projectId === projectId && d.status === "مصوب")
    .sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt))[0];
}
