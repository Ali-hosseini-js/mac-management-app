// مرحله ۳ — پیشنهاد سلامت پروژه از داده ثبت‌شده.
// فقط پیشنهاد است: تا مدیر نپذیرد چیزی ذخیره نمی‌شود. هر پیشنهاد رکوردهای منبعش را نام می‌برد.
import type { DB, Rec } from "./types";
import type { CollectionKey } from "./schema";
import { HEALTH_DIMS, TASK_OPEN } from "./schema";
import { invoiceBalance, isIssued, isVoid, live, openBlockers } from "./calc";
import { diffDays, todayIso } from "./jalali";
import { faDigits } from "./format";

export type HealthLevel = "خوب" | "نیازمند توجه" | "بحرانی" | "نامعلوم";
export type HealthKey = "healthTime" | "healthScope" | "healthData" | "healthFinance";

export interface HealthSource {
  collection: CollectionKey;
  id: string;
}

export interface HealthSuggestion {
  key: HealthKey;
  label: string;
  level: HealthLevel;
  /** دلیل به زبان ساده، با شمار و نوع رکوردها */
  reason: string;
  sources: HealthSource[];
}

/** آستانه‌ها؛ در یک جا تا با تصمیم مدیریت قابل تغییر باشند */
export const HEALTH_RULES = {
  /** کار یا مانعی که بیش از این روز گذشته باشد، بحرانی است */
  lateDaysCritical: 14,
  /** تعداد کار عقب‌افتاده‌ای که بحرانی است */
  lateTasksCritical: 3,
  /** تغییر در انتظار که بیش از این روز مانده باشد، بحرانی است */
  pendingChangeDaysCritical: 14,
  /** مطالبه سررسیدگذشته بیش از این روز، بحرانی است */
  receivableDaysCritical: 30,
};

const src = (collection: CollectionKey, recs: Rec[]): HealthSource[] => recs.map((r) => ({ collection, id: r.id }));
const n = (x: number) => faDigits(x);

