"use client";
import React, { useMemo, useState } from "react";
import { Download, FileText, Printer, Copy, ShieldCheck } from "lucide-react";
import { useStore } from "@/components/store";
import { buildReport, REPORT_TYPES, toCsv, type ReportType } from "@/lib/report";
import { addDaysIso, todayIso } from "@/lib/jalali";
import { faDigits } from "@/lib/format";
import { Button, PageHead } from "@/components/ui";
import { JalaliDateInput } from "@/components/inputs";
import { downloadText } from "@/components/EntityList";
import { recs as recsOf } from "@/lib/analytics";

export default function IntelligencePage() {
  const { db, toast } = useStore();
  const today = todayIso();
  const [type, setType] = useState<ReportType>("daily");
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [audience, setAudience] = useState<"internal" | "external">("internal");
  const [hideAmounts, setHideAmounts] = useState(true);
  const external = audience === "external" || type === "external";
  const out = useMemo(
    () => (db ? buildReport(db, { type, from: from || undefined, to: to || undefined, projectIds, audience: type === "external" ? "external" : audience, hideAmounts: external && hideAmounts, today }) : null),
    [db, type, from, to, projectIds, audience, hideAmounts, today, external],
  );
  if (!db || !out) return null;
  const projects = recsOf(db, "projects");
  const fileBase = `${out.title.replace(/[\\/:*?"<>|]/g, "_")}`;
  const pdf = async () => {
    const native = (window as unknown as { vetbi?: { printToPDF?: (n: string) => Promise<{ ok: boolean; path?: string }> } }).vetbi;
    if (native?.printToPDF) {
      const r = await native.printToPDF(fileBase);
      if (r.ok) toast("ok", `PDF ذخیره شد: ${r.path}`);
    } else window.print();
  };
  return (
    <div className="page report-page">
      <PageHead title="هوش مدیریتی و گزارش‌ها" desc="گزارش از رکوردهای ثبت‌شده. پیش‌نمایش، سپس خروجی Markdown، PDF یا جدول. هیچ گزارشی خودکار ارسال نمی‌شود." />
      <div className="report-types no-print">
        {REPORT_TYPES.map((t) => (
          <button key={t.key} className={`report-type ${type === t.key ? "on" : ""}`} onClick={() => setType(t.key)} title={t.desc}>
            <strong>{t.label}</strong>
            <span className="muted small">{t.desc}</span>
          </button>
        ))}
      </div>
      <div className="card report-filters no-print">
        <div className="grid-form">
          <div className="field">
            <label htmlFor="r-from">از تاریخ</label>
            <JalaliDateInput id="r-from" value={from} onChange={setFrom} />
          </div>
          <div className="field">
            <label htmlFor="r-to">تا تاریخ</label>
            <JalaliDateInput id="r-to" value={to} onChange={setTo} />
            <div className="field-hint">خالی = بازه پیش‌فرض گزارش ({type === "weekly" ? "۷" : "۳۰"} روز تا امروز)</div>
          </div>
          <div className="field">
            <label htmlFor="r-aud">مخاطب</label>
            <select id="r-aud" value={type === "external" ? "external" : audience} disabled={type === "external"} onChange={(e) => setAudience(e.target.value as "internal" | "external")}>
              <option value="internal">داخلی (همه جزئیات)</option>
              <option value="external">بیرونی (با حذف موارد محرمانه)</option>
            </select>
          </div>
          {external && (
            <div className="field">
              <label className="check">
                <input type="checkbox" checked={hideAmounts} onChange={(e) => setHideAmounts(e.target.checked)} /> پوشاندن مبالغ
              </label>
            </div>
          )}
          <div className="field full">
            <label>پروژه‌ها (خالی = همه)</label>
            <div className="chips">
              {projects.map((p) => (
                <label key={p.id} className={`chip ${projectIds.includes(p.id) ? "on" : ""}`}>
                  <input type="checkbox" checked={projectIds.includes(p.id)} onChange={(e) => setProjectIds((l) => (e.target.checked ? [...l, p.id] : l.filter((x) => x !== p.id)))} /> {p.title}
                  {p.confidential && " 🔒"}
                </label>
              ))}
            </div>
          </div>
        </div>
        <div className="row gap wrap">
          {[7, 30, 90].map((n) => (
            <Button key={n} size="sm" variant="ghost" onClick={() => { setFrom(addDaysIso(today, -n)); setTo(today); }}>
              {faDigits(n)} روز اخیر
            </Button>
          ))}
          <span className="spacer" />
          <Button size="sm" onClick={() => downloadText(`${fileBase}.md`, out.markdown, "text/markdown;charset=utf-8")}>
            <FileText size={14} /> Markdown
          </Button>
          {out.tables.filter((t) => t.rows.length).map((t) => (
            <Button key={t.name} size="sm" onClick={() => downloadText(`${fileBase}-${t.name}.csv`, toCsv(t.rows))}>
              <Download size={14} /> CSV {t.name}
            </Button>
          ))}
          <Button size="sm" onClick={pdf}>
            <Printer size={14} /> PDF
          </Button>
          <Button
            size="sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(out.markdown);
                toast("ok", "متن گزارش کپی شد");
              } catch {
                toast("error", "کپی انجام نشد");
              }
            }}
          >
            <Copy size={14} /> کپی
          </Button>
        </div>
      </div>
      {external && out.redactions.length > 0 && (
        <div className="alert alert-info small no-print">
          <ShieldCheck size={14} /> <strong>پیش‌نمایش بیرونی — پیش از ارسال بازبینی کنید.</strong>
          <ul>
            {out.redactions.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      )}
      <article className="card report-preview" data-testid="report-preview">
        <Markdown text={out.markdown} />
      </article>
    </div>
  );
}

