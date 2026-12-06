// ساخت گزارش از رکوردهای ثبت‌شده: مارک‌داون برای خواندن/چاپ و جدول برای CSV.
// گزارش بیرونی: پروژه‌ها و منابع محرمانه حذف، اطلاعات تماس و (به انتخاب) مبالغ پوشانده می‌شوند. هیچ گزارشی خودکار ارسال نمی‌شود.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Rec } from "./types";
import { DECISION_PENDING } from "./schema";
import { fmtDate, fmtMoneyMulti, fmtMoney, faDigits, type Currency, type MoneyByCur } from "./format";
import { addDaysIso } from "./jalali";
import { commandCenter, changesSince, financeOverview, isOpen, ownerKind, projectStatus, recs, strategy, waitingItems, type View } from "./analytics";
import { invoiceBalance, isIssued, isVoid } from "./calc";

export type ReportType = "daily" | "weekly" | "monthly" | "project" | "strategy" | "decisions" | "risks" | "commitments" | "finance" | "external";

export const REPORT_TYPES: { key: ReportType; label: string; desc: string }[] = [
  { key: "daily", label: "خلاصه روزانه", desc: "اولویت‌های امروز، عقب‌افتاده‌ها، تصمیم‌ها، موانع و موعدهای مالی" },
  { key: "weekly", label: "بازبینی هفتگی", desc: "تغییرات هفت روز، وضعیت پروژه‌ها، انتظارها و هفته پیش رو" },
  { key: "monthly", label: "بازبینی ماهانه", desc: "نقاط عطف پذیرفته‌شده، تصمیم‌ها، مالی و هم‌راستایی با اهداف" },
  { key: "project", label: "وضعیت پروژه", desc: "مرحله، اقدام بعدی، موعد، انتظار، ریسک و خط زمانی" },
  { key: "strategy", label: "هم‌راستایی راهبردی", desc: "اهداف، پروژه‌های مرتبط، شواهد و شکاف‌ها" },
  { key: "decisions", label: "تصمیم‌ها", desc: "تصمیم‌های در انتظار و مصوب در بازه" },
  { key: "risks", label: "ریسک‌ها و موانع", desc: "موارد باز با مالک و موعد" },
  { key: "commitments", label: "تعهدات و پیگیری‌ها", desc: "اقدام‌های باز به تفکیک مسئول و انتظارها" },
  { key: "finance", label: "نمای مالی", desc: "وعده‌شده، صورتحساب‌شده، دریافت‌شده، تعهدات و موعدها" },
  { key: "external", label: "گزارش بیرونی (قابل ارائه)", desc: "بدون موارد محرمانه؛ پیش‌نمایش پیش از هر ارسال" },
];

export interface ReportOptions {
  type: ReportType;
  from?: string;
  to?: string;
  projectIds?: string[];
  audience: "internal" | "external";
  hideAmounts?: boolean;
  today: string;
}

export interface ReportOutput {
  title: string;
  markdown: string;
  tables: { name: string; rows: string[][] }[];
  redactions: string[];
}

const esc = (s: any) => String(s ?? "").replace(/\|/g, "∣").replace(/\n+/g, " ");
const d = (iso?: string) => (iso ? fmtDate(iso) : "نامعلوم");