export function suggestHealth(db: Pick<DB, "data">, p: Rec, today = todayIso()): HealthSuggestion[] {
  const of = (c: CollectionKey) => db.data[c].filter((r) => live(r) && r.projectId === p.id);
  const R = HEALTH_RULES;
  const out: HealthSuggestion[] = [];
  const label = (k: HealthKey) => HEALTH_DIMS.find((d) => d.key === k)!.label;

  /* ---------- زمان: کار و خروجی عقب‌افتاده، و موعدی که از مبنا جلوتر رفته ---------- */
  {
    const tasks = of("tasks").filter((t) => TASK_OPEN.includes(t.status || "آماده‌سازی"));
    const dels = of("deliverables").filter((d) => d.acceptance !== "پذیرفته‌شده توسط مشتری" && d.acceptance !== "ردشده");
    const lateT = tasks.filter((t) => t.due && diffDays(today, t.due) > 0);
    const lateD = dels.filter((d) => d.due && diffDays(today, d.due) > 0);
    const slipped = [...tasks, ...dels].filter((x) => x.due && x.dueBaseline && x.due > x.dueBaseline && !lateT.includes(x) && !lateD.includes(x));
    const veryLate = lateT.filter((t) => diffDays(today, t.due) > R.lateDaysCritical);
    const dated = [...tasks, ...dels].filter((x) => x.due);
    let level: HealthLevel;
    const parts: string[] = [];
    if (lateD.length) parts.push(`${n(lateD.length)} خروجی از موعد گذشته`);
    if (lateT.length) parts.push(`${n(lateT.length)} کار عقب‌افتاده${veryLate.length ? ` (${n(veryLate.length)} مورد بیش از ${n(R.lateDaysCritical)} روز)` : ""}`);
    if (slipped.length) parts.push(`${n(slipped.length)} موعد جلوتر از مبنا`);
    if (lateD.length || lateT.length >= R.lateTasksCritical || veryLate.length) level = "بحرانی";
    else if (lateT.length || slipped.length) level = "نیازمند توجه";
    else if (dated.length) {
      level = "خوب";
      parts.push(`${n(dated.length)} کار و خروجی باز، همه در موعد`);
    } else {
      level = "نامعلوم";
      parts.push("کار یا خروجی باز با موعد ثبت نشده");
    }
    out.push({ key: "healthTime", label: label("healthTime"), level, reason: parts.join("، "), sources: [...src("deliverables", lateD), ...src("tasks", lateT), ...slipped.map((x) => ({ collection: (x.acceptance !== undefined ? "deliverables" : "tasks") as CollectionKey, id: x.id }))] });
  }

  /* ---------- دامنه: درخواست‌های تغییر بلاتکلیف ---------- */
  {
    const pending = of("changes").filter((c) => ["پیشنهادی", "در انتظار تأیید"].includes(c.status));
    const old = pending.filter((c) => diffDays(today, c.createdAt.slice(0, 10)) > R.pendingChangeDaysCritical);
    const approved = of("changes").filter((c) => c.status === "مصوب");
    const defined = of("deliverables").length + of("requirements").length;
    let level: HealthLevel;
    let reason: string;
    if (pending.length >= 3 || old.length) {
      level = "بحرانی";
      reason = `${n(pending.length)} درخواست تغییر بلاتکلیف${old.length ? `، ${n(old.length)} مورد بیش از ${n(R.pendingChangeDaysCritical)} روز` : ""}`;
    } else if (pending.length) {
      level = "نیازمند توجه";
      reason = `${n(pending.length)} درخواست تغییر در انتظار تصمیم`;
    } else if (defined) {
      level = "خوب";
      reason = `تغییر بلاتکلیفی نیست${approved.length ? `؛ ${n(approved.length)} تغییر مصوب` : ""}`;
    } else {
      level = "نامعلوم";
      reason = "خروجی یا نیازمندی ثبت نشده که دامنه را تعریف کند";
    }
    out.push({ key: "healthScope", label: label("healthScope"), level, reason, sources: src("changes", pending) });
  }

  /* ---------- داده: آزمون ناموفق و مانع باز ---------- */
  {
    const tests = of("tests");
    const failed = tests.filter((t) => t.result === "ناموفق");
    const passed = tests.filter((t) => (t.result || "").startsWith("موفق"));
    const blockers = openBlockers(db, p.id);
    const oldBlockers = blockers.filter((b) => diffDays(today, (b.startedAt || b.createdAt).slice(0, 10)) > R.lateDaysCritical);
    const parts: string[] = [];
    if (failed.length) parts.push(`${n(failed.length)} آزمون ناموفق`);
    if (blockers.length) parts.push(`${n(blockers.length)} مانع باز${oldBlockers.length ? ` (${n(oldBlockers.length)} مورد بیش از ${n(R.lateDaysCritical)} روز)` : ""}`);
    let level: HealthLevel;
    if (failed.length >= 2 || oldBlockers.length) level = "بحرانی";
    else if (failed.length || blockers.length) level = "نیازمند توجه";
    else if (passed.length) {
      level = "خوب";
      parts.push(`${n(passed.length)} آزمون موفق، مانع بازی نیست`);
    } else {
      level = "نامعلوم";
      parts.push("آزمونی ثبت نشده");
    }
    out.push({ key: "healthData", label: label("healthData"), level, reason: parts.join("، "), sources: [...src("tests", failed), ...src("risks", blockers)] });
  }

  /* ---------- مالی: مطالبه سررسیدگذشته و هزینه بیش از بودجه ---------- */
  {
    const issued = of("invoices").filter((i) => isIssued(i) && !isVoid(i));
    const overdue = issued.filter((i) => i.due && diffDays(today, i.due) > 0 && invoiceBalance(db, i) > 0);
    const veryOverdue = overdue.filter((i) => diffDays(today, i.due) > R.receivableDaysCritical);
    // هر ارز جدا؛ فقط وقتی بودجه همان ارز ثبت شده باشد
    const spent: Record<string, number> = {};
    const budget: Record<string, number> = {};
    for (const e of of("expenses")) if (!isVoid(e)) spent[e.currency || "IRR"] = (spent[e.currency || "IRR"] || 0) + (e.amount || 0);
    for (const c of of("commitments")) if (c.status === "باز") spent[c.currency || "IRR"] = (spent[c.currency || "IRR"] || 0) + (c.amount || 0);
    for (const b of of("budgets")) budget[b.currency || "IRR"] = (budget[b.currency || "IRR"] || 0) + (b.amount || 0);
    const over = Object.keys(budget).filter((cur) => (spent[cur] || 0) > budget[cur]);
    const parts: string[] = [];
    if (overdue.length) parts.push(`${n(overdue.length)} صورتحساب سررسیدگذشته${veryOverdue.length ? ` (${n(veryOverdue.length)} مورد بیش از ${n(R.receivableDaysCritical)} روز)` : ""}`);
    if (over.length) parts.push(`هزینه و تعهد باز بیش از بودجه (${over.map((c) => (c === "IRR" ? "ریال" : c === "USD" ? "دلار" : "یورو")).join("، ")})`);
    let level: HealthLevel;
    if (veryOverdue.length) level = "بحرانی";
    else if (overdue.length || over.length) level = "نیازمند توجه";
    else if (issued.length || of("contracts").length || Object.keys(budget).length) {
      level = "خوب";
      parts.push("مطالبه معوق یا هزینه بیش از بودجه نیست");
    } else {
      level = "نامعلوم";
      parts.push("قرارداد، صورتحساب یا بودجه‌ای ثبت نشده");
    }
    out.push({
      key: "healthFinance",
      label: label("healthFinance"),
      level,
      reason: parts.join("، "),
      sources: [...src("invoices", overdue), ...(over.length ? src("budgets", of("budgets").filter((b) => over.includes(b.currency || "IRR"))) : [])],
    });
  }
  return out;
}

/** دلیل مکتوب برای ذخیره همراه پذیرش پیشنهاد */
export function suggestionReason(s: HealthSuggestion[]): string {
  return s
    .filter((x) => x.level !== "خوب")
    .map((x) => `${x.label}: ${x.reason}`)
    .join("؛ ");
}
