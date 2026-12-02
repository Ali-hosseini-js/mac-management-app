"use client";
// مرحله ۳ — وضعیت پروژه بدون تایپ: خلاصه خودکار از داده و پیشنهاد سلامت که مدیر می‌پذیرد یا تغییر می‌دهد.
import React, { useMemo, useState } from "react";
import { CheckCheck } from "lucide-react";
import { useStore } from "./store";
import { Badge, Button, Card } from "./ui";
import { DueText, RecLink } from "./display";
import { WaitingOnText } from "./ProjectFacts";
import { DecideButtons } from "./Decide";
import { recTitle } from "./inputs";
import { financeSummary, lastValidDecision, live, openBlockers } from "@/lib/calc";
import { computeAlerts } from "@/lib/alerts";
import { suggestHealth, suggestionReason, type HealthSuggestion } from "@/lib/health";
import { TASK_OPEN, stageLabel, type CollectionKey } from "@/lib/schema";
import { diffDays, todayIso } from "@/lib/jalali";
import { faDigits, fmtMoneyMulti } from "@/lib/format";
import type { Rec } from "@/lib/types";

const Block = ({ title, children, wide }: { title: string; children: React.ReactNode; wide?: boolean }) => (
  <div className={`brief-block ${wide ? "wide" : ""}`}>
    <h4>{title}</h4>
    <div>{children}</div>
  </div>
);

