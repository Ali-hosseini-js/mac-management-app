"use client";
import React, { useMemo, useState } from "react";
import { useStore } from "@/components/store";
import { financeOverview, financialDeadlines, recs as recsOf } from "@/lib/analytics";
import { invoiceBalance, isIssued, isVoid } from "@/lib/calc";
import { ENTITIES, type CollectionKey } from "@/lib/schema";
import { fmtMoney, type Currency, type MoneyByCur } from "@/lib/format";
import { todayIso } from "@/lib/jalali";
import { Badge, PageHead } from "@/components/ui";
import { RecRow, Section } from "@/components/Blocks";
import { EntityList } from "@/components/EntityList";

const REGISTERS: CollectionKey[] = ["contracts", "billing", "invoices", "receipts", "commitments", "expenses", "payments", "budgets", "renewals"];

export default function FinancePage() {
  const { db, settings } = useStore();
  const [scope, setScope] = useState<string>("");
  const today = todayIso();
  const f = useMemo(() => (db ? financeOverview(db, scope && scope !== "__company" ? scope : undefined, today) : null), [db, scope, today]);
  if (!db || !settings || !f) return null;
  const u = settings.irrUnit;
  const curs = [...new Set(Object.values(f).flatMap((m) => Object.keys(m)))] as Currency[];
  const cell = (m: MoneyByCur, c: Currency) => (m[c] === undefined ? <span className="muted">—</span> : <span className="num">{fmtMoney(m[c]!, c, u)}</span>);
  const ROWS: { label: string; m: MoneyByCur; rule: string; strong?: boolean }[] = [
    { label: "وعده‌شده (قرارداد امضاشده)", m: f.agreed, rule: "مبلغ پایه − تخفیف − کسورات قراردادهای درآمدی امضاشده" },
    { label: "برنامه مطالبه باز", m: f.upcomingBilling, rule: "مراحل مطالبه‌ای که هنوز صورتحساب نشده‌اند" },
    { label: "صورتحساب‌شده", m: f.invoiced, rule: "صورتحساب‌های صادر/ارسال‌شده و ابطال‌نشده (با تعدیلات)" },
    { label: "دریافت‌شده", m: f.received, rule: "همه دریافت‌های ابطال‌نشده", strong: true },
    { label: "مانده دریافتنی", m: f.receivable, rule: "صورتحساب‌شده − دریافت‌های تخصیص‌یافته به همان صورتحساب", strong: true },
    { label: "معوق", m: f.overdue, rule: "مانده صورتحساب‌هایی که سررسیدشان گذشته" },
    { label: "پیش‌دریافت", m: f.advances, rule: "بخش تخصیص‌نیافته دریافت‌ها" },
    { label: "بودجه مصوب", m: f.budget, rule: "جمع ردیف‌های بودجه" },
    { label: "تعهد هزینه باز", m: f.openCommitments, rule: "تعهدهای باز؛ تعهد تبدیل‌شده به هزینه دوباره شمرده نمی‌شود" },
    { label: "هزینه ثبت‌شده", m: f.expenses, rule: "هزینه‌های ابطال‌نشده" },
    { label: "پرداخت‌شده", m: f.paid, rule: "پرداخت‌های ابطال‌نشده" },
    { label: "خالص نقدی", m: f.netCash, rule: "دریافت‌شده − پرداخت‌شده", strong: true },
  ];
  const inScope = (r: { projectId?: string }) => !scope || (scope === "__company" ? !r.projectId : r.projectId === scope);
  const deadlines = financialDeadlines(db, today, 30).filter((d) => inScope(d.rec));
  const openInv = recsOf(db, "invoices").filter((i) => inScope(i) && isIssued(i) && !isVoid(i) && invoiceBalance({ data: db.data }, i) > 0);
  return (
    <div className="page">
      <PageHead
        title="مالی و قراردادها"
        desc="هر ارز جداگانه؛ وعده‌شده، صورتحساب‌شده و دریافت‌شده از هم جدا. اصلاح رکورد قطعی فقط با ابطال و ثبت اصلاحی؛ تاریخچه می‌ماند."
        actions={
          <select value={scope} onChange={(e) => setScope(e.target.value)} aria-label="دامنه">
            <option value="">کل شرکت (همه پروژه‌ها)</option>
            <option value="__company">فقط سطح شرکت</option>
            {recsOf(db, "projects").map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        }
      />
      {scope === "__company" && <p className="muted small">نمای کلی بالا برای کل شرکت است؛ فهرست‌های پایین فقط رکوردهای سطح شرکت را نشان می‌دهند.</p>}
      <div className="grid grid-2">
        <section className="card">
          <div className="card-head">
            <h3>نمای کلی</h3>
          </div>
          {!curs.length ? (
            <p className="muted small">هنوز رکورد مالی ثبت نشده.</p>
          ) : (
            <table className="table fin-table">
              <thead>
                <tr>
                  <th>شاخص</th>
                  {curs.map((c) => (
                    <th key={c}>{c === "IRR" ? (u === "toman" ? "تومان" : "ریال") : c === "USD" ? "دلار" : "یورو"}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((r) => (
                  <tr key={r.label} className={r.strong ? "strong" : ""}>
                    <th title={r.rule}>{r.label}</th>
                    {curs.map((c) => (
                      <td key={c}>{cell(r.m, c)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <div className="stack">
          <Section title="موعدهای مالی (۳۰ روز)" count={deadlines.length} empty="موعد مالی نزدیکی نیست.">
            {deadlines.map((d) => (
              <RecRow key={d.collection + d.rec.id + d.label} collection={d.collection} r={d.rec} label={d.label} date={d.date} extra={<Badge value={d.kind} tone="muted" />} />
            ))}
          </Section>
          <Section title="صورتحساب‌های باز" count={openInv.length} empty="صورتحساب بازی نیست.">
            {openInv.map((i) => (
              <RecRow key={i.id} collection="invoices" r={i} label={`صورتحساب ${i.number}`} date={i.due} extra={<span className="num small">مانده {fmtMoney(invoiceBalance({ data: db.data }, i), i.currency || "IRR", u)}</span>} />
            ))}
          </Section>
        </div>
      </div>
      <h3 className="mt">دفترها</h3>
      {REGISTERS.map((c) => (
        <details key={c} className="card" open={c === "invoices"}>
          <summary>
            <strong>{ENTITIES[c].label}</strong> <span className="muted small">({recsOf(db, c).filter(inScope).length})</span>
          </summary>
          <EntityList collection={c} compact filter={scope ? inScope : undefined} />
        </details>
      ))}
    </div>
  );
}
