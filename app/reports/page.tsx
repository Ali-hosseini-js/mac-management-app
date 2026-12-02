"use client";
import React, { useState } from "react";
import { Printer, Download } from "lucide-react";
import { useStore } from "@/components/store";
import { Badge, Button, Card, PageHead, Tabs } from "@/components/ui";
import { RecLink, DueText } from "@/components/display";
import { downloadText, toCsv } from "@/components/EntityList";
import { HEALTH_DIMS, TASK_OPEN, stageLabel } from "@/lib/schema";
import { dependents, financeSummary, isOverdue, lastActivity, nextAction, overallHealth, progress } from "@/lib/calc";
import { NextActionText } from "@/components/ProjectFacts";
import { diffDays, todayIso } from "@/lib/jalali";
import { faDigits, fmtDate, fmtDateTime, fmtMoneyMulti } from "@/lib/format";

type R = "portfolio" | "execution" | "collab" | "finance" | "experience";

export default function ReportsPage() {
  const { db, recs, settings, demo } = useStore();
  const [tab, setTab] = useState<R>("portfolio");
  if (!db) return null;
  const today = todayIso();
  const u = settings?.irrUnit || "toman";
  const projects = recs("projects");
  const tasks = recs("tasks");
  const stamp = (
    <span className="report-stamp">
      {demo ? "گزارش داده نمایشی · " : ""}تاریخ برش: {fmtDate(today, { long: true })} · آخرین به‌روزرسانی داده: {fmtDateTime(db.updatedAt)}
    </span>
  );
  const csv = (name: string, rows: string[][]) => downloadText(`${name}-${today}.csv`, toCsv(rows));

  return (
    <>
      <PageHead
        title="گزارش‌ها"
        desc="همه گزارش‌ها از داده ثبت‌شده ساخته می‌شوند و اطلاعات نامعلوم را نمی‌سازند. درصد پیشرفت فقط از وزن مصوب خروجی‌های پذیرفته‌شده محاسبه می‌شود."
        actions={
          <Button size="sm" onClick={() => window.print()}>
            <Printer size={14} /> چاپ
          </Button>
        }
      />
      <Tabs
        tabs={[
          { key: "portfolio", label: "سبد پروژه‌ها" },
          { key: "execution", label: "اجرا" },
          { key: "collab", label: "همکاری" },
          { key: "finance", label: "مالی" },
          { key: "experience", label: "تجربه" },
        ]}
        value={tab}
        onChange={setTab}
      />
      <div style={{ marginBottom: 10 }}>{stamp}</div>

      {tab === "portfolio" && (
        <Card
          title="سبد: مرحله، سلامت، آخرین ثبت و گام بعدی"
          action={
            <Button size="sm" variant="ghost" onClick={() => csv("portfolio", [["شناسه", "عنوان", "مرحله", "وضعیت", ...HEALTH_DIMS.map((d) => `سلامت ${d.label}`), "دلیل", "پیشرفت", "آخرین ثبت", "گام بعدی"], ...projects.map((p) => { const pr = progress(db, p); return [p.id, p.title, stageLabel(p.stage), p.status || "", ...HEALTH_DIMS.map((d) => p[d.key] || "نامعلوم"), overallHealth(p).reason, pr.mode === "percent" ? `${pr.percent}%` : `${pr.accepted}/${pr.total} خروجی پذیرفته`, fmtDate(lastActivity(db, p.id)?.slice(0, 10)), nextAction(db, p).text || ""]; })])}>
              <Download size={14} /> CSV
            </Button>
          }
        >
          <div className="table-wrap">
            <table className="table plain">
              <thead>
                <tr>
                  <th>پروژه</th>
                  <th>مرحله</th>
                  <th>وضعیت</th>
                  {HEALTH_DIMS.map((d) => (
                    <th key={d.key}>{d.label}</th>
                  ))}
                  <th>پیشرفت</th>
                  <th>آخرین ثبت</th>
                  <th>گام بعدی</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((p) => {
                  const pr = progress(db, p);
                  return (
                    <tr key={p.id}>
                      <td>
                        <RecLink collection="projects" id={p.id} />
                      </td>
                      <td>{stageLabel(p.stage)}</td>
                      <td>
                        <Badge value={p.status} />
                      </td>
                      {HEALTH_DIMS.map((d) => (
                        <td key={d.key}>
                          <Badge value={p[d.key] || "نامعلوم"} />
                        </td>
                      ))}
                      <td className="small">{pr.mode === "percent" ? `${faDigits(pr.percent!)}٪` : `${faDigits(pr.accepted)} از ${faDigits(pr.total)} خروجی`}</td>
                      <td className="small">{fmtDateTime(lastActivity(db, p.id))}</td>
                      <td className="small">
                        <NextActionText p={p} withLink={false} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "execution" && (
        <div className="stack">
          <div className="grid grid-2">
            <Card title="خروجی‌های پذیرفته‌شده">
              <ul className="alert-list">
                {recs("deliverables")
                  .filter((d) => d.acceptance === "پذیرفته‌شده توسط مشتری")
                  .map((d) => (
                    <li key={d.id}>
                      <div className="t">
                        <RecLink collection="deliverables" id={d.id} />
                        <div className="small muted">
                          پذیرنده: {d.acceptedBy} · {fmtDate(d.acceptedAt)} · <RecLink collection="projects" id={d.projectId} short />
                        </div>
                      </div>
                    </li>
                  ))}
              </ul>
            </Card>
            <Card title="ظرفیت تیم (کارهای باز به تفکیک مسئول)">
              <table className="table plain">
                <thead>
                  <tr>
                    <th>مسئول</th>
                    <th>کار باز</th>
                    <th>عقب‌افتاده</th>
                    <th>ساعت برآوردی باقی</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(
                    tasks
                      .filter((t) => TASK_OPEN.includes(t.status))
                      .reduce<Record<string, { n: number; late: number; h: number }>>((acc, t) => {
                        const k = t.owner || "مسئول تعیین نشده";
                        acc[k] ||= { n: 0, late: 0, h: 0 };
                        acc[k].n++;
                        if (isOverdue(t.due, t.status)) acc[k].late++;
                        acc[k].h += t.estimateHours || 0;
                        return acc;
                      }, {}),
                  ).map(([k, v]) => (
                    <tr key={k}>
                      <td>{k}</td>
                      <td>{faDigits(v.n)}</td>
                      <td className={v.late ? "late" : ""}>{faDigits(v.late)}</td>
                      <td>{v.h ? faDigits(v.h) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
          <Card title="تأخیر، وابستگی و کار مسدود">
            <table className="table plain">
              <thead>
                <tr>
                  <th>کار</th>
                  <th>وضعیت</th>
                  <th>موعد جاری</th>
                  <th>موعد مبنا</th>
                  <th>علت تأخیر</th>
                  <th>کارهای وابسته در خطر</th>
                </tr>
              </thead>
              <tbody>
                {tasks
                  .filter((t) => isOverdue(t.due, t.status) || t.status === "مسدود" || (t.dueBaseline && t.due && t.due > t.dueBaseline))
                  .map((t) => (
                    <tr key={t.id}>
                      <td>
                        <RecLink collection="tasks" id={t.id} />
                      </td>
                      <td>
                        <Badge value={t.status} />
                      </td>
                      <td>
                        <DueText due={t.due} status={t.status} />
                      </td>
                      <td>
                        {fmtDate(t.dueBaseline) || "—"}
                        {t.dueBaseline && t.due && t.due > t.dueBaseline && <small className="late"> (+{faDigits(diffDays(t.due, t.dueBaseline))} روز)</small>}
                      </td>
                      <td className="small">{t.delayReason || <span className="unset">ثبت نشده</span>}</td>
                      <td>
                        {dependents(db, t.id).map((d) => (
                          <RecLink key={d.id} collection="tasks" id={d.id} short />
                        ))}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === "collab" && (
        <div className="grid grid-2">
          <Card title="زمان انتظار مشتری">
            <ul className="alert-list">
              {tasks
                .filter((t) => t.side === "مشتری" && TASK_OPEN.includes(t.status))
                .map((t) => (
                  <li key={t.id}>
                    <div className="t">
                      <RecLink collection="tasks" id={t.id} />
                      <div className="small muted">
                        {faDigits(diffDays(today, t.createdAt.slice(0, 10)))} روز از ثبت · <DueText due={t.due} status={t.status} />
                      </div>
                    </div>
                  </li>
                ))}
            </ul>
          </Card>
          <Card title="تصمیم‌ها و تأییدهای معوق">
            <ul className="alert-list">
              {[...recs("approvals").filter((a) => a.status === "درخواست‌شده"), ...recs("decisions").filter((d) => d.status === "پیشنهاد")].map((r) => (
                <li key={r.id}>
                  <div className="t">
                    <RecLink collection={r.id.startsWith("AP") ? "approvals" : "decisions"} id={r.id} />
                    <div className="small muted">{faDigits(diffDays(today, r.createdAt.slice(0, 10)))} روز در انتظار</div>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="ابهام‌های باز (از کارت‌های مسئله)">
            <ul className="alert-list">
              {recs("problems")
                .filter((p) => p.ambiguities)
                .map((p) => (
                  <li key={p.id}>
                    <div className="t">
                      <RecLink collection="problems" id={p.id} short /> <span className="small pre">{p.ambiguities}</span>
                    </div>
                  </li>
                ))}
            </ul>
          </Card>
          <Card title="درخواست‌های تغییر">
            <ul className="alert-list">
              {recs("changes").map((c) => (
                <li key={c.id}>
                  <div className="t">
                    <RecLink collection="changes" id={c.id} />
                  </div>
                  <Badge value={c.status} />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {tab === "finance" && (
        <div className="stack">
          <Card title="مالی به تفکیک پروژه" action={<span className="muted small">ارزهای مختلف جدا نمایش داده می‌شوند و جمع نمی‌شوند.</span>}>
            <div className="table-wrap">
              <table className="table plain">
                <thead>
                  <tr>
                    <th>پروژه</th>
                    <th>توافق</th>
                    <th>بودجه</th>
                    <th>هزینه واقعی</th>
                    <th>تعهد باز</th>
                    <th>دریافت</th>
                    <th>مانده مطالبات</th>
                    <th>معوق</th>
                    <th>خالص وجه نقد</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((p) => {
                    const s = financeSummary(db, (r) => r.projectId === p.id && r.demo === demo);
                    return (
                      <tr key={p.id}>
                        <td>
                          <RecLink collection="projects" id={p.id} short />
                        </td>
                        {[s.agreed, s.budget, s.expenses, s.openCommitments, s.received, s.receivable, s.overdue, s.netCash].map((m, i) => (
                          <td key={i} className="num small">
                            {fmtMoneyMulti(m, u)}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
          <Card title="خروجی تحویل‌شده ولی مطالبه‌نشده (طبق برنامه مطالبه)">
            <ul className="alert-list">
              {recs("billing")
                .filter((b) => b.status === "آماده بررسی مطالبه")
                .map((b) => (
                  <li key={b.id}>
                    <div className="t">
                      <RecLink collection="billing" id={b.id} />
                      <div className="small muted">
                        خروجی شرط: <RecLink collection="deliverables" id={b.deliverableId} short /> · فقط پیشنهاد بررسی؛ صورتحساب بدون تأیید صادر نمی‌شود.
                      </div>
                    </div>
                  </li>
                ))}
            </ul>
          </Card>
          <Card title="هزینه پیمانکار و پیش‌فروش">
            <p className="small">
              پیمانکار:{" "}
              {fmtMoneyMulti(
                recs("expenses")
                  .filter((e) => e.isContractor && e.status !== "ابطال‌شده")
                  .reduce<Record<string, number>>((a, e) => ((a[e.currency || "IRR"] = (a[e.currency || "IRR"] || 0) + e.amount), a), {}),
                u,
              )}{" "}
              · پیش‌فروش:{" "}
              {fmtMoneyMulti(
                recs("expenses")
                  .filter((e) => e.isPresale && e.status !== "ابطال‌شده")
                  .reduce<Record<string, number>>((a, e) => ((a[e.currency || "IRR"] = (a[e.currency || "IRR"] || 0) + e.amount), a), {}),
                u,
              )}
            </p>
            <p className="muted small">«حاشیه برآوردی» و «درآمد شناسایی‌شده» تا تصویب سیاست مسئول مالی محاسبه نمی‌شوند (در این نسخه فعال نیست).</p>
          </Card>
        </div>
      )}

      {tab === "experience" && (
        <div className="grid grid-2">
          <Card title="برآورد در برابر واقعیت (ساعت)">
            <table className="table plain">
              <thead>
                <tr>
                  <th>پروژه</th>
                  <th>برآورد کارهای انجام‌شده</th>
                  <th>واقعی</th>
                  <th>انحراف</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((p) => {
                  const done = tasks.filter((t) => t.projectId === p.id && t.status === "انجام‌شده" && t.estimateHours && t.actualHours);
                  const est = done.reduce((s, t) => s + t.estimateHours, 0);
                  const act = done.reduce((s, t) => s + t.actualHours, 0);
                  return (
                    <tr key={p.id}>
                      <td>
                        <RecLink collection="projects" id={p.id} short />
                      </td>
                      <td>{done.length ? faDigits(est) : "—"}</td>
                      <td>{done.length ? faDigits(act) : "—"}</td>
                      <td>{done.length && est ? `${faDigits(Math.round(((act - est) / est) * 100))}٪` : "داده کافی نیست"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
          <Card title="دلایل تأخیر و توقف ثبت‌شده">
            <ul className="alert-list">
              {tasks
                .filter((t) => t.delayReason)
                .map((t) => (
                  <li key={t.id}>
                    <div className="t">
                      <span className="small">{t.delayReason}</span>
                      <div>
                        <RecLink collection="tasks" id={t.id} short />
                      </div>
                    </div>
                  </li>
                ))}
              {recs("risks")
                .filter((r) => r.kind === "مانع")
                .map((r) => (
                  <li key={r.id}>
                    <div className="t">
                      <span className="small">مانع: {r.description}</span>
                      <div>
                        <RecLink collection="risks" id={r.id} short />
                      </div>
                    </div>
                  </li>
                ))}
            </ul>
          </Card>
          <Card title="درس‌آموخته‌ها">
            <ul className="alert-list">
              {recs("documents")
                .filter((d) => d.category === "دانش اجرایی / درس‌آموخته")
                .map((d) => (
                  <li key={d.id}>
                    <div className="t">
                      <RecLink collection="documents" id={d.id} />
                      <div className="small muted pre">{d.description}</div>
                    </div>
                  </li>
                ))}
            </ul>
          </Card>
          <Card title="دوباره‌کاری">
            <p className="small">
              آزمون‌های ناموفق یا موفق پس از اصلاح: {faDigits(recs("tests").filter((t) => ["ناموفق", "موفق پس از اصلاح"].includes(t.result)).length)} · تصمیم‌های اصلاح‌شده:{" "}
              {faDigits(recs("decisions").filter((d) => d.status === "جایگزین‌شده").length)}
            </p>
          </Card>
        </div>
      )}
    </>
  );
}
