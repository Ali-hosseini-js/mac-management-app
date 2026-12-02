"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Pencil, ArrowLeftCircle, Info } from "lucide-react";
import { useStore } from "@/components/store";
import { Badge, Button, Card, Empty, Modal, Tabs } from "@/components/ui";
import { EntityList } from "@/components/EntityList";
import { TabbedLists } from "@/components/TabbedLists";
import { TaskViews } from "@/components/TaskViews";
import { DocumentsPanel } from "@/components/DocumentsPanel";
import { FinanceSummaryCards } from "@/components/FinanceSummary";
import { History } from "@/components/extras";
import { RecLink } from "@/components/display";
import { PersonInput } from "@/components/inputs";
import { NextActionText } from "@/components/ProjectFacts";
import { HealthPanel, ProjectBrief } from "@/components/ProjectBrief";
import { DISCOVERY_STEPS, STAGES, STEP_STATUS, stageLabel } from "@/lib/schema";
import { lastActivity, overallHealth, progress, stageIndex } from "@/lib/calc";
import { faDigits, fmtDateTime } from "@/lib/format";
import type { Rec } from "@/lib/types";

// مرحله ۵: سیزده زبانه به شش؛ همه ۲۵ نوع رکورد از همین صفحه در دسترس می‌مانند
type TabKey = "summary" | "work" | "design" | "meetings" | "money" | "docs";