function table(head: string[], rows: string[][]): string {
  if (!rows.length) return "_موردی نیست._\n";
  return [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.map(esc).join(" | ")} |`)].join("\n") + "\n";
}

export function buildReport(db: View, o: ReportOptions): ReportOutput {
  const external = o.audience === "external" || o.type === "external";
  const irr = db.settings.irrUnit;
  const redactions: string[] = [];
  const allProjects = recs(db, "projects");
  const confidentialIds = new Set(allProjects.filter((p) => p.confidential).map((p) => p.id));
  if (external && confidentialIds.size) redactions.push(`${faDigits(confidentialIds.size)} پروژه محرمانه و همه رکوردهای وابسته حذف شد.`);
  const scope = new Set(o.projectIds?.length ? o.projectIds : allProjects.map((p) => p.id));
  const inScope = (r: Rec) => {
    if (r.projectId && external && confidentialIds.has(r.projectId)) return false;
    if (o.projectIds?.length) return !!r.projectId && scope.has(r.projectId);
    return true;
  };
  const projects = allProjects.filter((p) => scope.has(p.id) && !(external && confidentialIds.has(p.id)));
  const money = (m: MoneyByCur) => (external && o.hideAmounts ? "[پوشانده‌شده]" : fmtMoneyMulti(m, irr));
  const one = (v: number, cur?: Currency) => (external && o.hideAmounts ? "[پوشانده‌شده]" : fmtMoney(v, cur || "IRR", irr));
  if (external && o.hideAmounts) redactions.push("مبالغ پوشانده شد.");
  if (external) redactions.push("اطلاعات تماس، موانع داخلی، تصمیم‌های در انتظار و نام مسئولان داخلی در گزارش بیرونی نمی‌آید.");

  const to = o.to || o.today;
  const span = o.type === "daily" ? 1 : o.type === "weekly" ? 7 : o.type === "monthly" ? 30 : 30;
  const from = o.from || addDaysIso(to, -span);
  const label = REPORT_TYPES.find((t) => t.key === o.type)?.label || "گزارش";
  const title = `${label} — ${o.type === "daily" ? d(o.today) : `${d(from)} تا ${d(to)}`}${external ? " (بیرونی)" : ""}`;
  const out: string[] = [`# ${title}`, "", `تهیه‌شده در ${d(o.today)} از رکوردهای SNP. ${external ? "نسخه بیرونی با حذف موارد محرمانه." : "داخلی و محرمانه."}`, ""];
  const tables: ReportOutput["tables"] = [];
  const cc = commandCenter(db, o.today);

  const projectTable = () => {
    const rows = projects
      .filter((p) => !["مختومه", "لغوشده"].includes(p.status))
      .map((p) => {
        const s = projectStatus(db, p, o.today);
        const prog = s.progress.mode === "percent" ? `${faDigits(s.progress.percent!)}٪ (وزن مصوب)` : s.progress.mode === "count" ? `${faDigits(s.progress.accepted)} از ${faDigits(s.progress.total)} پذیرفته‌شده` : "نامعلوم";
        return external
          ? [p.title, s.stage, p.status || "", s.deadline ? `${s.deadline.what} — ${d(s.deadline.date)}` : "نامعلوم", prog]
          : [p.title, s.stage, p.status || "", s.next ? `${s.next.title} (${s.next.owner || "مسئول نامعلوم"}، ${d(s.next.due)})` : "ثبت نشده", s.waiting.join("، ") || "—", s.attention.join("؛ ") || "—", prog, s.freshness.last ? d(s.freshness.last) : "نامعلوم"];
      });
    const head = external ? ["پروژه", "مرحله", "وضعیت", "موعد بعدی", "پیشرفت"] : ["پروژه", "مرحله", "وضعیت", "اقدام بعدی", "منتظر", "نیازمند توجه", "پیشرفت", "آخرین تغییر معنادار"];
    tables.push({ name: "پروژه‌ها", rows: [head, ...rows] });
    return table(head, rows);
  };

  const actionRows = (list: Rec[]) => list.filter(inScope).map((a) => [a.title, a.owner || "نامعلوم", d(a.due), a.status, a.projectId ? db.data.projects.find((p) => p.id === a.projectId)?.title || "" : "سطح شرکت"]);
  const actionHead = ["اقدام", "مسئول", "موعد", "وضعیت", "پروژه"];

  if (o.type === "daily" && !external) {
    out.push("## اولویت‌های امروز", table(["مورد", "چرا"], cc.priorities.filter((x) => inScope(x.rec)).map((x) => [x.label, x.why])));
    out.push("## عقب‌افتاده‌ها", table(["مورد", "نوع", "موعد"], cc.overdue.filter((x) => inScope(x.rec)).map((x) => [x.label, x.kind, d(x.date)])));
    out.push("## تصمیم‌های لازم", table(["تصمیم", "تا تاریخ"], cc.decisions.filter(inScope).map((x) => [x.subject, d(x.neededBy)])));
    out.push("## موانع باز", table(["مانع", "مالک", "از"], cc.blockers.filter(inScope).map((x) => [x.description, x.owner || "نامعلوم", d(x.startedAt)])));
    out.push("## منتظر چه کسی", table(["مورد", "منتظر", "روز"], cc.waiting.filter((w) => inScope(w.rec)).map((w) => [w.rec.title || w.rec.description, w.party, w.days === null ? "نامعلوم" : faDigits(w.days)])));
    out.push("## موعدهای مالی (۱۴ روز)", table(["مورد", "نوع", "تاریخ"], cc.finance.filter((x) => inScope(x.rec)).map((x) => [x.label, x.kind, d(x.date)])));
    out.push("## جلسات پیش رو", table(["جلسه", "تاریخ"], cc.meetings.filter(inScope).map((m) => [m.title, d(m.eventDate)])));
  }

  if (o.type === "weekly" || o.type === "monthly") {
    if (!external) {
      const ch = changesSince(db, from + "T00:00:00");
      out.push(`## تغییرات از ${d(from)}`, `${faDigits(ch.total)} تغییر ثبت‌شده.`, "");
      for (const g of ch.groups.filter((g) => !g.projectId || scope.has(g.projectId))) {
        out.push(`### ${g.title}`, ...g.lines.slice(0, 25).map((l) => `- ${l}`), "");
      }
    }
    out.push("## وضعیت پروژه‌ها", projectTable());
    const acc = recs(db, "milestones").filter((m) => inScope(m) && m.status === "پذیرفته‌شده" && m.acceptedAt && m.acceptedAt >= from && m.acceptedAt <= to);
    out.push("## نقاط عطف پذیرفته‌شده در بازه", table(["نقطه عطف", "پذیرنده", "تاریخ"], acc.map((m) => [m.title, external ? "—" : m.acceptedBy, d(m.acceptedAt)])));
    const next = recs(db, "milestones").filter((m) => inScope(m) && m.due && m.due > to && m.due <= addDaysIso(to, o.type === "weekly" ? 14 : 45) && !["پذیرفته‌شده", "ردشده", "لغوشده"].includes(m.status));
    out.push("## نقاط عطف پیش رو", table(["نقطه عطف", "موعد", "وضعیت"], next.map((m) => [m.title, d(m.due), m.status])));
    if (!external) {
      out.push("## منتظر چه کسی", table(["مورد", "منتظر", "روز"], cc.waiting.filter((w) => inScope(w.rec)).map((w) => [w.rec.title || w.rec.description, w.party, w.days === null ? "نامعلوم" : faDigits(w.days)])));
      const decided = recs(db, "decisions").filter((x) => inScope(x) && x.status === "مصوب" && x.date && x.date >= from && x.date <= to);
      out.push("## تصمیم‌های مصوب در بازه", table(["تصمیم", "تصمیم‌گیر", "تاریخ"], decided.map((x) => [x.subject, x.decider || "", d(x.date)])));
      out.push("## تصمیم‌های در انتظار", table(["تصمیم", "تا تاریخ"], cc.decisions.filter(inScope).map((x) => [x.subject, d(x.neededBy)])));
    }
  }

  if (o.type === "project" || o.type === "external") {
    for (const p of projects.filter((p) => !["لغوشده"].includes(p.status))) {
      const s = projectStatus(db, p, o.today);
      out.push(`## ${p.title}`, "");
      out.push(`- مرحله: ${s.stage} · وضعیت: ${p.status || "نامعلوم"}${s.orgName ? ` · طرف همکاری: ${s.orgName}` : ""}`);
      out.push(`- پیشرفت: ${s.progress.mode === "percent" ? `${faDigits(s.progress.percent!)}٪` : s.progress.mode === "count" ? `${faDigits(s.progress.accepted)} از ${faDigits(s.progress.total)} نقطه عطف پذیرفته‌شده` : "نامعلوم"} — ${s.progress.rule}`);
      if (s.deadline) out.push(`- موعد بعدی: ${s.deadline.what} — ${d(s.deadline.date)}`);
      if (!external) {
        out.push(`- اقدام بعدی: ${s.next ? `${s.next.title} (${s.next.owner || "مسئول نامعلوم"}، موعد ${d(s.next.due)})` : "ثبت نشده"}`);
        out.push(`- منتظر: ${s.waiting.join("، ") || "—"} · ریسک باز: ${faDigits(s.openRisks)} · مانع باز: ${faDigits(s.blockers.length)}`);
        out.push(`- آخرین تغییر معنادار: ${s.freshness.last ? d(s.freshness.last) : "نامعلوم"}${s.freshness.basis ? ` (${s.freshness.basis})` : ""}`);
        if (s.attention.length) out.push(`- نیازمند توجه: ${s.attention.join("؛ ")}`);
      }
      out.push("");
      const ms = recs(db, "milestones").filter((m) => m.projectId === p.id);
      out.push("### نقاط عطف", table(["عنوان", "وضعیت", "موعد"], ms.map((m) => [m.title, m.status, d(m.due)])));
      const evs = recs(db, "events").filter((e) => e.projectId === p.id && (!external || e.material)).sort((a, b) => (b.eventDate || "").localeCompare(a.eventDate || "")).slice(0, 8);
      out.push("### رویدادهای اخیر", table(["رویداد", "تاریخ"], evs.map((e) => [e.title, d(e.eventDate)])));
    }
  }

  if (o.type === "strategy") {
    const st = strategy(db, o.today);
    for (const a of st.objectives) {
      out.push(`## ${a.o.title}`, `- وضعیت: ${a.o.status || "فعال"} · پروژه‌های مرتبط: ${faDigits(a.projects.length)} · نقاط عطف پذیرفته‌شده: ${faDigits(a.acceptedMilestones)} از ${faDigits(a.milestones.length)} · اقدام باز: ${faDigits(a.openActions)}`);
      if (a.o.outcome) out.push(`- نتیجه مورد انتظار: ${a.o.outcome}`);
      out.push(`- شاهد: ${a.o.evidence || "ثبت نشده"}`);
      if (a.gaps.length) out.push(`- شکاف‌ها: ${a.gaps.join("؛ ")}`);
      out.push("");
    }
    out.push("## پروژه‌های فعال بدون هدف", table(["پروژه"], st.unaligned.map((p) => [p.title])));
    tables.push({ name: "اهداف", rows: [["هدف", "وضعیت", "پروژه‌ها", "پذیرفته‌شده", "شکاف"], ...st.objectives.map((a) => [a.o.title, a.o.status || "", String(a.projects.length), `${a.acceptedMilestones}/${a.milestones.length}`, a.gaps.join("؛ ")])] });
  }

  if (o.type === "decisions" && !external) {
    const all = recs(db, "decisions").filter(inScope);
    const pend = all.filter((x) => DECISION_PENDING.includes(x.status));
    const done = all.filter((x) => ["مصوب", "رد"].includes(x.status) && (x.date || x.updatedAt.slice(0, 10)) >= from);
    const h = ["موضوع", "نوع", "وضعیت", "تاریخ / تا تاریخ", "تصمیم‌گیر"];
    const rows = (l: Rec[]) => l.map((x) => [x.subject, x.kind || "", x.status, d(x.date || x.neededBy), x.decider || ""]);
    out.push("## در انتظار تصمیم", table(h, rows(pend)), `## تعیین تکلیف‌شده از ${d(from)}`, table(h, rows(done)));
    tables.push({ name: "تصمیم‌ها", rows: [h, ...rows(pend), ...rows(done)] });
  }

  if (o.type === "risks" && !external) {
    const rs = recs(db, "risks").filter((r) => inScope(r) && r.status !== "بسته");
    const h = ["شرح", "نوع", "مالک", "احتمال", "اثر", "موعد", "وضعیت"];
    const rows = rs.map((r) => [r.description, r.kind, r.owner || "نامعلوم", r.probability || "نامعلوم", r.impact || "نامعلوم", d(r.due), r.status]);
    out.push("## ریسک‌ها و موانع باز", table(h, rows));
    tables.push({ name: "ریسک‌ها", rows: [h, ...rows] });
  }

  if (o.type === "commitments" && !external) {
    const acts = recs(db, "actions").filter((a) => isOpen(a) && inScope(a));
    const mine = acts.filter((a) => ownerKind(a, db.settings) === "founder");
    const deleg = acts.filter((a) => ownerKind(a, db.settings) === "delegated");
    const unk = acts.filter((a) => ownerKind(a, db.settings) === "unknown");
    out.push("## اقدام‌های من", table(actionHead, actionRows(mine)), "## اقدام‌های واگذارشده", table(actionHead, actionRows(deleg)), "## بدون مسئول مشخص", table(actionHead, actionRows(unk)));
    const w = waitingItems(db, o.today).filter((x) => inScope(x.rec));
    out.push("## منتظر دیگران", table(["مورد", "منتظر", "روز"], w.map((x) => [x.rec.title || x.rec.description, x.party, x.days === null ? "نامعلوم" : faDigits(x.days)])));
    tables.push({ name: "اقدام‌ها", rows: [actionHead, ...actionRows(acts)] });
  }

  if (o.type === "finance" || o.type === "monthly") {
    const pid = o.projectIds?.length === 1 ? o.projectIds[0] : undefined;
    const f = financeOverview(db, pid, o.today);
    out.push("## نمای مالی", "مبالغ هر ارز جداگانه است و با هم جمع نمی‌شود.", "");
    const rows = [
      ["وعده‌شده (قرارداد امضاشده)", money(f.agreed)],
      ["برنامه مطالبه باز", money(f.upcomingBilling)],
      ["صورتحساب‌شده", money(f.invoiced)],
      ["دریافت‌شده", money(f.received)],
      ["مانده دریافتنی", money(f.receivable)],
      ["معوق", money(f.overdue)],
      ["پیش‌دریافت (تخصیص‌نیافته)", money(f.advances)],
      ["هزینه ثبت‌شده", money(f.expenses)],
      ["تعهد هزینه باز", money(f.openCommitments)],
      ["پرداخت‌شده", money(f.paid)],
      ["خالص نقدی (دریافت − پرداخت)", money(f.netCash)],
    ];
    out.push(table(["شاخص", "مبلغ"], rows));
    tables.push({ name: "خلاصه مالی", rows: [["شاخص", "مبلغ"], ...rows] });
    if (!external) {
      const open = recs(db, "invoices").filter((i) => inScope(i) && isIssued(i) && !isVoid(i) && invoiceBalance({ data: db.data }, i) > 0);
      out.push("### صورتحساب‌های باز", table(["شماره", "مانده", "سررسید"], open.map((i) => [i.number, one(invoiceBalance({ data: db.data }, i), i.currency), d(i.due)])));
      out.push("### موعدهای مالی پیش رو", table(["مورد", "نوع", "تاریخ"], cc.finance.filter((x) => inScope(x.rec)).map((x) => [x.label, x.kind, d(x.date)])));
    }
  }

  if (o.type === "external") out.push("## خلاصه پروژه‌ها", projectTable());

  out.push("", "---", external ? "_این گزارش پیش‌نمایش است و هیچ‌گاه خودکار ارسال نمی‌شود. پیش از ارسال بازبینی کنید._" : "_داخلی — شامل اطلاعات مدیریتی محرمانه._");
  if (!tables.length) tables.push({ name: "پروژه‌ها", rows: [] });
  return { title, markdown: out.join("\n"), tables, redactions };
}

export function toCsv(rows: string[][]): string {
  return "﻿" + rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\n");
}
