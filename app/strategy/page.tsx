"use client";
import React, { useMemo } from "react";
import Link from "next/link";
import { Plus, AlertTriangle } from "lucide-react";
import { useStore } from "@/components/store";
import { strategy } from "@/lib/analytics";
import { fmtDate, faDigits } from "@/lib/format";
import { todayIso } from "@/lib/jalali";
import { Badge, Button, Empty, PageHead, Unset } from "@/components/ui";
import { Section } from "@/components/Blocks";

export default function StrategyPage() {
  const { db, openForm, openRecord } = useStore();
  const today = todayIso();
  const st = useMemo(() => (db ? strategy(db, today) : null), [db, today]);
  if (!db || !st) return null;
  return (
    <div className="page">
      <PageHead
        title="اهداف و استراتژی"
        desc="اهداف شرکت، پروژه‌های مرتبط، نقاط عطف و شواهد. هم‌راستایی و شکاف‌ها از پیوندهای ثبت‌شده خوانده می‌شود؛ امتیاز ساختگی ساخته نمی‌شود."
        actions={
          <Button variant="primary" onClick={() => openForm({ collection: "objectives", quick: true })}>
            <Plus size={15} /> هدف جدید
          </Button>
        }
      />
      {!st.objectives.length && <Empty title="هنوز هدفی ثبت نشده" text="هدف یا اولویت شرکت را فقط با عنوان ثبت کنید. سپس در صفحه هر پروژه، هدف مرتبط را انتخاب کنید." />}
      <div className="objectives">
        {st.objectives.map((a) => (
          <section key={a.o.id} className={`card objective ${a.gaps.length ? "has-gap" : ""}`}>
            <div className="card-head">
              <h3>
                <button className="rec-link" onClick={() => openRecord("objectives", a.o.id)}>
                  {a.o.title}
                </button>
              </h3>
              <span className="row gap">
                {a.o.kind && <span className="tag">{a.o.kind}</span>}
                <Badge value={a.o.status || "فعال"} />
                {a.o.priority && a.o.priority !== "تعیین‌نشده" && <Badge value={a.o.priority} />}
              </span>
            </div>
            <div className="obj-facts small">
              <span>تاریخ هدف: {a.o.targetDate ? fmtDate(a.o.targetDate) : a.o.horizon || <Unset text="نامعلوم" />}</span>
              <span>پروژه‌ها: {faDigits(a.projects.length)}</span>
              <span title="از نقاط عطف پروژه‌های مرتبط یا نقاط عطف وصل به همین هدف">
                نقاط عطف پذیرفته‌شده: {a.milestones.length ? `${faDigits(a.acceptedMilestones)} از ${faDigits(a.milestones.length)}` : "نقطه عطفی نیست"}
              </span>
              <span>اقدام باز: {faDigits(a.openActions)}</span>
            </div>
            {a.o.outcome && (
              <p className="small">
                <strong>نتیجه مورد انتظار:</strong> {a.o.outcome}
              </p>
            )}
            <p className="small">
              <strong>شاهد:</strong> {a.o.evidence || <Unset text="شاهدی ثبت نشده" />}
            </p>
            {a.projects.length > 0 && (
              <div className="chips">
                {a.projects.map((p) => (
                  <Link key={p.id} href={`/portfolio/${p.id}`} className="chip-proj">
                    {p.title} · {p.status}
                  </Link>
                ))}
              </div>
            )}
            {a.gaps.length > 0 && (
              <ul className="gaps small">
                {a.gaps.map((g) => (
                  <li key={g}>
                    <AlertTriangle size={12} /> {g}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
      <Section title="پروژه‌های فعال بدون هدف" count={st.unaligned.length} empty="همه پروژه‌های فعال به هدفی وصل‌اند.">
        {st.unaligned.map((p) => (
          <div key={p.id} className="rec-row">
            <Link className="grow" href={`/portfolio/${p.id}`}>
              {p.title}
            </Link>
            <span className="muted small">{p.type || "نوع نامعلوم"}</span>
          </div>
        ))}
      </Section>
    </div>
  );
}
