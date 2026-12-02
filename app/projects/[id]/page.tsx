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
import { NextActionText, NextOutputText, WaitingOnText } from "@/components/ProjectFacts";
import { DISCOVERY_STEPS, HEALTH_DIMS, STAGES, STEP_STATUS, stageLabel } from "@/lib/schema";
import { financeSummary, lastActivity, lastValidDecision, overallHealth, progress, stageIndex } from "@/lib/calc";
import { faDigits, fmtDateTime, fmtMoneyMulti } from "@/lib/format";
import type { Rec } from "@/lib/types";

type TabKey =
  | "summary"
  | "discovery"
  | "requirements"
  | "fit"
  | "demo"
  | "roadmap"
  | "meetings"
  | "tests"
  | "contract"
  | "finance"
  | "docs"
  | "support"
  | "history";

const TABS: { key: TabKey; label: string }[] = [
  { key: "summary", label: "خلاصه" },
  { key: "discovery", label: "شناخت و مسائل" },
  { key: "requirements", label: "نیازمندی‌ها" },
  { key: "fit", label: "تطبیق با هسته" },
  { key: "demo", label: "دمو" },
  { key: "roadmap", label: "رودمپ و کارها" },
  { key: "meetings", label: "جلسات و تصمیم‌ها" },
  { key: "tests", label: "داده و آزمون" },
  { key: "contract", label: "قرارداد و تغییرات" },
  { key: "finance", label: "مالی" },
  { key: "docs", label: "اسناد" },
  { key: "support", label: "پشتیبانی" },
  { key: "history", label: "تاریخچه" },
];

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const pid = decodeURIComponent(id);
  const { get, db, openForm, openRecord, demo } = useStore();
  const [tab, setTab] = useState<TabKey>("summary");
  const [stageDlg, setStageDlg] = useState(false);
  useEffect(() => {
    try {
      const t = sessionStorage.getItem(`ptab.${pid}`) as TabKey | null;
      if (t) setTab(t);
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
      {tab === "discovery" && (
        <div className="stack">
          <DiscoverySteps p={p} />
          <Card title="کارت‌های مسئله">
            <p className="muted small">سه مسئله اصلی چیست؟ کدام تصمیم باید بهتر شود؟ اکنون چگونه گرفته می‌شود؟ چه هزینه یا تأخیری دارد؟ نشانه موفقیت چیست؟ چه عددی محل اختلاف است؟ چه چیزی فعلاً خارج از دامنه بماند؟</p>
            <EntityList collection="problems" projectId={p.id} compact />
          </Card>
        </div>
      )}
      {tab === "requirements" && <EntityList collection="requirements" projectId={p.id} />}
      {tab === "fit" && <EntityList collection="fitgaps" projectId={p.id} />}
      {tab === "demo" && <EntityList collection="demos" projectId={p.id} />}
      {tab === "roadmap" && (
        <div className="stack">
          <Card title="خروجی‌ها (مبنای سنجش پیشرفت)">
            <EntityList collection="deliverables" projectId={p.id} compact />
          </Card>
          <Card title="کارها">
            <TaskViews projectId={p.id} />
          </Card>
        </div>
      )}
      {tab === "meetings" && <TabbedLists id="p-meet" collections={["meetings", "decisions", "approvals"]} projectId={p.id} />}
      {tab === "tests" && <EntityList collection="tests" projectId={p.id} />}
      {tab === "contract" && <TabbedLists id="p-contract" collections={["contracts", "changes", "risks"]} projectId={p.id} />}
      {tab === "finance" && (
        <div className="stack">
          <FinanceSummaryCards filter={(r) => r.projectId === p.id} />
          <TabbedLists id="p-fin" collections={["billing", "invoices", "receipts", "budgets", "commitments", "expenses", "payments"]} projectId={p.id} />
        </div>
      )}
      {tab === "docs" && <DocumentsPanel projectId={p.id} />}
      {tab === "support" && <TabbedLists id="p-sup" collections={["tickets", "renewals"]} projectId={p.id} />}
      {tab === "history" && <ProjectHistory p={p} />}

      {stageDlg && <StageDialog p={p} onClose={() => setStageDlg(false)} />}
    </>
  );
}

function Summary({ p }: { p: Rec }) {
  const { db, recs, settings } = useStore();
  if (!db) return null;
  const pr = progress(db, p);
  const dec = lastValidDecision(db, p.id);
  const fin = financeSummary(db, (r) => r.projectId === p.id && !r.archived);
  const u = settings?.irrUnit || "toman";
  const topProblems = recs("problems").filter((x) => x.projectId === p.id && x.priority === "بالا");
  const accepted = recs("deliverables").filter((d) => d.projectId === p.id && d.acceptance === "پذیرفته‌شده توسط مشتری");
  const Q = ({ q, children }: { q: string; children: React.ReactNode }) => (
    <div className="q">
      <h4>{q}</h4>
      <div>{children}</div>
    </div>
  );
  const unset = <span className="unset">پاسخ ثبت نشده</span>;
  return (
    <div className="stack">
      <div className="qa">
        <Q q="۱. چرا وارد شده‌ایم؟">{p.why ? <span className="pre">{p.why}</span> : unset}</Q>
        <Q q="۲. اولویت چیست؟">
          {p.priorityNote ? <span className="pre">{p.priorityNote}</span> : unset}
          {topProblems.length > 0 && (
            <div className="small muted">
              مسئله‌های با اولویت بالا:{" "}
              {topProblems.map((x) => (
                <RecLink key={x.id} collection="problems" id={x.id} short />
              ))}
            </div>
          )}
        </Q>
        <Q q="۳. چه چیزی تأیید شده؟">
          {p.approvedSoFar ? <span className="pre">{p.approvedSoFar}</span> : unset}
          <div className="small muted">خروجی پذیرفته‌شده توسط مشتری: {faDigits(accepted.length)}</div>
        </Q>
        <Q q="۴. اکنون کجاییم؟">
          <div>مرحله: {stageLabel(p.stage)}</div>
          {p.whereNow && <span className="pre">{p.whereNow}</span>}
        </Q>
        <Q q="۵. خروجی بعد چیست؟">
          <NextOutputText p={p} />
        </Q>
        <Q q="۶. منتظر چه کسی هستیم؟">
          <WaitingOnText p={p} />
        </Q>
        <Q q="۷. وضعیت پول و تعهد چیست؟">
          <div className="small">
            توافق: {fmtMoneyMulti(fin.agreed, u)} · دریافت: {fmtMoneyMulti(fin.received, u)}
            <br />
            مانده مطالبات: {fmtMoneyMulti(fin.receivable, u)} · معوق: {fmtMoneyMulti(fin.overdue, u)}
            <br />
            هزینه: {fmtMoneyMulti(fin.expenses, u)} · تعهد باز: {fmtMoneyMulti(fin.openCommitments, u)}
          </div>
        </Q>
        <Q q="۸. آخرین تصمیم معتبر کدام است؟">
          {dec ? (
            <>
              <RecLink collection="decisions" id={dec.id} />
              <div className="small pre">{dec.decision}</div>
            </>
          ) : (
            <span className="unset">تصمیم مصوبی ثبت نشده</span>
          )}
        </Q>
      </div>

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
        <Card title="سلامت به تفکیک">
          <div className="row gap wrap">
            {HEALTH_DIMS.map((d) => (
              <span key={d.key} className="small">
                {d.label}: <Badge value={p[d.key] || "نامعلوم"} />
              </span>
            ))}
          </div>
          {p.healthReason ? <p className="small pre">{p.healthReason}</p> : <p className="small muted">دلیل وضعیت سلامت ثبت نشده.</p>}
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

function ProjectHistory({ p }: { p: Rec }) {
  const { db } = useStore();
  if (!db) return null;
  const ev = db.audit.filter((e) => e.projectId === p.id).slice(-300);
  return <History events={ev} />;
}
