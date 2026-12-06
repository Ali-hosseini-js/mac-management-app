"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState } from "react";
import Link from "next/link";
import { Circle, CircleCheck, CalendarPlus, Info, Plus } from "lucide-react";
import type { Rec } from "@/lib/types";
import type { CollectionKey } from "@/lib/schema";
import { ENTITIES } from "@/lib/schema";
import { faDigits, fmtDate } from "@/lib/format";
import { addDaysIso, diffDays, todayIso } from "@/lib/jalali";
import { useStore } from "./store";
import { Badge, Unset } from "./ui";
import { DueText } from "./display";

export function Section({ id, title, count, children, empty, action, tone }: { id?: string; title: React.ReactNode; count?: number; children?: React.ReactNode; empty?: string; action?: React.ReactNode; tone?: "warn" | "bad" | "ok" }) {
  const isEmpty = count === 0 || (count === undefined && !children);
  return (
    <section className={`card section ${tone ? `tone-edge-${tone}` : ""}`} id={id}>
      <div className="card-head">
        <h3>
          {title}
          {count !== undefined && <span className={`count ${count ? "" : "zero"}`}>{faDigits(count)}</span>}
        </h3>
        {action}
      </div>
      {isEmpty ? <p className="muted small empty-line">{empty || "موردی نیست."}</p> : children}
    </section>
  );
}

/** عدد با قاعده محاسبه؛ «نامعلوم» با صفر یکی نیست */
export function Metric({ label, value, rule, href, tone }: { label: string; value: number | string | null; rule: string; href?: string; tone?: "warn" | "bad" | "ok" | "muted" }) {
  const body = (
    <>
      <span className="metric-value">{value === null ? "نامعلوم" : typeof value === "number" ? faDigits(value) : value}</span>
      <span className="metric-label">
        {label}
        <span className="metric-rule" title={rule} aria-label={`قاعده: ${rule}`}>
          <Info size={11} />
        </span>
      </span>
    </>
  );
  return href ? (
    <a className={`metric tone-${tone || (value ? "warn" : "muted")}`} href={href} title={rule}>
      {body}
    </a>
  ) : (
    <div className={`metric tone-${tone || "muted"}`} title={rule}>
      {body}
    </div>
  );
}

export function ProjectChip({ id }: { id?: string }) {
  const { get } = useStore();
  if (!id) return <span className="chip-proj company">سطح شرکت</span>;
  const p = get("projects", id);
  return (
    <Link className="chip-proj" href={`/portfolio/${id}`} onClick={(e) => e.stopPropagation()} title={p?.title}>
      {p ? p.title.slice(0, 40) : id}
    </Link>
  );
}

/** ردیف اقدام: تکمیل با یک کلیک، زمان‌بندی سریع، باز کردن جزئیات */
export function ActionRow({ a, showProject = true, why }: { a: Rec; showProject?: boolean; why?: string }) {
  const { run, openRecord, settings } = useStore();
  const [busy, setBusy] = useState(false);
  const today = todayIso();
  const reported = a.status === "گزارش انجام";
  const complete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setBusy(true);
    await run({ type: "completeAction", id: a.id, baseVersion: a.version }, { okText: reported ? "انجام تأیید شد" : "انجام شد" });
    setBusy(false);
  };
  const resched = async (e: React.MouseEvent, d: string | null, plan?: boolean) => {
    e.stopPropagation();
    await run({ type: "rescheduleAction", id: a.id, baseVersion: a.version, ...(plan ? { plannedFor: d } : { due: d }) }, { okText: "زمان‌بندی شد" });
  };
  const mine = !!a.owner && a.owner === settings?.userName;
  return (
    <div className={`action-row ${a.due && a.due < today ? "late" : ""}`} onClick={() => openRecord("actions", a.id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && openRecord("actions", a.id)}>
      <button className="done-btn" onClick={complete} disabled={busy || a.status === "مسدود"} aria-label={reported ? "تأیید انجام" : "انجام شد"} title={a.status === "مسدود" ? "مسدود است؛ ابتدا مانع را رفع کنید" : reported ? "تأیید انجام (گزارش‌شده توسط تیم)" : "انجام شد"}>
        {reported ? <CircleCheck size={18} className="warn" /> : <Circle size={18} />}
      </button>
      <div className="grow">
        <div className="action-title">{a.title}</div>
        <div className="action-meta small">
          {showProject && <ProjectChip id={a.projectId} />}
          {a.owner ? <span className={mine ? "owner mine" : "owner"}>{mine ? "من" : a.owner}</span> : <Unset text="مسئول نامعلوم" />}
          <DueText due={a.due} status={a.status} />
          {a.status !== "باز" && <Badge value={a.status} />}
          {a.waitingOn && <span className="muted">منتظر {a.waitingOn}</span>}
          {why && <span className="why">{why}</span>}
        </div>
      </div>
      <div className="row-tools" onClick={(e) => e.stopPropagation()}>
        <button className="tool" title="امروز به آن می‌پردازم" onClick={(e) => resched(e, today, true)}>
          امروز
        </button>
        <button className="tool" title="موعد: فردا" onClick={(e) => resched(e, addDaysIso(a.due && a.due > today ? a.due : today, 1))}>
          +۱
        </button>
        <button className="tool" title="موعد: یک هفته بعد" onClick={(e) => resched(e, addDaysIso(a.due && a.due > today ? a.due : today, 7))}>
          <CalendarPlus size={13} />
        </button>
      </div>
    </div>
  );
}

/** ردیف عمومی برای هر رکورد با برچسب و تاریخ */
export function RecRow({ collection, r, label, date, extra }: { collection: CollectionKey; r: Rec; label?: string; date?: string; extra?: React.ReactNode }) {
  const { openRecord } = useStore();
  const today = todayIso();
  const late = date && date < today;
  return (
    <div className={`rec-row ${late ? "late" : ""}`} role="button" tabIndex={0} onClick={() => openRecord(collection, r.id)} onKeyDown={(e) => e.key === "Enter" && openRecord(collection, r.id)}>
      <span className="tag">{ENTITIES[collection].single}</span>
      <span className="grow">{label || String(r[ENTITIES[collection].titleField] || r.id)}</span>
      {extra}
      {r.projectId !== undefined && collection !== "projects" && <ProjectChip id={r.projectId} />}
      {date && (
        <span className={`small ${late ? "late" : ""}`}>
          {fmtDate(date)}
          {late ? ` (${faDigits(diffDays(today, date))} روز گذشته)` : ""}
        </span>
      )}
    </div>
  );
}

/** افزودن اقدام فقط با عنوان (پروژه اختیاری) */
export function QuickAction({ projectId, placeholder, extra }: { projectId?: string; placeholder?: string; extra?: Record<string, any> }) {
  const { run } = useStore();
  const [t, setT] = useState("");
  const add = async () => {
    if (!t.trim()) return;
    const res = await run({ type: "create", collection: "actions", data: { title: t.trim(), ...(projectId ? { projectId } : {}), ...extra } }, { okText: "اقدام ثبت شد" });
    if (res.ok) setT("");
  };
  return (
    <div className="quick-action">
      <Plus size={15} />
      <input
        value={t}
        onChange={(e) => setT(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && add()}
        placeholder={placeholder || "اقدام جدید — فقط عنوان، Enter"}
        aria-label="اقدام جدید"
      />
    </div>
  );
}

export function fmtDays(n: number | null) {
  return n === null ? "نامعلوم" : n === 0 ? "امروز" : `${faDigits(n)} روز`;
}
