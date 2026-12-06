"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { useStore } from "@/components/store";
import { projectStatus, recs as recsOf, type ProjectStatus } from "@/lib/analytics";
import { PROJECT_STATUS } from "@/lib/schema";
import { fmtDate } from "@/lib/format";
import { todayIso } from "@/lib/jalali";
import { normalizeFa } from "@/lib/text";
import { Badge, Button, Empty, PageHead, Unset } from "@/components/ui";
import { DueText } from "@/components/display";
import { ProgressText } from "@/components/ProjectBits";

export default function PortfolioPage() {
  const { db, settings, openForm } = useStore();
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("open");
  const today = todayIso();
  const rows = useMemo(() => {
    if (!db) return [];
    const all = recsOf(db, "projects").map((p) => projectStatus(db, p, today));
    const match = (s: ProjectStatus) =>
      (!type || s.p.type === type) &&
      (status === "all" || (status === "open" ? !["مختومه", "لغوشده"].includes(s.p.status) : s.p.status === status)) &&
      (!q.trim() || normalizeFa([s.p.title, s.orgName, s.p.owner, s.p.summary].join(" ")).includes(normalizeFa(q)));
    // درختی: والد سپس زیرمجموعه‌ها
    const byParent = new Map<string, ProjectStatus[]>();
    for (const s of all) {
      const k = s.p.parentId && all.some((x) => x.p.id === s.p.parentId) ? s.p.parentId : "";
      if (!byParent.has(k)) byParent.set(k, []);
      byParent.get(k)!.push(s);
    }
    const out: { s: ProjectStatus; depth: number }[] = [];
    const walk = (k: string, depth: number) => {
      const list = (byParent.get(k) || []).sort((a, b) => b.attention.length - a.attention.length || a.p.title.localeCompare(b.p.title, "fa"));
      for (const s of list) {
        const kids = byParent.get(s.p.id) || [];
        const anyKid = (x: ProjectStatus): boolean => match(x) || (byParent.get(x.p.id) || []).some(anyKid);
        if (match(s) || kids.some(anyKid)) out.push({ s, depth });
        walk(s.p.id, depth + 1);
      }
    };
    walk("", 0);
    return out;
  }, [db, q, type, status, today]);
  if (!db || !settings) return null;
  const types = Object.keys(settings.lifecycles);
  return (
    <div className="page">
      <PageHead
        title="طرح‌ها و پروژه‌ها"
        desc="همه طرح‌ها، پروژه‌ها و جریان‌های کاری شرکت؛ تجاری، نهادی، پژوهشی یا داخلی. پیشرفت فقط از نقاط عطف پذیرفته‌شده یا وزن مصوب."
        actions={
          <Button variant="primary" onClick={() => openForm({ collection: "projects", quick: true })}>
            <Plus size={15} /> پروژه جدید
          </Button>
        }
      />
      <div className="toolbar">
        <div className="search-box">
          <Search size={15} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جست‌وجو در پروژه‌ها" aria-label="جست‌وجو" />
        </div>
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="نوع">
          <option value="">همه انواع</option>
          {types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="وضعیت">
          <option value="open">باز (غیر مختومه)</option>
          <option value="all">همه</option>
          {PROJECT_STATUS.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {!rows.length ? (
        <Empty title="پروژه‌ای پیدا نشد" text="پروژه را فقط با عنوان بسازید؛ مشتری، قرارداد یا درآمد لازم نیست." />
      ) : (
        <div className="table-wrap">
          <table className="table portfolio-table">
            <thead>
              <tr>
                <th>پروژه</th>
                <th>مرحله / وضعیت</th>
                <th>آخرین رویداد مهم</th>
                <th>اقدام بعدی</th>
                <th>موعد</th>
                <th>منتظر</th>
                <th>نیازمند توجه</th>
                <th>پیشرفت</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ s, depth }) => (
                <tr key={s.p.id} className={s.attention.length ? "row-attn" : ""}>
                  <td style={{ paddingInlineStart: `${12 + depth * 18}px` }}>
                    <Link href={`/portfolio/${s.p.id}`} className="proj-link">
                      {depth > 0 && <span className="muted">↳ </span>}
                      {s.p.title}
                    </Link>
                    <div className="muted small">
                      {[s.p.type || "نوع نامعلوم", s.p.level, s.orgName, s.owner ? `مسئول: ${s.owner}` : "مسئول نامعلوم"].filter(Boolean).join(" · ")}
                      {s.p.confidential && <Badge value="محرمانه" tone="warn" />}
                    </div>
                  </td>
                  <td>
                    <Badge value={s.stage} tone={s.p.stage ? "accent" : "muted"} />
                    <div>
                      <Badge value={s.p.status} />
                    </div>
                  </td>
                  <td className="small">{s.latestEvent ? <>{s.latestEvent.title.slice(0, 60)}<div className="muted">{s.latestEvent.eventDate ? fmtDate(s.latestEvent.eventDate) : "تاریخ نامعلوم"}</div></> : <Unset text="رویدادی ثبت نشده" />}</td>
                  <td className="small">{s.next ? <>{s.next.title.slice(0, 60)}<div className="muted">{s.next.owner || "مسئول نامعلوم"}</div></> : <Unset text="ثبت نشده" />}</td>
                  <td className="small">{s.deadline ? <><DueText due={s.deadline.date} /><div className="muted">{s.deadline.what.slice(0, 40)}</div></> : <Unset text="نامعلوم" />}</td>
                  <td className="small">{s.waiting.length ? s.waiting.join("، ") : "—"}</td>
                  <td className="small">
                    {s.attention.length ? (
                      <ul className="attn">
                        {s.attention.map((a) => (
                          <li key={a}>{a}</li>
                        ))}
                      </ul>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td className="small">
                    <ProgressText s={s} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