/** نمایش امن مارک‌داون ساده (عنوان، فهرست، جدول، پاراگراف) بدون HTML خام */
function Markdown({ text }: { text: string }) {
  const lines = text.split("\n");
  const out: React.ReactNode[] = [];
  let i = 0;
  const inline = (s: string) => {
    const parts = s.split(/(\*\*[^*]+\*\*|_[^_]+_)/g);
    return parts.map((p, k) => (p.startsWith("**") ? <strong key={k}>{p.slice(2, -2)}</strong> : p.startsWith("_") && p.endsWith("_") && p.length > 2 ? <em key={k}>{p.slice(1, -1)}</em> : p));
  };
  while (i < lines.length) {
    const l = lines[i];
    if (l.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        if (!/^\|\s*---/.test(lines[i])) rows.push(lines[i].slice(1, -1).split(" | ").map((c) => c.trim()));
        i++;
      }
      const [head, ...body] = rows;
      out.push(
        <div className="table-wrap" key={`t${i}`}>
          <table className="table">
            <thead>
              <tr>
                {head.map((h, k) => (
                  <th key={k}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((r, k) => (
                <tr key={k}>
                  {r.map((c, j) => (
                    <td key={j}>{inline(c)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (l.startsWith("- ")) {
      const items: string[] = [];
      while (i < lines.length && lines[i].startsWith("- ")) items.push(lines[i++].slice(2));
      out.push(
        <ul key={`u${i}`}>
          {items.map((t, k) => (
            <li key={k}>{inline(t)}</li>
          ))}
        </ul>,
      );
      continue;
    }
    if (l.startsWith("### ")) out.push(<h4 key={i}>{l.slice(4)}</h4>);
    else if (l.startsWith("## ")) out.push(<h3 key={i}>{l.slice(3)}</h3>);
    else if (l.startsWith("# ")) out.push(<h2 key={i}>{l.slice(2)}</h2>);
    else if (l.trim() === "---") out.push(<hr key={i} />);
    else if (l.trim()) out.push(<p key={i}>{inline(l)}</p>);
    i++;
  }
  return <>{out}</>;
}
