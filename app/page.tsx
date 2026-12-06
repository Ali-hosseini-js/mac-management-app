"use client";
import React, { useMemo } from "react";
import Link from "next/link";
import { Eye, Zap } from "lucide-react";
import { useStore } from "@/components/store";
import { commandCenter } from "@/lib/analytics";
import { fmtDate, fmtDateTime, faDigits } from "@/lib/format";
import { todayIso } from "@/lib/jalali";
import { ActionRow, Metric, RecRow, Section, fmtDays, ProjectChip } from "@/components/Blocks";
import { Badge, Button, PageHead } from "@/components/ui";
import { openCapture } from "@/components/Capture";

export default function CommandCenterPage() {
  const { db, run, settings, openRecord } = useStore();
  const today = todayIso();
  const cc = useMemo(() => (db ? commandCenter(db, today) : null), [db, today]);
  if (!db || !cc) return null;
  const nothing = !cc.projects.length && !cc.priorities.length && !cc.overdue.length && !cc.decisions.length;
  return (
    <div className="page">
      <PageHead
        title="اتاق فرمان"
        desc={
          <>
            {fmtDate(today, { long: true })} · آخرین بازبینی: {settings?.lastReviewAt ? fmtDateTime(settings.lastReviewAt) : "هنوز ثبت نشده"} · همه موارد از رکوردهای ثبت‌شده محاسبه می‌شوند.
          </>
        }
        actions={
          <Button variant="primary" onClick={() => run({ type: "markReviewed" }, { okText: "بازبینی ثبت شد؛ تغییرات بعدی از همین لحظه شمرده می‌شوند" })} data-testid="mark-reviewed">
            <Eye size={15} /> بازبینی انجام شد
          </Button>
        }
      />
      {nothing && (
        <div className="card onboarding">
          <h3>شروع با یک جمله</h3>
          <p>اولین طرح، اقدام یا گزارش را با «ثبت سریع» وارد کنید. فقط عنوان کافی است؛ بقیه را SNP از متن پیشنهاد می‌دهد و شما تأیید می‌کنید.</p>
          <Button variant="primary" onClick={() => openCapture()}>
            <Zap size={15} /> ثبت سریع
          </Button>
        </div>
      )}
      <div className="metrics">
        <Metric label="عقب‌افتاده" value={cc.overdue.length} rule="اقدام، نقطه عطف، تصمیم یا موعد مالی باز که موعد ثبت‌شده‌اش گذشته" href="#overdue" tone={cc.overdue.length ? "bad" : "ok"} />
        <Metric label="تصمیم لازم" value={cc.decisions.length} rule="تصمیم‌های «پیشنهاد»، «در انتظار تصمیم» یا «نیازمند اصلاح»" href="#decisions" />
        <Metric label="منتظر دیگران" value={cc.waiting.length} rule="اقدام‌های منتظر، نقاط عطف منتظر پذیرش و موانع باز" href="#waiting" />
        <Metric label="مانع باز" value={cc.blockers.length} rule="ریسک‌های نوع «مانع» که بسته نشده‌اند" href="#blockers" tone={cc.blockers.length ? "bad" : "ok"} />
        <Metric label="پروژه راکد" value={cc.stale.length} rule={`پروژه فعال بدون رویداد مهم یا تغییر وضعیت/مرحله/موعد در ${faDigits(settings?.staleDays || 14)} روز گذشته`} href="#stale" />
        <Metric label="موعد مالی ۱۴ روز" value={cc.finance.length} rule="سررسید صورتحساب با مانده، مطالبه، تعهد پرداخت، تمدید و پایان قرارداد" href="#finance" />
        <Metric label="تغییر از بازبینی" value={cc.changes.total} rule="رویدادهای ثبت‌شده در سوابق پس از آخرین «بازبینی انجام شد»" href="#changes" tone="muted" />
      </div>

      <div className="grid grid-2 cc-grid">
        <Section title="اولویت‌های امروز" count={cc.priorities.length} empty="اولویت فوری ثبت‌شده‌ای نیست." id="priorities">
          {cc.priorities.map((p) =>
            p.collection === "actions" ? <ActionRow key={p.rec.id} a={p.rec} why={p.why} /> : <RecRow key={p.rec.id} collection={p.collection} r={p.rec} label={p.label} extra={<span className="why small">{p.why}</span>} date={p.rec.neededBy || p.rec.due} />,
          )}
        </Section>

        <Section title="تغییرات از آخرین بازبینی" count={cc.changes.total} empty="از آخرین بازبینی تغییری ثبت نشده." id="changes">
          {cc.changes.groups.map((g) => (
            <details key={g.projectId || "company"} className="change-group" open={cc.changes.groups.length <= 3}>
              <summary>
                {g.projectId ? <ProjectChip id={g.projectId} /> : <span className="chip-proj company">سطح شرکت</span>} <span className="muted small">{faDigits(g.events.length)} تغییر</span>
              </summary>
              <ul className="change-lines small">
                {g.lines.slice(0, 15).map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
                {g.lines.length > 15 && <li className="muted">و {faDigits(g.lines.length - 15)} مورد دیگر</li>}
              </ul>
            </details>
          ))}
        </Section>

        <Section title="عقب‌افتاده‌ها" count={cc.overdue.length} id="overdue" tone={cc.overdue.length ? "bad" : undefined} empty="چیزی از موعدش عقب نیست.">
          {cc.overdue.map((o) =>
            o.collection === "actions" ? <ActionRow key={o.rec.id} a={o.rec} /> : <RecRow key={o.collection + o.rec.id} collection={o.collection} r={o.rec} label={o.label} date={o.date} extra={<Badge value={o.kind} tone="muted" />} />,
          )}
        </Section>

        <Section title="تصمیم‌های لازم" count={cc.decisions.length} id="decisions" empty="تصمیمی منتظر شما نیست.">
          {cc.decisions.map((d) => (
            <div key={d.id} className="rec-row" role="button" tabIndex={0} onClick={() => openRecord("decisions", d.id)}>
              <span className="tag">{d.kind || "تصمیم"}</span>
              <span className="grow">{d.subject}</span>
              <Badge value={d.status} />
              <ProjectChip id={d.projectId} />
              <span className={`small ${d.neededBy && d.neededBy < today ? "late" : ""}`}>{d.neededBy ? `تا ${fmtDate(d.neededBy)}` : "بدون مهلت"}</span>
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  run({ type: "decide", id: d.id, baseVersion: d.version, status: "مصوب" }, { okText: "تصویب شد" });
                }}
              >
                تصویب
              </Button>
            </div>
          ))}
        </Section>

        <Section title="منتظر چه کسی" count={cc.waiting.length} id="waiting" empty="منتظر کسی نیستیم.">
          {cc.waiting.map((w) => (
            <RecRow
              key={w.collection + w.rec.id}
              collection={w.collection}
              r={w.rec}
              label={w.rec.title || w.rec.description}
              extra={
                <span className="small waiting-party" title={w.rule}>
                  <strong>{w.party}</strong> · {fmtDays(w.days)}
                </span>
              }
            />
          ))}
        </Section>

        <Section title="موانع باز" count={cc.blockers.length} id="blockers" tone={cc.blockers.length ? "bad" : undefined} empty="مانع بازی ثبت نشده.">
          {cc.blockers.map((k) => (
            <RecRow key={k.id} collection="risks" r={k} label={k.description} extra={<span className="small">{k.owner || "مالک نامعلوم"} · {(k.blockedActions || []).length ? `${faDigits(k.blockedActions.length)} اقدام متوقف` : "بدون اقدام متوقف"}</span>} date={k.startedAt} />
          ))}
        </Section>

        <Section title="گزارش‌های انجام، منتظر تأیید شما" count={cc.reported.length} empty="گزارش انجامِ تأییدنشده‌ای نیست.">
          {cc.reported.map((a) => (
            <ActionRow key={a.id} a={a} />
          ))}
        </Section>

        <Section title="پروژه‌های راکد" count={cc.stale.length} id="stale" empty="همه پروژه‌های فعال اخیراً تغییر معنادار داشته‌اند.">
          {cc.stale.map((s) => (
            <div key={s.p.id} className="rec-row">
              <Link className="grow" href={`/portfolio/${s.p.id}`}>
                {s.p.title}
              </Link>
              <span className="small muted" title={s.freshness.rule}>
                {s.freshness.last ? `آخرین تغییر معنادار ${fmtDate(s.freshness.last)} (${faDigits(s.freshness.days!)} روز)` : "هیچ رویداد یا تغییر معناداری"}
              </span>
            </div>
          ))}
        </Section>

        <Section title="موعدهای مالی (۱۴ روز آینده و گذشته)" count={cc.finance.length} id="finance" empty="موعد مالی نزدیکی نیست.">
          {cc.finance.map((f) => (
            <RecRow key={f.collection + f.rec.id + f.label} collection={f.collection} r={f.rec} label={f.label} date={f.date} extra={<Badge value={f.kind} tone="muted" />} />
          ))}
        </Section>

        <Section title="پیش رو (۷ روز)" count={cc.upcoming.length} empty="موعدی در هفت روز آینده نیست.">
          {cc.upcoming.map((u) => (u.collection === "actions" ? <ActionRow key={u.rec.id} a={u.rec} /> : <RecRow key={u.collection + u.rec.id} collection={u.collection} r={u.rec} label={u.label} date={u.date} />))}
        </Section>

        <Section title="جلسات پیش رو" count={cc.meetings.length} empty="جلسه‌ای در هفت روز آینده ثبت نشده.">
          {cc.meetings.map((m) => (
            <RecRow key={m.id} collection="events" r={m} date={m.eventDate} />
          ))}
        </Section>

        <Section title="اقدام‌های بدون مسئول" count={cc.unknownOwner.length} empty="همه اقدام‌های باز مسئول دارند.">
          {cc.unknownOwner.slice(0, 15).map((a) => (
            <ActionRow key={a.id} a={a} />
          ))}
        </Section>
      </div>
    </div>
  );
}
