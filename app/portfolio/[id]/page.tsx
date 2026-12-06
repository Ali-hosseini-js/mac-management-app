"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, Pencil, Flag, FolderOpen, Plus, Lock } from "lucide-react";
import { useStore } from "@/components/store";
import { financeOverview, isOpen, projectStatus, recs as recsOf } from "@/lib/analytics";
import { ENTITIES, lifecycleFor, stageLabel } from "@/lib/schema";
import { fmtDate, fmtDateTime, fmtMoneyMulti, faDigits } from "@/lib/format";
import { todayIso } from "@/lib/jalali";
import type { Rec } from "@/lib/types";
import { Badge, Button, Empty, Modal, PageHead, Tabs, Unset } from "@/components/ui";
import { ActionRow, QuickAction, RecRow, Section, fmtDays } from "@/components/Blocks";
import { ProgressText } from "@/components/ProjectBits";
import { EntityList } from "@/components/EntityList";
import { History } from "@/components/extras";
import { DueText, RecLink } from "@/components/display";
import { openCapture } from "@/components/Capture";

type Tab = "overview" | "work" | "decisions" | "finance" | "sources";

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const { db, get, openForm, settings } = useStore();
  const [tab, setTab] = useState<Tab>("overview");
  const [stageOpen, setStageOpen] = useState(false);
  const today = todayIso();
  const p = get("projects", id);
  const s = useMemo(() => (db && p ? projectStatus(db, p, today) : null), [db, p, today]);
  if (!db || !settings) return null;
  if (!p || !s) return <Empty title="پروژه پیدا نشد" text="ممکن است در حالت داده دیگری (واقعی/نمایشی) باشد." action={<Link href="/portfolio">بازگشت به پروژه‌ها</Link>} />;
  const all = (c: Parameters<typeof recsOf>[1]) => recsOf(db, c).filter((r) => r.projectId === p.id);
  const actions = all("actions");
  const ms = all("milestones");
  const decisions = all("decisions");
  const risks = all("risks");
  const events = all("events").sort((a, b) => (b.eventDate || b.createdAt).localeCompare(a.eventDate || a.createdAt));
  const sources = all("sources");
  const refs = all("references");
  const kids = recsOf(db, "projects").filter((x) => x.parentId === p.id);
  const parent = p.parentId ? get("projects", p.parentId) : undefined;
  const finCount = ["contracts", "billing", "invoices", "receipts", "expenses", "commitments", "payments", "budgets", "renewals"].reduce((n, c) => n + all(c as any).length, 0);
  const financeApplicable = finCount > 0 || p.type === "تجاری";
  const audit = db.audit.filter((e) => e.projectId === p.id);
  const objectives = (p.objectiveIds || []).map((oid: string) => get("objectives", oid)).filter(Boolean) as Rec[];

  return (
    <div className="page">
      <Link href="/portfolio" className="back-link small">
        <ArrowRight size={14} /> طرح‌ها و پروژه‌ها
      </Link>
      <PageHead
        title={p.title}
        desc={
          <span className="row gap wrap">
            <Badge value={p.status} />
            <Badge value={s.stage} tone={p.stage ? "accent" : "muted"} />
            <span>{p.type || <Unset text="نوع نامعلوم" />}</span>
            {p.level && <span>· {p.level}</span>}
            {parent && (
              <span>
                · زیرمجموعه <Link href={`/portfolio/${parent.id}`}>{parent.title}</Link>
              </span>
            )}
            {s.orgName && <span>· {s.orgName}</span>}
            <span>· مسئول: {p.owner || <Unset text="نامعلوم" />}</span>
            {p.confidential && (
              <Badge value="محرمانه" tone="warn" title="در گزارش‌های بیرونی حذف می‌شود" />
            )}
            <span className="muted mono small">{p.id}</span>
          </span>
        }
        actions={
          <>
            <Button onClick={() => openCapture({ projectId: p.id })}>
              <Plus size={14} /> ثبت برای این پروژه
            </Button>
            <Button onClick={() => setStageOpen(true)}>
              <Flag size={14} /> مرحله
            </Button>
            <Button onClick={() => openForm({ collection: "projects", id: p.id })}>
              <Pencil size={14} /> ویرایش
            </Button>
          </>
        }
      />
      <div className="facts">
        <div className="fact">
          <span className="muted small">اقدام بعدی</span>
          {s.next ? (
            <span>
              <RecLink collection="actions" id={s.next.id} /> <span className="muted small">{s.next.owner || "مسئول نامعلوم"}</span> <DueText due={s.next.due} status={s.next.status} />
            </span>
          ) : (
            <Unset text="اقدام بازی ثبت نشده" />
          )}
        </div>
        <div className="fact">
          <span className="muted small">موعد بعدی</span>
          {s.deadline ? (
            <span>
              {s.deadline.what} — <DueText due={s.deadline.date} />
            </span>
          ) : (
            <Unset text="نامعلوم" />
          )}
        </div>
        <div className="fact">
          <span className="muted small">منتظر</span>
          <span>{s.waiting.length ? s.waiting.join("، ") : "—"}</span>
        </div>
        <div className="fact">
          <span className="muted small">پیشرفت</span>
          <ProgressText s={s} />
          <span className="muted small">{s.progress.rule}</span>
        </div>
        <div className="fact">
          <span className="muted small">آخرین تغییر معنادار</span>
          <span title={s.freshness.rule}>
            {s.freshness.last ? `${fmtDate(s.freshness.last)} (${fmtDays(s.freshness.days)})` : <Unset text="ثبت نشده" />}
            {s.freshness.stale && ["فعال", "منتظر دیگران"].includes(p.status) && <Badge value="راکد" tone="warn" />}
          </span>
          {s.freshness.basis && <span className="muted small">{s.freshness.basis}</span>}
        </div>
      </div>
      {s.attention.length > 0 && (
        <div className="alert alert-warn small">
          <strong>نیازمند توجه:</strong> {s.attention.join("؛ ")}
        </div>
      )}
      <Tabs
        tabs={[
          { key: "overview", label: "نمای کلی" },
          { key: "work", label: "اقدام‌ها و نقاط عطف", count: actions.filter(isOpen).length },
          { key: "decisions", label: "تصمیم‌ها و ریسک‌ها", count: decisions.length + risks.filter((r) => r.status !== "بسته").length },
          { key: "finance", label: financeApplicable ? "مالی" : "مالی (موضوعیت ندارد)", count: finCount },
          { key: "sources", label: "منابع و تاریخچه", count: sources.length },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "overview" && (
        <div className="grid grid-2">
          <Section title="خط زمانی رویدادهای مهم" count={events.length + (p.stageHistory || []).length} empty="رویدادی ثبت نشده. گزارش یا جلسه را از «ثبت برای این پروژه» وارد کنید.">
            <ol className="timeline">
              {[
                ...events.map((e) => ({ d: e.eventDate || "", label: e.title, sub: `${e.kind}${e.eventDate ? "" : " · تاریخ نامعلوم"}`, key: e.id, onClick: e.id, material: e.material })),
                ...(p.stageHistory || []).map((h: any, i: number) => ({ d: h.at.slice(0, 10), label: `مرحله: ${stageLabel({ type: p.type, stage: h.from }, settings.lifecycles)} ← ${h.to ? stageLabel({ type: p.type, stage: h.to }, settings.lifecycles) : "نامعلوم"}`, sub: h.exception ? `استثنا: ${h.exception.reason}` : "", key: `st${i}`, onClick: null, material: true })),
              ]
                .sort((a, b) => (b.d || "").localeCompare(a.d || ""))
                .slice(0, 30)
                .map((x) => (
                  <li key={x.key} className={x.material ? "material" : ""}>
                    <span className="tl-date small">{x.d ? fmtDate(x.d) : "؟"}</span>
                    <span>{x.onClick ? <RecLink collection="events" id={x.onClick} /> : x.label}</span>
                    {x.sub && <span className="muted small"> · {x.sub}</span>}
                  </li>
                ))}
            </ol>
          </Section>
          <div className="stack">
            <Section title="اهداف مرتبط" count={objectives.length} empty="به هدفی وصل نیست (در «ویرایش» انتخاب کنید).">
              {objectives.map((o) => (
                <RecRow key={o.id} collection="objectives" r={o} />
              ))}
            </Section>
            <Section title="زیرپروژه‌ها و جریان‌های کاری" count={kids.length} empty="زیرمجموعه‌ای ندارد." action={<Button size="sm" onClick={() => openForm({ collection: "projects", quick: true, initial: { parentId: p.id, type: p.type } })}><Plus size={13} /> زیرپروژه</Button>}>
              {kids.map((k) => (
                <div key={k.id} className="rec-row">
                  <Link className="grow" href={`/portfolio/${k.id}`}>
                    {k.title}
                  </Link>
                  <Badge value={k.status} />
                </div>
              ))}
            </Section>
            {p.summary && (
              <Section title="خلاصه و چرایی">
                <p className="pre">{p.summary}</p>
              </Section>
            )}
          </div>
        </div>
      )}

      {tab === "work" && (
        <div className="grid grid-2">
          <Section title="اقدام‌های باز" count={actions.filter(isOpen).length} empty="اقدام بازی نیست.">
            <QuickAction projectId={p.id} />
            {actions
              .filter(isOpen)
              .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"))
              .map((a) => (
                <ActionRow key={a.id} a={a} showProject={false} />
              ))}
            <details className="small">
              <summary>اقدام‌های بسته ({faDigits(actions.filter((a) => !isOpen(a)).length)})</summary>
              {actions
                .filter((a) => !isOpen(a))
                .map((a) => (
                  <RecRow key={a.id} collection="actions" r={a} extra={<Badge value={a.status} />} />
                ))}
            </details>
          </Section>
          <Section title="نقاط عطف" count={ms.length} empty="نقطه عطفی ثبت نشده؛ پیشرفت «نامعلوم» نمایش داده می‌شود." action={<Button size="sm" onClick={() => openForm({ collection: "milestones", projectId: p.id, quick: true })}><Plus size={13} /> نقطه عطف</Button>}>
            {ms
              .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"))
              .map((m) => (
                <RecRow key={m.id} collection="milestones" r={m} date={m.status === "پذیرفته‌شده" ? undefined : m.due} extra={<><Badge value={m.status} />{typeof m.weight === "number" && <span className="muted small">وزن {faDigits(m.weight)}</span>}{m.status === "پذیرفته‌شده" && <span className="muted small">پذیرنده: {m.acceptedBy}</span>}</>} />
              ))}
          </Section>
        </div>
      )}

      {tab === "decisions" && (
        <>
          <EntityList collection="decisions" projectId={p.id} compact />
          <h3 className="mt">ریسک‌ها و موانع</h3>
          <EntityList collection="risks" projectId={p.id} compact />
        </>
      )}

      {tab === "finance" && <ProjectFinance p={p} applicable={financeApplicable} />}

      {tab === "sources" && (
        <>
          {p.folderPath && (
            <div className="card small row gap">
              <FolderOpen size={15} /> پوشه فنی (فقط پیوند، SNP آن را تغییر نمی‌دهد): <span className="ltr mono">{p.folderPath}</span>
            </div>
          )}
          <EntityList collection="sources" projectId={p.id} compact hideNew />
          {refs.length > 0 && (
            <details className="card">
              <summary>
                <Lock size={13} /> سوابق فنی پیشرفته نسخه ۱ ({faDigits(refs.length)}) — فقط‌خواندنی
              </summary>
              {refs.map((r) => (
                <RecRow key={r.id} collection="references" r={r} extra={<Badge value={r.kind} tone="muted" />} />
              ))}
            </details>
          )}
          <h3 className="mt">تاریخچه کامل پروژه</h3>
          <History events={audit.slice(-200)} />
          <p className="muted small">آخرین تغییر: {fmtDateTime(p.updatedAt)}</p>
        </>
      )}
      {stageOpen && <StageDialog p={p} onClose={() => setStageOpen(false)} />}
    </div>
  );
}