const TABS: { key: TabKey; label: string }[] = [
  { key: "summary", label: "خلاصه" },
  { key: "work", label: "کار و خروجی" },
  { key: "design", label: "شناخت و طراحی" },
  { key: "meetings", label: "جلسات و تصمیم‌ها" },
  { key: "money", label: "قرارداد و مالی" },
  { key: "docs", label: "اسناد، پشتیبانی و تاریخچه" },
];
/** زبانه‌های قدیمی ذخیره‌شده در مرورگر */
const OLD_TABS: Record<string, TabKey> = {
  discovery: "design",
  requirements: "design",
  fit: "design",
  demo: "design",
  tests: "design",
  roadmap: "work",
  contract: "money",
  finance: "money",
  support: "docs",
  history: "docs",
};

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const pid = decodeURIComponent(id);
  const { get, db, openForm, openRecord, demo } = useStore();
  const [tab, setTab] = useState<TabKey>("summary");
  const [stageDlg, setStageDlg] = useState(false);
  useEffect(() => {
    try {
      const t = sessionStorage.getItem(`ptab.${pid}`);
      if (t) setTab(OLD_TABS[t] || (TABS.some((x) => x.key === t) ? (t as TabKey) : "summary"));
    } catch {
      /* */
    }
  }, [pid]);
  const p = get("projects", pid);
  if (!db) return null;
  if (!p) return <Empty title="پروژه پیدا نشد" text="ممکن است شناسه اشتباه باشد." action={<Link href="/projects">بازگشت به پروژه‌ها</Link>} />;
  if (p.demo !== demo)
    return <Empty title="این پروژه در حالت داده دیگری است" text={p.demo ? "این پروژه نمایشی است؛ برای دیدن آن به حالت نمونه نمایشی بروید." : "این پروژه واقعی است؛ از حالت نمایشی خارج شوید."} />;

  const h = overallHealth(p);
  const si = stageIndex(p.stage);
  const last = lastActivity(db, p.id);

  return (
    <>
      <div className="proj-head">
        <div className="row gap wrap">
          <span className="mono">{p.id}</span>
          {p.demo && <Badge value="نمونه نمایشی" tone="warn" />}
          {p.archived && <Badge value="بایگانی‌شده" tone="muted" />}
          <Badge value={p.status} />
          <span className="spacer" />
          <Button size="sm" onClick={() => openRecord("projects", p.id)}>
            <Info size={14} /> جزئیات و بایگانی
          </Button>
          <Button size="sm" onClick={() => openForm({ collection: "projects", id: p.id })}>
            <Pencil size={14} /> ویرایش
          </Button>
          <Button size="sm" variant="primary" onClick={() => setStageDlg(true)} disabled={p.archived}>
            <ArrowLeftCircle size={14} /> {p.stage ? "عبور از مرحله" : "تعیین مرحله فعلی"}
          </Button>
        </div>
        <h1 style={{ marginTop: 6 }}>{p.title}</h1>
        <div className="proj-meta">
          <div className="kv">
            <span>مجموعه</span>
            <RecLink collection="clients" id={p.clientId} />
          </div>
          <div className="kv">
            <span>مدیر پروژه</span>
            {p.manager || <span className="unset">مدیر تعیین نشده</span>}
          </div>
          <div className="kv">
            <span>مرحله</span>
            <span>{stageLabel(p.stage)}</span>
          </div>
          <div className="kv">
            <span>سلامت</span>
            <span>
              <Badge value={h.level} /> <span className="small muted">{h.reason}</span>
            </span>
          </div>
          <div className="kv">
            <span>اقدام بعدی</span>
            <NextActionText p={p} />
          </div>
          <div className="kv">
            <span>آخرین ثبت معتبر</span>
            <span>{fmtDateTime(last)}</span>
          </div>
        </div>
        <div className="stepper" aria-label="مراحل همکاری">
          {STAGES.map((s, i) => (
            <div key={s.key} className={`step ${p.stage && i < si ? "done" : ""} ${p.stage === s.key ? "current" : ""}`} title={`${s.work} → ${s.output}`}>
              {faDigits(i + 1)}. {s.label}
            </div>
          ))}
        </div>
      </div>

      <Tabs
        tabs={TABS}
        value={tab}
        onChange={(k) => {
          setTab(k);
          try {
            sessionStorage.setItem(`ptab.${pid}`, k);
          } catch {
            /* */
          }
        }}
      />

      {tab === "summary" && <Summary p={p} />}
      {tab === "work" && (
        <div className="stack">
          <Card title="خروجی‌ها (مبنای سنجش پیشرفت)">
            <EntityList collection="deliverables" projectId={p.id} compact />
          </Card>
          <Card title="کارها">
            <TaskViews projectId={p.id} />
          </Card>
          <Card title="ریسک‌ها و موانع">
            <EntityList collection="risks" projectId={p.id} compact />
          </Card>
        </div>
      )}
      {tab === "design" && (
        <div className="stack">
          <DiscoverySteps p={p} />
          <TabbedLists
            id="p-design"
            collections={["problems", "requirements", "fitgaps", "demos", "tests"]}
            projectId={p.id}
            before={{
              problems: (
                <p className="muted small">
                  سه مسئله اصلی چیست؟ کدام تصمیم باید بهتر شود؟ اکنون چگونه گرفته می‌شود؟ چه هزینه یا تأخیری دارد؟ نشانه موفقیت چیست؟ چه عددی محل اختلاف است؟ چه چیزی فعلاً خارج از دامنه بماند؟
                </p>
              ),
            }}
          />
        </div>
      )}
      {tab === "meetings" && <TabbedLists id="p-meet" collections={["meetings", "decisions", "approvals", "changes"]} projectId={p.id} />}
      {tab === "money" && (
        <div className="stack">
          <FinanceSummaryCards filter={(r) => r.projectId === p.id} />
          <TabbedLists id="p-fin" collections={["contracts", "billing", "invoices", "receipts", "budgets", "commitments", "expenses", "payments", "renewals"]} projectId={p.id} />
        </div>
      )}
      {tab === "docs" && <DocsTab p={p} />}

      {stageDlg && <StageDialog p={p} onClose={() => setStageDlg(false)} />}
    </>
  );
}

