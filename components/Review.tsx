"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Copy, Pencil, Quote, CheckCheck, X } from "lucide-react";
import { ENTITIES, CONFIDENTIALITY } from "@/lib/schema";
import type { ExtractResult, Proposal } from "@/lib/types";
import { fmtDate, faDigits } from "@/lib/format";
import { useStore } from "./store";
import { Badge, Button } from "./ui";
import { JalaliDateInput, PersonInput } from "./inputs";
import { RecLink } from "./display";

type Row = Proposal & { approve: boolean };

const ACTION_LABEL = { create: "جدید", update: "به‌روزرسانی" } as const;
const FIELD_LABEL: Record<string, string> = { status: "وضعیت", due: "موعد", owner: "مسئول", waitingOn: "منتظر", decision: "متن تصمیم" };
const showVal = (f: string, v: any) => (v === null || v === undefined || v === "" ? "خالی" : f === "due" ? fmtDate(v) : String(v));

/**
 * صفحه بازبینی پیشنهادها: ایجادها و به‌روزرسانی‌ها با مقدار قبلی/جدید، شاهد، ابهام و تعارض.
 * هیچ چیز بدون تأیید شما ثبت نمی‌شود؛ ثبت اتمی است (همه یا هیچ).
 */
export function Review({
  result,
  fileName,
  folderRef,
  onDone,
  onCancel,
  compact,
}: {
  result: ExtractResult;
  fileName?: string;
  folderRef?: { folderId: string; rel: string };
  onDone?: (importId?: string) => void;
  onCancel?: () => void;
  compact?: boolean;
}) {
  const { run, recs, get, openRecord, toast } = useStore();
  const [rows, setRows] = useState<Row[]>(() => result.proposals.map((p) => ({ ...p, approve: p.selected })));
  const [editing, setEditing] = useState<string | null>(null);
  const [conf, setConf] = useState("داخلی");
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState(result.sourceTitle);
  useEffect(() => setRows(result.proposals.map((p) => ({ ...p, approve: p.selected }))), [result]);
  const projects = recs("projects");
  const newProjects = useMemo(() => new Map(rows.filter((r) => r.collection === "projects" && r.action === "create").map((r) => [r.key, r])), [rows]);

  const projectLabel = (r: Row) => {
    const pid = r.action === "update" ? get(r.collection, r.targetId!)?.projectId : r.data.projectId;
    if (!pid) return r.collection === "projects" ? null : "سطح شرکت";
    if (typeof pid === "string" && pid.startsWith("@new:")) return `پروژه جدید: ${newProjects.get(pid.slice(5))?.data.title || "؟"}`;
    return get("projects", pid)?.title || pid;
  };

  const toggle = (key: string, on: boolean) =>
    setRows((list) => {
      let next = list.map((r) => (r.key === key ? { ...r, approve: on } : r));
      const row = next.find((r) => r.key === key)!;
      // پروژه جدید رد شد → وابسته‌ها هم رد می‌شوند؛ وابسته تأیید شد → پروژه‌اش هم تأیید می‌شود
      if (row.collection === "projects" && !on) next = next.map((r) => (r.dependsOn === key ? { ...r, approve: false } : r));
      if (on && row.dependsOn) next = next.map((r) => (r.key === row.dependsOn ? { ...r, approve: true } : r));
      return next;
    });
  const setData = (key: string, patch: Record<string, any>) =>
    setRows((list) =>
      list.map((r) => {
        if (r.key !== key) return r;
        const next: Row = { ...r, data: { ...r.data, ...patch } };
        if ("projectId" in patch) next.dependsOn = typeof patch.projectId === "string" && patch.projectId.startsWith("@new:") ? patch.projectId.slice(5) : undefined;
        return next;
      }),
    );

  const approved = rows.filter((r) => r.approve).length;
  const commit = async (all: boolean | null) => {
    setBusy(true);
    const proposals = rows.map((r) => ({ ...r, approve: all === null ? r.approve : all }));
    const res = await run(
      {
        type: "commitImport",
        batch: { title: title.trim() || result.sourceTitle, sourceKind: result.sourceKind, sourceText: result.sourceText, sha256: result.sha256, documentDate: result.documentDate, confidentiality: conf, fileName, folderRef },
        proposals,
      },
      { quiet: true },
    );
    setBusy(false);
    if (res.ok) {
      const imp = res.records?.find((r) => r.collection === "imports")?.record;
      const n = proposals.filter((p) => p.approve).length;
      toast("ok", n ? `${faDigits(n)} مورد ثبت شد؛ همه نماها به‌روز شدند.` : "ورودی رد شد و فقط منبع و ردپای آن نگه داشته شد.", imp ? { label: "ردپا", onClick: () => openRecord("imports", imp.id) } : undefined);
      onDone?.(imp?.id);
    }
  };

  return (
    <div className={`review ${compact ? "compact" : ""}`}>
      <div className="review-head">
        <div className="grow">
          <input className="review-title" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="عنوان منبع" />
          <div className="muted small row gap wrap">
            <span>{result.sourceKind}</span>
            <span>·</span>
            <span>{result.documentDate ? `تاریخ سند ${fmtDate(result.documentDate)}` : "تاریخ سند در متن نیامده (تاریخ ثبت جایگزین تاریخ رویداد نمی‌شود)"}</span>
            <span>·</span>
            <label className="row gap">
              محرمانگی منبع
              <select value={conf} onChange={(e) => setConf(e.target.value)} aria-label="محرمانگی منبع">
                {CONFIDENTIALITY.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>
      {result.warnings.length > 0 && (
        <div className="alert alert-warn small">
          {result.warnings.map((w, i) => (
            <div key={i}>{w}</div>
          ))}
        </div>
      )}
      {!rows.length && <p className="muted">چیزی برای پیشنهاد پیدا نشد. می‌توانید فقط منبع را نگه دارید.</p>}
      <ul className="proposals">
        {rows.map((r) => {
          const ent = ENTITIES[r.collection];
          const pl = projectLabel(r);
          const isEdit = editing === r.key;
          return (
            <li key={r.key} className={`proposal ${r.approve ? "on" : ""} ${r.conflict ? "has-conflict" : ""} ${r.duplicateOf ? "dup" : ""}`}>
              <label className="check">
                <input type="checkbox" checked={r.approve} onChange={(e) => toggle(r.key, e.target.checked)} aria-label={`تأیید: ${r.summary}`} />
              </label>
              <div className="grow">
                <div className="row gap wrap">
                  <Badge value={ACTION_LABEL[r.action]} tone={r.action === "create" ? "accent" : "info"} />
                  <span className="tag">{ent.single}</span>
                  <Badge value={r.state} tone={r.state === "گزارش‌شده" ? "warn" : "info"} title="گزارش‌شده: از منبع نقل شده و هنوز تأیید شما نیست" />
                  {pl && <span className="muted small">{pl}</span>}
                  {r.duplicateOf && (
                    <span className="small dup-note">
                      <Copy size={12} /> قبلاً ثبت شده: <RecLink collection={r.collection} id={r.duplicateOf} short />
                    </span>
                  )}
                </div>
                <div className="proposal-summary">{r.summary}</div>
                {r.action === "update" && r.changes && (
                  <table className="diff small">
                    <tbody>
                      {r.changes.map((c) => (
                        <tr key={c.field}>
                          <th>{FIELD_LABEL[c.field] || c.field}</th>
                          <td className="before">{showVal(c.field, c.old)}</td>
                          <td>←</td>
                          <td className="after">{showVal(c.field, c.new)}</td>
                          <td>
                            <RecLink collection={r.collection} id={r.targetId} short />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {r.conflict && (
                  <div className="conflict small">
                    <AlertTriangle size={13} /> {r.conflict}
                  </div>
                )}
                {r.ambiguities.length > 0 && (
                  <ul className="ambiguities small">
                    {r.ambiguities.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                )}
                <details className="evidence-d">
                  <summary className="small muted">
                    <Quote size={12} /> شاهد در متن{r.evidence.line ? ` (سطر ${faDigits(r.evidence.line)})` : ""}
                  </summary>
                  <blockquote className="evidence">{r.evidence.quote}</blockquote>
                </details>
                {isEdit && r.action === "create" && <EditFields r={r} projects={projects} newProjects={[...newProjects.values()]} onChange={(p) => setData(r.key, p)} />}
              </div>
              {r.action === "create" && r.collection !== "projects" && (
                <button className="icon-btn" aria-label="ویرایش پیشنهاد" title="ویرایش پیش از ثبت" onClick={() => setEditing(isEdit ? null : r.key)}>
                  {isEdit ? <X size={15} /> : <Pencil size={15} />}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="review-foot">
        <span className="muted small">
          {faDigits(approved)} از {faDigits(rows.length)} مورد برای ثبت انتخاب شده. ثبت اتمی است؛ اگر چیزی پس از پیش‌نمایش تغییر کرده باشد، هیچ چیز ذخیره نمی‌شود.
        </span>
        <span className="spacer" />
        {onCancel && (
          <Button onClick={onCancel} disabled={busy}>
            انصراف
          </Button>
        )}
        <Button onClick={() => commit(false)} disabled={busy} title="منبع و ردپا نگه داشته می‌شود، هیچ رکوردی ساخته نمی‌شود">
          رد همه
        </Button>
        <Button variant="primary" onClick={() => commit(null)} disabled={busy} data-testid="review-commit">
          <CheckCheck size={15} /> {busy ? "در حال ثبت…" : `تأیید و ثبت (${faDigits(approved)})`}
        </Button>
      </div>
    </div>
  );
}

function EditFields({ r, projects, newProjects, onChange }: { r: Row; projects: any[]; newProjects: Row[]; onChange: (p: Record<string, any>) => void }) {
  const tf = ENTITIES[r.collection].titleField;
  const hasOwner = ["actions", "risks"].includes(r.collection);
  const dateKey = r.collection === "decisions" ? "neededBy" : r.collection === "events" ? "eventDate" : ["actions", "milestones", "risks"].includes(r.collection) ? "due" : null;
  return (
    <div className="grid-form edit-proposal">
      <div className="field full">
        <label>عنوان</label>
        <input value={r.data[tf] || ""} onChange={(e) => onChange({ [tf]: e.target.value })} />
      </div>
      <div className="field">
        <label>پروژه</label>
        <select value={r.data.projectId || ""} onChange={(e) => onChange({ projectId: e.target.value || undefined })}>
          {r.collection !== "milestones" && <option value="">سطح شرکت</option>}
          {newProjects.map((p) => (
            <option key={p.key} value={`@new:${p.key}`}>
              پروژه جدید: {p.data.title}
            </option>
          ))}
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </div>
      {hasOwner && (
        <div className="field">
          <label>مسئول</label>
          <PersonInput id={`pe-${r.key}-owner`} value={r.data.owner || ""} onChange={(v) => onChange({ owner: v || undefined })} />
        </div>
      )}
      {dateKey && (
        <div className="field">
          <label>{dateKey === "neededBy" ? "تصمیم تا" : dateKey === "eventDate" ? "تاریخ رویداد" : "موعد"}</label>
          <JalaliDateInput id={`pe-${r.key}-date`} value={r.data[dateKey] || null} onChange={(v) => onChange({ [dateKey]: v || undefined })} />
        </div>
      )}
    </div>
  );
}