function ProjectFinance({ p, applicable }: { p: Rec; applicable: boolean }) {
  const { db, settings } = useStore();
  const [show, setShow] = useState(applicable);
  if (!db || !settings) return null;
  const f = financeOverview(db, p.id);
  if (!show)
    return (
      <Empty
        title="مالی برای این پروژه موضوعیت ندارد"
        text="هیچ قرارداد، صورتحساب یا هزینه‌ای ثبت نشده و پروژه تجاری نیست. اگر لازم شد، ثبت کنید."
        action={<Button onClick={() => setShow(true)}>نمایش بخش مالی</Button>}
      />
    );
  const u = settings.irrUnit;
  const rows: [string, Record<string, number>][] = [
    ["وعده‌شده (قرارداد امضاشده)", f.agreed],
    ["صورتحساب‌شده", f.invoiced],
    ["دریافت‌شده", f.received],
    ["مانده دریافتنی", f.receivable],
    ["هزینه", f.expenses],
    ["تعهد باز", f.openCommitments],
    ["پرداخت‌شده", f.paid],
  ];
  return (
    <>
      <div className="metrics">
        {rows.map(([l, m]) => (
          <div key={l} className="metric tone-muted">
            <span className="metric-value small-value">{Object.keys(m).length ? fmtMoneyMulti(m, u) : "—"}</span>
            <span className="metric-label">{l}</span>
          </div>
        ))}
      </div>
      {(["contracts", "billing", "invoices", "receipts", "expenses", "commitments", "payments", "budgets", "renewals"] as const).map((c) => (
        <details key={c} className="card" open={c === "invoices" || c === "contracts"}>
          <summary>
            <strong>{ENTITIES[c].label}</strong>
          </summary>
          <EntityList collection={c} projectId={p.id} compact />
        </details>
      ))}
    </>
  );
}