function Summary({ p }: { p: Rec }) {
  const { db, recs, openForm } = useStore();
  if (!db) return null;
  const pr = progress(db, p);
  const topProblems = recs("problems").filter((x) => x.projectId === p.id && x.priority === "بالا");
  // پاسخ‌های متنی هشت سؤال از این مرحله یادداشت اختیاری‌اند؛ وضعیت از «وضعیت امروز» خوانده می‌شود
  const notes = [
    { key: "why", label: "چرا وارد شده‌ایم" },
    { key: "priorityNote", label: "اولویت" },
    { key: "approvedSoFar", label: "آنچه تأیید شده" },
    { key: "whereNow", label: "اکنون کجاییم" },
  ].filter((n) => p[n.key]);
  return (
    <div className="stack">
      <ProjectBrief p={p} />
      <HealthPanel p={p} />

      <div className="grid grid-2">
        <Card title="سنجش پیشرفت">
          {pr.mode === "percent" ? (
            <>
              <div className="progress" aria-label="پیشرفت">
                <span style={{ width: `${pr.percent}%` }} />
              </div>
              <p className="small">
                {faDigits(pr.percent!)}٪ — از وزن مصوب خروجی‌های پذیرفته‌شده ({faDigits(pr.accepted)} از {faDigits(pr.total)}). روش وزن‌دهی: {p.weightMethod || "ثبت نشده"}
              </p>
            </>
          ) : (
            <p className="small">
              {faDigits(pr.accepted)} خروجی از {faDigits(pr.total)} توسط مشتری پذیرفته شده. درصد پیشرفت نمایش داده نمی‌شود، چون وزن خروجی‌ها مصوب نشده یا کامل نیست.
            </p>
          )}
        </Card>
        <Card
          title="یادداشت‌ها (اختیاری)"
          action={
            <Button size="sm" variant="ghost" onClick={() => openForm({ collection: "projects", id: p.id })} disabled={p.archived}>
              ویرایش
            </Button>
          }
        >
          {notes.length === 0 ? (
            <p className="small muted">یادداشتی ثبت نشده. وضعیت پروژه بدون یادداشت هم از «وضعیت امروز» خوانده می‌شود.</p>
          ) : (
            notes.map((n) => (
              <div key={n.key} className="note-item">
                <h4>{n.label}</h4>
                <p className="small pre">{p[n.key]}</p>
              </div>
            ))
          )}
          {topProblems.length > 0 && (
            <div className="small muted">
              مسئله‌های با اولویت بالا:{" "}
              <span className="ref-list">
                {topProblems.map((x) => (
                  <RecLink key={x.id} collection="problems" id={x.id} short />
                ))}
              </span>
            </div>
          )}
        </Card>
      </div>
      <Card title="سابقه عبور از مراحل">
        {(p.stageHistory || []).length === 0 ? (
          <p className="muted small">هنوز عبوری ثبت نشده.</p>
        ) : (
          <ul className="alert-list">
            {[...(p.stageHistory || [])].reverse().map((s: any, i: number) => (
              <li key={i}>
                <div className="t">
                  {s.from ? `${stageLabel(s.from)} ← ` : "تعیین مرحله: "}
                  <strong>{stageLabel(s.to)}</strong>
                  <div className="small muted">
                    {fmtDateTime(s.at)} · {s.by}
                    {s.missing?.length ? ` · شرط‌های ناقص: ${s.missing.join("، ")}` : ""}
                  </div>
                  {s.exception && (
                    <div className="small">
                      <Badge value="عبور استثنا" tone="warn" /> {s.exception.reason}
                      {s.exception.approver ? ` — مجوز: ${s.exception.approver}` : ""}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function DiscoverySteps({ p }: { p: Rec }) {
  const { run } = useStore();
  const steps: { status?: string; note?: string }[] = p.discoverySteps || [];
  const set = async (i: number, status: string) => {
    const next = DISCOVERY_STEPS.map((_, j) => (j === i ? { ...steps[j], status } : steps[j] || { status: "انجام‌نشده" }));
    await run({ type: "update", collection: "projects", id: p.id, baseVersion: p.version, patch: { discoverySteps: next } }, { quiet: true });
  };
  return (
    <Card title="زیرگام‌های شناخت و طراحی">
      <p className="muted small">شناخت و طراحی مستقل از اجرا قیمت‌گذاری می‌شود و عبور به اجرا خودکار نیست.</p>
      <table className="table plain">
        <thead>
          <tr>
            <th>زیرگام</th>
            <th>خروجی</th>
            <th>وضعیت</th>
          </tr>
        </thead>
        <tbody>
          {DISCOVERY_STEPS.map((s, i) => (
            <tr key={s.title}>
              <td>
                {faDigits(i + 1)}. {s.title}
              </td>
              <td className="muted">{s.output}</td>
              <td>
                <select value={steps[i]?.status || "انجام‌نشده"} onChange={(e) => set(i, e.target.value)} aria-label={`وضعیت ${s.title}`} disabled={p.archived}>
                  {STEP_STATUS.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

/** شواهد خودکار از داده‌ها، فقط برای کمک به قضاوت؛ تیک‌ها با کاربر است */
function evidence(db: any, p: Rec): string[] {
  const of = (c: string) => db.data[c].filter((r: Rec) => r.projectId === p.id && !r.archived);
  const out: string[] = [];
  switch (p.stage) {
    case "opportunity":
      out.push(p.manager ? `مدیر پروژه: ${p.manager}` : "مدیر پروژه ثبت نشده");
      out.push(p.why ? "هدف (چرا وارد شده‌ایم) ثبت شده" : "هدف ثبت نشده");
      break;
    case "discovery": {
      const pb = of("problems");
      out.push(`${faDigits(pb.filter((x: Rec) => ["تصمیم مصوب", "پذیرفته‌شده"].includes(x.state)).length)} از ${faDigits(pb.length)} مسئله تأییدشده`);
      out.push(`${faDigits((p.discoverySteps || []).filter((s: any) => s?.status === "انجام‌شده").length)} از ۷ زیرگام شناخت انجام‌شده`);
      break;
    }
    case "execution": {
      const ts = of("tests");
      const dl = of("deliverables");
      out.push(`${faDigits(ts.filter((t: Rec) => (t.result || "").startsWith("موفق")).length)} از ${faDigits(ts.length)} آزمون موفق`);
      out.push(`${faDigits(dl.filter((d: Rec) => d.acceptance === "پذیرفته‌شده توسط مشتری").length)} از ${faDigits(dl.length)} خروجی پذیرفته‌شده`);
      break;
    }
    case "deployment":
      out.push(`${faDigits(of("meetings").length)} صورت‌جلسه ثبت شده`);
      break;
    case "support":
      out.push(`${faDigits(of("changes").filter((c: Rec) => c.status === "مصوب").length)} تغییر مصوب`);
      break;
  }
  return out;
}

function StageDialog({ p, onClose }: { p: Rec; onClose: () => void }) {
  const { run, db } = useStore();
  const cur = STAGES.findIndex((s) => s.key === p.stage);
  const next = STAGES[cur + 1];
  const [to, setTo] = useState<string>(cur < 0 ? "opportunity" : next?.key || "closure");
  const gate: readonly string[] = cur >= 0 ? STAGES[cur].gate : [];
  const [checks, setChecks] = useState<string[]>(() => (cur >= 0 ? p.gateChecks?.[p.stage] || [] : []));
  const [reason, setReason] = useState("");
  const [approver, setApprover] = useState("");
  const missing = gate.filter((g) => !checks.includes(g));
  const needException = cur < 0 || (missing.length > 0 && to !== "closure");
  const ok = !needException || (reason.trim() && (cur < 0 || approver.trim()));
  return (
    <Modal
      title={cur < 0 ? "تعیین مرحله فعلی" : `عبور از «${STAGES[cur].label}»`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button
            variant="primary"
            disabled={!ok}
            onClick={async () => {
              const res = await run(
                { type: "advanceStage", id: p.id, baseVersion: p.version, to, checks, exception: needException ? { reason, approver } : undefined },
                { okText: `مرحله: ${stageLabel(to)}` },
              );
              if (res.ok) onClose();
            }}
          >
            {cur < 0 ? "ثبت مرحله" : needException && missing.length ? "عبور استثنا" : "عبور"}
          </Button>
        </>
      }
    >
      {cur < 0 ? (
        <>
          <p className="muted-block">مرحله این پروژه هنوز تأیید نشده است. فقط اگر مبنای روشن دارید، مرحله فعلی را ثبت کنید.</p>
          <div className="field">
            <label htmlFor="sd-to">مرحله فعلی</label>
            <select id="sd-to" value={to} onChange={(e) => setTo(e.target.value)}>
              {STAGES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </>
      ) : (
        <>
          <div className="field">
            <label htmlFor="sd-to">مرحله مقصد</label>
            <select id="sd-to" value={to} onChange={(e) => setTo(e.target.value)}>
              {next && <option value={next.key}>{next.label}</option>}
              {p.stage !== "closure" && next?.key !== "closure" && <option value="closure">اختتام / توقف</option>}
            </select>
          </div>
          <div>
            <strong className="small">شرط عبور (خروجی لازم: {STAGES[cur].output})</strong>
            <ul className="gate-list">
              {gate.map((g) => (
                <li key={g}>
                  <label className="check">
                    <input type="checkbox" checked={checks.includes(g)} onChange={(e) => setChecks((c) => (e.target.checked ? [...c, g] : c.filter((x) => x !== g)))} />
                    {g}
                  </label>
                </li>
              ))}
            </ul>
            {db && (
              <div className="muted small">
                شواهد ثبت‌شده: {evidence(db, p).join(" · ") || "—"}
              </div>
            )}
          </div>
          {to === "closure" && <p className="muted-block">اختتام/توقف از هر مرحله ممکن است؛ تعهدات باز، مالی و دسترسی‌ها را تعیین تکلیف کنید.</p>}
        </>
      )}
      {needException && (
        <div className={cur < 0 ? "" : "alert alert-warn"}>
          {cur >= 0 && <p>شرط عبور کامل نیست. عبور استثنا فقط با دلیل و نام مجوزدهنده ثبت می‌شود.</p>}
          <div className="field full">
            <label htmlFor="sd-r">
              {cur < 0 ? "مبنای تعیین مرحله (منبع تأیید)" : "دلیل استثنا"} <span className="req">*</span>
            </label>
            <textarea id="sd-r" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="field full">
            <label htmlFor="sd-a">
              مجوزدهنده {cur >= 0 && <span className="req">*</span>}
            </label>
            <PersonInput id="sd-a" value={approver} onChange={setApprover} />
          </div>
        </div>
      )}
    </Modal>
  );
}

function DocsTab({ p }: { p: Rec }) {
  const { recs } = useStore();
  const [sub, setSub] = useState<"docs" | "support" | "history">("docs");
  return (
    <>
      <Tabs
        tabs={[
          { key: "docs" as const, label: "اسناد", count: recs("documents").filter((d) => d.projectId === p.id).length },
          { key: "support" as const, label: "تیکت‌های پشتیبانی", count: recs("tickets").filter((t) => t.projectId === p.id).length },
          { key: "history" as const, label: "تاریخچه" },
        ]}
        value={sub}
        onChange={setSub}
      />
      {sub === "docs" && <DocumentsPanel projectId={p.id} />}
      {sub === "support" && <EntityList collection="tickets" projectId={p.id} />}
      {sub === "history" && <ProjectHistory p={p} />}
    </>
  );
}

function ProjectHistory({ p }: { p: Rec }) {
  const { db } = useStore();
  if (!db) return null;
  const ev = db.audit.filter((e) => e.projectId === p.id).slice(-300);
  return <History events={ev} />;
}
