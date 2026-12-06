"use client";
import React, { useMemo, useState } from "react";
import { useStore } from "@/components/store";
import { bucketActions, ownerKind, recs as recsOf, type ActionBuckets } from "@/lib/analytics";
import { todayIso, addDaysIso, isoToJalali, jalaliToIso, jalaliMonthLength, jalaliWeekday, JALALI_MONTHS, WEEKDAYS_SHORT } from "@/lib/jalali";
import { fmtDate, faDigits } from "@/lib/format";
import { ActionRow, QuickAction, Section } from "@/components/Blocks";
import { PageHead, Tabs } from "@/components/ui";
import { ChevronLeft, ChevronRight } from "lucide-react";

type Who = "mine" | "delegated" | "unknown" | "all";

const GROUPS: { key: keyof ActionBuckets; title: string; empty: string; tone?: "bad" | "warn" }[] = [
  { key: "overdue", title: "عقب‌افتاده", empty: "چیزی عقب نیست.", tone: "bad" },
  { key: "today", title: "امروز", empty: "برای امروز چیزی برنامه‌ریزی نشده." },
  { key: "reported", title: "گزارش انجام — منتظر تأیید شما", empty: "گزارشی منتظر تأیید نیست.", tone: "warn" },
  { key: "upcoming", title: "پیش رو (۷ روز)", empty: "موعدی در هفته پیش رو نیست." },
  { key: "waiting", title: "منتظر دیگران", empty: "منتظر کسی نیستید." },
  { key: "blocked", title: "مسدود", empty: "اقدام مسدودی نیست." },
  { key: "unscheduled", title: "بدون زمان‌بندی", empty: "همه اقدام‌ها زمان دارند." },
  { key: "later", title: "بعدتر", empty: "—" },
];

export default function MyDayPage() {
  const { db, settings } = useStore();
  const [who, setWho] = useState<Who>("mine");
  const today = todayIso();
  const all = useMemo(() => (db ? recsOf(db, "actions") : []), [db]);
  const filtered = useMemo(() => (settings ? all.filter((a) => who === "all" || (who === "mine" ? ownerKind(a, settings) !== "delegated" : ownerKind(a, settings) === who)) : []), [all, who, settings]);
  const b = useMemo(() => bucketActions(filtered, today), [filtered, today]);
  const counts = useMemo(() => {
    const c = { mine: 0, delegated: 0, unknown: 0, all: 0 };
    if (!settings) return c;
    for (const a of all) {
      if (!["باز", "در حال انجام", "منتظر دیگران", "مسدود", "گزارش انجام"].includes(a.status)) continue;
      c.all += 1;
      const k = ownerKind(a, settings);
      if (k === "founder") c.mine += 1;
      else if (k === "delegated") c.delegated += 1;
      else c.unknown += 1;
    }
    c.mine += c.unknown;
    return c;
  }, [all, settings]);
  if (!db) return null;
  return (
    <div className="page">
      <PageHead title="برنامه روزانه من" desc={`${fmtDate(today, { long: true })} · اقدام‌های شما جدا از اقدام‌های واگذارشده؛ تکمیل و زمان‌بندی با یک کلیک.`} />
      <Tabs
        tabs={[
          { key: "mine", label: "اقدام‌های من (و بدون مسئول)", count: counts.mine },
          { key: "delegated", label: "واگذارشده", count: counts.delegated },
          { key: "unknown", label: "بدون مسئول", count: counts.unknown },
          { key: "all", label: "همه", count: counts.all },
        ]}
        value={who}
        onChange={setWho}
      />
      <QuickAction extra={who === "mine" && settings ? { owner: settings.userName } : undefined} placeholder={who === "mine" ? "اقدام جدید برای خودم — فقط عنوان، Enter" : "اقدام جدید — فقط عنوان، Enter (مسئول نامعلوم)"} />
      <div className="day-layout">
        <div className="day-lists">
          {GROUPS.map((g) =>
            g.key === "later" && !b.later.length ? null : (
              <Section key={g.key} title={g.title} count={b[g.key].length} empty={g.empty} tone={b[g.key].length ? g.tone : undefined}>
                {b[g.key].map((a) => (
                  <ActionRow key={a.id} a={a} />
                ))}
              </Section>
            ),
          )}
        </div>
        <Calendar actions={filtered} today={today} />
      </div>
    </div>
  );
}

function Calendar({ actions, today }: { actions: ReturnType<typeof recsOf>; today: string }) {
  const { openRecord, recs } = useStore();
  const t = isoToJalali(today);
  const [view, setView] = useState({ jy: t.jy, jm: t.jm });
  const len = jalaliMonthLength(view.jy, view.jm);
  const first = jalaliToIso(view.jy, view.jm, 1);
  const lead = jalaliWeekday(first);
  const byDay = new Map<string, { id: string; title: string; kind: "a" | "m" | "e" }[]>();
  const put = (d: string | undefined, x: { id: string; title: string; kind: "a" | "m" | "e" }) => {
    if (!d) return;
    if (!byDay.has(d)) byDay.set(d, []);
    byDay.get(d)!.push(x);
  };
  for (const a of actions) if (["باز", "در حال انجام", "منتظر دیگران", "مسدود", "گزارش انجام"].includes(a.status)) put(a.due || a.plannedFor, { id: a.id, title: a.title, kind: "a" });
  for (const m of recs("milestones")) if (!["پذیرفته‌شده", "لغوشده", "ردشده"].includes(m.status)) put(m.due, { id: m.id, title: m.title, kind: "m" });
  for (const e of recs("events")) if (e.kind === "جلسه") put(e.eventDate, { id: e.id, title: e.title, kind: "e" });
  const move = (n: number) => setView((v) => {
    let jm = v.jm + n;
    let jy = v.jy;
    if (jm < 1) { jm = 12; jy -= 1; }
    if (jm > 12) { jm = 1; jy += 1; }
    return { jy, jm };
  });
  return (
    <section className="card bcal" aria-label="تقویم">
      <div className="bcal-head">
        <button className="icon-btn" onClick={() => move(-1)} aria-label="ماه قبل">
          <ChevronRight size={16} />
        </button>
        <strong>
          {JALALI_MONTHS[view.jm - 1]} {faDigits(view.jy)}
        </strong>
        <button className="icon-btn" onClick={() => move(1)} aria-label="ماه بعد">
          <ChevronLeft size={16} />
        </button>
      </div>
      <div className="bcal-grid">
        {WEEKDAYS_SHORT.map((w) => (
          <div key={w} className="bcal-wd">
            {w}
          </div>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <div key={`x${i}`} />
        ))}
        {Array.from({ length: len }, (_, i) => {
          const iso = addDaysIso(first, i);
          const items = byDay.get(iso) || [];
          return (
            <div key={iso} className={`bcal-day ${iso === today ? "today" : ""} ${iso < today && items.some((x) => x.kind === "a") ? "has-late" : ""}`}>
              <span className="bcal-num">{faDigits(i + 1)}</span>
              {items.slice(0, 3).map((x) => (
                <button key={x.id} className={`bcal-item k-${x.kind}`} title={x.title} onClick={() => openRecord(x.kind === "a" ? "actions" : x.kind === "m" ? "milestones" : "events", x.id)}>
                  {x.title}
                </button>
              ))}
              {items.length > 3 && <span className="muted small">+{faDigits(items.length - 3)}</span>}
            </div>
          );
        })}
      </div>
      <div className="bcal-foot small muted">
        <span className="k k-a" /> اقدام · <span className="k k-m" /> نقطه عطف · <span className="k k-e" /> جلسه
      </div>
    </section>
  );
}