function StageDialog({ p, onClose }: { p: Rec; onClose: () => void }) {
  const { run, settings } = useStore();
  const stages = lifecycleFor(p.type, settings?.lifecycles || {});
  const cur = stages.findIndex((s) => s.key === p.stage);
  const [to, setTo] = useState(stages[cur + 1]?.key || stages[0]?.key || "");
  const gate = cur >= 0 ? stages[cur].gate : [];
  const [checks, setChecks] = useState<string[]>(p.gateChecks?.[p.stage] || []);
  const [reason, setReason] = useState("");
  const [approver, setApprover] = useState("");
  if (!stages.length)
    return (
      <Modal title="مرحله پروژه" onClose={onClose}>
        <p>نوع پروژه مشخص نیست؛ ابتدا با «ویرایش» نوع را انتخاب کنید تا مراحل آن معلوم شود.</p>
      </Modal>
    );
  const missing = gate.filter((g) => !checks.includes(g));
  const needsException = cur < 0 || (gate.length > 0 && missing.length > 0 && to !== "closure");
  return (
    <Modal
      title={`مرحله «${p.title}»`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button variant="primary" disabled={!to || (needsException && !reason.trim())} onClick={async () => (await run({ type: "setStage", id: p.id, baseVersion: p.version, to, checks, exception: reason.trim() ? { reason, approver } : undefined })).ok && onClose()}>
            ثبت مرحله
          </Button>
        </>
      }
    >
      <ol className="stepper">
        {stages.map((s, i) => (
          <li key={s.key} className={i === cur ? "current" : i < cur ? "done" : ""}>
            <label className="check">
              <input type="radio" name="to" checked={to === s.key} disabled={i === cur} onChange={() => setTo(s.key)} /> {s.label}
            </label>
          </li>
        ))}
      </ol>
      {gate.length > 0 && (
        <div className="sub-block">
          <h4>شرط‌های عبور از «{stages[cur].label}»</h4>
          {gate.map((g) => (
            <label key={g} className="check">
              <input type="checkbox" checked={checks.includes(g)} onChange={(e) => setChecks((c) => (e.target.checked ? [...c, g] : c.filter((x) => x !== g)))} /> {g}
            </label>
          ))}
        </div>
      )}
      {needsException && (
        <div className="grid-form">
          <div className="field full">
            <label htmlFor="st-reason">{cur < 0 ? "مبنای تعیین مرحله فعلی *" : "دلیل عبور با شرط ناقص *"}</label>
            <input id="st-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          {cur >= 0 && (
            <div className="field">
              <label htmlFor="st-ap">مجوزدهنده *</label>
              <input id="st-ap" value={approver} onChange={(e) => setApprover(e.target.value)} />
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
