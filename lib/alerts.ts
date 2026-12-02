// محاسبه کارت‌های «اتاق فرمان» و اعلان‌ها از داده ثبت‌شده
import type { DB, Rec, AuditEvent } from "./types";
import { diffDays, todayIso } from "./jalali";
import { TASK_OPEN, STAGES } from "./schema";
import { invoiceBalance, isIssued, isVoid, lastActivity, nextAction, overallHealth } from "./calc";

export interface AlertItem {
  collection: keyof DB["data"];
  rec: Rec;
  note?: string;
}

export interface Alerts {
  decisions: AlertItem[];
  overdue: AlertItem[];
  today: AlertItem[];
  waitingCustomer: AlertItem[];
  attention: AlertItem[];
  receivables: AlertItem[];
  upcoming: AlertItem[];
  ready: AlertItem[];
  incomplete: AlertItem[];
  changes: AuditEvent[];
}

export function computeAlerts(
  db: DB,
  demo: boolean,
  f: { projectId?: string; owner?: string } = {},
  today = todayIso(),
): Alerts {
  const inScope = (r: Rec) =>
    r.demo === demo && !r.archived && (!f.projectId || r.projectId === f.projectId || r.id === f.projectId);
  const byOwner = (r: Rec) => !f.owner || r.owner === f.owner || r.manager === f.owner || r.approver === f.owner;
  const d = db.data;
  const openTasks = d.tasks.filter((t) => inScope(t) && byOwner(t) && TASK_OPEN.includes(t.status));
  const projects = d.projects.filter((p) => inScope(p) && !["لغوشده", "مختومه"].includes(p.status));
  const within = (iso: string | undefined, days: number) => !!iso && diffDays(iso, today) >= 0 && diffDays(iso, today) <= days;

  const a: Alerts = {
    decisions: [
      ...d.approvals.filter((x) => inScope(x) && ["درخواست‌شده", "نیازمند اصلاح"].includes(x.status)).map((rec) => ({ collection: "approvals" as const, rec, note: rec.type })),
      ...d.changes.filter((x) => inScope(x) && ["پیشنهادی", "در انتظار تأیید"].includes(x.status)).map((rec) => ({ collection: "changes" as const, rec, note: "تغییر دامنه" })),
      ...d.billing.filter((x) => inScope(x) && x.status === "آماده بررسی مطالبه").map((rec) => ({ collection: "billing" as const, rec, note: "بررسی مطالبه" })),
      ...d.decisions.filter((x) => inScope(x) && x.status === "پیشنهاد").map((rec) => ({ collection: "decisions" as const, rec, note: "تصمیم پیشنهادی" })),
    ],
    overdue: openTasks
      .filter((t) => t.due && diffDays(today, t.due) > 0)
      .sort((x, y) => x.due.localeCompare(y.due))
      .map((rec) => ({ collection: "tasks" as const, rec, note: rec.delayReason ? `علت: ${rec.delayReason}` : "علت تأخیر ثبت نشده" })),
    today: openTasks.filter((t) => t.due === today).map((rec) => ({ collection: "tasks" as const, rec })),
    waitingCustomer: [
      ...openTasks.filter((t) => t.side === "مشتری").map((rec) => ({ collection: "tasks" as const, rec })),
      // «منتظر مشتری» از کارهای طرف مشتری و خروجی‌های منتظر پذیرش خوانده می‌شود؛ پروژه فقط با وضعیت همکاری صریح می‌آید
      ...projects.filter((p) => p.status === "منتظر مشتری").map((rec) => ({ collection: "projects" as const, rec, note: "وضعیت همکاری: منتظر مشتری" })),
      ...d.deliverables.filter((x) => inScope(x) && x.acceptance === "در انتظار پذیرش").map((rec) => ({ collection: "deliverables" as const, rec, note: "منتظر پذیرش" })),
    ],
    attention: projects
      .map((p) => ({ p, h: overallHealth(p) }))
      .filter(({ h }) => h.level !== "خوب")
      .map(({ p, h }) => ({ collection: "projects" as const, rec: p, note: `${h.level}: ${h.reason}` })),
    receivables: d.invoices
      .filter((i) => inScope(i) && isIssued(i) && !isVoid(i) && i.due && diffDays(today, i.due) > 0 && invoiceBalance(db, i) > 0)
      .map((rec) => ({ collection: "invoices" as const, rec, note: "سررسید گذشته" })),
    upcoming: [
      ...d.commitments.filter((x) => inScope(x) && x.status === "باز" && within(x.due, 14)).map((rec) => ({ collection: "commitments" as const, rec, note: "تعهد هزینه" })),
      ...d.renewals.filter((x) => inScope(x) && x.status === "در انتظار تصمیم" && (within(x.decisionDue, 14) || within(x.paymentDue, 14))).map((rec) => ({ collection: "renewals" as const, rec, note: "تمدید" })),
      ...d.billing.filter((x) => inScope(x) && ["در انتظار شرط", "آماده بررسی مطالبه"].includes(x.status) && within(x.due, 14)).map((rec) => ({ collection: "billing" as const, rec, note: "قسط نزدیک" })),
      ...d.invoices.filter((x) => inScope(x) && isIssued(x) && !isVoid(x) && within(x.due, 14) && invoiceBalance(db, x) > 0).map((rec) => ({ collection: "invoices" as const, rec, note: "سررسید نزدیک" })),
    ],
    ready: d.deliverables
      .filter((x) => inScope(x) && ["آماده بررسی", "انجام‌شده توسط تیم"].includes(x.teamStatus) && x.acceptance !== "پذیرفته‌شده توسط مشتری")
      .map((rec) => ({ collection: "deliverables" as const, rec, note: rec.teamStatus })),
    incomplete: [
      ...projects
        .map((p) => ({ p, noNext: nextAction(db, p).source === "none" }))
        .filter(({ p, noNext }) => !p.manager || !p.stage || noNext)
        .map(({ p: rec, noNext }) => ({
          collection: "projects" as const,
          rec,
          note: [!rec.manager && "مدیر پروژه", !rec.stage && "مرحله", noNext && "کار باز (اقدام بعدی)"].filter(Boolean).join("، ") + " ثبت نشده",
        })),
      ...projects
        .filter((p) => {
          const last = lastActivity(db, p.id);
          return last && diffDays(today, last.slice(0, 10)) > 14;
        })
        .map((rec) => ({ collection: "projects" as const, rec, note: "بیش از ۱۴ روز بدون ثبت جدید" })),
      ...openTasks.filter((t) => !t.owner).map((rec) => ({ collection: "tasks" as const, rec, note: "مسئول تعیین نشده" })),
    ],
    changes: [],
  };
  const since = db.settings.lastReportAt || new Date(Date.now() - 7 * 86400000).toISOString();
  a.changes = db.audit
    .filter((e) => e.demo === demo && e.at > since && ["create", "stage", "void", "archive"].includes(e.op))
    .filter((e) => !f.projectId || e.projectId === f.projectId)
    .slice(-40)
    .reverse();
  return a;
}

export function stageName(k?: string) {
  return STAGES.find((s) => s.key === k)?.label || "تعیین‌نشده";
}