export function ProjectBrief({ p }: { p: Rec }) {
  const { db, demo, settings } = useStore();
  const today = todayIso();
  const data = useMemo(() => {
    if (!db) return null;
    const tasks = db.data.tasks
      .filter((t) => live(t) && t.projectId === p.id && TASK_OPEN.includes(t.status || "آماده‌سازی"))
      .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999") || a.createdAt.localeCompare(b.createdAt));
    const lastStage = (p.stageHistory || []).at(-1);
    return {
      next: tasks.slice(0, 3),
      moreTasks: Math.max(0, tasks.length - 3),
      blockers: openBlockers(db, p.id),
      pending: computeAlerts(db, demo, { projectId: p.id }).decisions,
      dec: lastValidDecision(db, p.id),
      fin: financeSummary(db, (r) => r.projectId === p.id && !r.archived),
      approved: db.data.decisions.filter((d) => live(d) && d.projectId === p.id && d.status === "مصوب"),
      accepted: db.data.deliverables.filter((d) => live(d) && d.projectId === p.id && d.acceptance === "پذیرفته‌شده توسط مشتری"),
      stageDays: lastStage ? diffDays(today, String(lastStage.at).slice(0, 10)) : undefined,
    };
  }, [db, demo, p, today]);
  if (!data) return null;
  const u = settings?.irrUnit || "toman";
  return (
    <Card title="وضعیت امروز" action={<span className="muted small">خودکار از کارها، خروجی‌ها، تصمیم‌ها و مالی؛ چیزی تایپ نمی‌شود</span>}>
      <div className="brief">
        <Block title="مرحله">
          <strong>{stageLabel(p.stage)}</strong>
          {data.stageDays !== undefined && <div className="small muted">از {faDigits(data.stageDays)} روز پیش</div>}
        </Block>
        <Block title="منتظر چه کسی">
          <WaitingOnText p={p} />
        </Block>
        <Block title="سه اقدام بعدی" wide>
          {data.next.length === 0 ? (
            <span className="unset">کار بازی ثبت نشده</span>
          ) : (
            <ol className="brief-list">
              {data.next.map((t) => (
                <li key={t.id}>
                  <RecLink collection="tasks" id={t.id} />
                  <span className="small muted">
                    {" "}
                    · {t.owner || "مسئول تعیین نشده"} · <DueText due={t.due} status={t.status} />
                    {t.side === "مشتری" ? " · طرف مشتری" : ""}
                    {t.status === "مسدود" ? " · مسدود" : ""}
                  </span>
                </li>
              ))}
              {data.moreTasks > 0 && <li className="small muted">و {faDigits(data.moreTasks)} کار باز دیگر</li>}
            </ol>
          )}
        </Block>
        <Block title="مانع‌های باز" wide>
          {data.blockers.length === 0 ? (
            <span className="small muted">مانع بازی نیست.</span>
          ) : (
            <ul className="brief-list">
              {data.blockers.map((b) => (
                <li key={b.id}>
                  <RecLink collection="risks" id={b.id} />
                  <span className="small muted">
                    {" "}
                    · {b.owner || "مالک تعیین نشده"} · {faDigits(Math.max(0, diffDays(today, (b.startedAt || b.createdAt).slice(0, 10))))} روز
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Block>
        <Block title="منتظر تصمیم" wide>
          {data.pending.length === 0 ? (
            <span className="small muted">موردی منتظر تصمیم نیست.</span>
          ) : (
            <ul className="brief-list">
              {data.pending.map((x) => (
                <li key={x.collection + x.rec.id}>
                  <RecLink collection={x.collection as CollectionKey} id={x.rec.id} />
                  {x.note && <span className="small muted"> · {x.note}</span>}
                  <DecideButtons collection={x.collection as CollectionKey} rec={x.rec} />
                </li>
              ))}
            </ul>
          )}
        </Block>
        <Block title="آخرین تصمیم معتبر">
          {data.dec ? (
            <>
              <RecLink collection="decisions" id={data.dec.id} />
              {data.dec.decision && <div className="small pre clip-3">{data.dec.decision}</div>}
            </>
          ) : (
            <span className="unset">تصمیم مصوبی ثبت نشده</span>
          )}
        </Block>
        <Block title="تأییدشده تاکنون">
          <div className="small">
            {faDigits(data.approved.length)} تصمیم مصوب · {faDigits(data.accepted.length)} خروجی پذیرفته‌شده توسط مشتری
          </div>
          {data.accepted.length > 0 && (
            <div className="small ref-list">
              {data.accepted.slice(0, 5).map((d) => (
                <RecLink key={d.id} collection="deliverables" id={d.id} short />
              ))}
            </div>
          )}
        </Block>
        <Block title="پول و تعهد" wide>
          <div className="small">
            توافق: {fmtMoneyMulti(data.fin.agreed, u)} · دریافت: {fmtMoneyMulti(data.fin.received, u)} · مانده مطالبات: {fmtMoneyMulti(data.fin.receivable, u)} · معوق:{" "}
            {fmtMoneyMulti(data.fin.overdue, u)}
            <br />
            هزینه: {fmtMoneyMulti(data.fin.expenses, u)} · تعهد باز: {fmtMoneyMulti(data.fin.openCommitments, u)} · بودجه: {fmtMoneyMulti(data.fin.budget, u)}
          </div>
        </Block>
      </div>
    </Card>
  );
}

/** پیشنهاد سلامت در کنار مقدار ثبت‌شده؛ فقط با پذیرش مدیر ذخیره می‌شود */
export function HealthPanel({ p }: { p: Rec }) {
  const { db, run, get } = useStore();
  const [busy, setBusy] = useState(false);
  const sugg = useMemo(() => (db ? suggestHealth(db, p) : []), [db, p]);
  if (!db) return null;
  const differs = sugg.filter((s) => (p[s.key] || "نامعلوم") !== s.level);

  const accept = async (only?: HealthSuggestion) => {
    const pick = only ? [only] : sugg;
    const patch: Record<string, string> = {};
    for (const s of pick) patch[s.key] = s.level;
    const after = { ...p, ...patch };
    // دلیل فقط وقتی جایگزین می‌شود که همه ابعاد با پیشنهاد یکی شوند
    if (sugg.every((s) => (after[s.key] || "نامعلوم") === s.level)) patch.healthReason = suggestionReason(sugg) || "همه ابعاد خوب؛ از داده ثبت‌شده";
    setBusy(true);
    await run(
      { type: "update", collection: "projects", id: p.id, baseVersion: p.version, patch, reason: only ? `پذیرش پیشنهاد سلامت ${only.label}` : "پذیرش پیشنهاد سلامت از داده ثبت‌شده" },
      { okText: "سلامت پروژه به‌روز شد" },
    );
    setBusy(false);
  };

  return (
    <Card
      title="سلامت: ثبت‌شده و پیشنهاد از داده"
      action={
        differs.length > 0 ? (
          <Button size="sm" variant="primary" disabled={busy || p.archived} onClick={() => accept()}>
            <CheckCheck size={14} /> پذیرش همه پیشنهادها
          </Button>
        ) : (
          <span className="small muted">ثبت‌شده با پیشنهاد یکی است</span>
        )
      }
    >
      <div className="table-wrap">
        <table className="table plain health-table">
          <thead>
            <tr>
              <th>بُعد</th>
              <th>ثبت‌شده</th>
              <th>پیشنهاد</th>
              <th>چرا</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {sugg.map((s) => {
              const cur = p[s.key] || "نامعلوم";
              const same = cur === s.level;
              return (
                <tr key={s.key}>
                  <td>{s.label}</td>
                  <td>
                    <Badge value={cur} />
                  </td>
                  <td>
                    <Badge value={s.level} />
                  </td>
                  <td className="small">
                    {s.reason}
                    {s.sources.length > 0 && (
                      <div className="ref-list">
                        {s.sources.slice(0, 6).map((x) => (
                          <span key={x.collection + x.id} title={recTitle(x.collection, get(x.collection, x.id))}>
                            <RecLink collection={x.collection} id={x.id} short />
                          </span>
                        ))}
                        {s.sources.length > 6 && <span className="muted">+{faDigits(s.sources.length - 6)}</span>}
                      </div>
                    )}
                  </td>
                  <td>
                    {!same && (
                      <Button size="sm" disabled={busy || p.archived} onClick={() => accept(s)}>
                        پذیرش
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="small muted" style={{ marginTop: 6 }}>
        پیشنهاد هرگز خودکار ذخیره نمی‌شود. برای مقدار دیگر، پروژه را «ویرایش» کنید و دلیل را بنویسید.
        {p.healthReason ? (
          <>
            <br />
            دلیل ثبت‌شده: <span className="pre">{p.healthReason}</span>
          </>
        ) : null}
      </p>
    </Card>
  );
}
