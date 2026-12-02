"use client";
import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, List, Columns3, CalendarDays, GanttChart } from "lucide-react";
import { useStore } from "./store";
import { Button } from "./ui";
import { EntityList } from "./EntityList";
import { TASK_STATUS } from "@/lib/schema";
import { isOverdue } from "@/lib/calc";
import { JALALI_MONTHS, WEEKDAYS_SHORT, addDaysIso, diffDays, isoToJalali, jalaliMonthLength, jalaliToIso, jalaliWeekday, todayIso } from "@/lib/jalali";
import { faDigits, fmtDate } from "@/lib/format";
import type { Rec } from "@/lib/types";
import { DueText } from "./display";
import { BlockTaskDialog } from "./Workflows";

type View = "list" | "kanban" | "calendar" | "timeline";

/** فهرست، کانبان، تقویم و زمان‌بندی همه از یک داده مشترک تغذیه می‌شوند */
export function TaskViews({ projectId }: { projectId?: string }) {
  const [view, setView] = useState<View>("list");
  const icons = { list: List, kanban: Columns3, calendar: CalendarDays, timeline: GanttChart };
  return (
    <>
      <div className="row gap wrap" style={{ marginBottom: 10 }}>
        {(["list", "kanban", "calendar", "timeline"] as View[]).map((v) => {
          const Icon = icons[v];
          return (
            <Button key={v} size="sm" variant={view === v ? "primary" : "default"} onClick={() => setView(v)}>
              <Icon size={14} /> {{ list: "فهرست", kanban: "کانبان", calendar: "تقویم", timeline: "زمان‌بندی" }[v]}
            </Button>
          );
        })}
      </div>
      {view === "list" && <EntityList collection="tasks" projectId={projectId} />}
      {view === "kanban" && <Kanban projectId={projectId} />}
      {view === "calendar" && <MonthCalendar projectId={projectId} />}
      {view === "timeline" && <Timeline projectId={projectId} />}
    </>
  );
}

function useTasks(projectId?: string) {
  const { recs } = useStore();
  return recs("tasks").filter((t) => !projectId || t.projectId === projectId);
}

function Kanban({ projectId }: { projectId?: string }) {
  const { run, openRecord } = useStore();
  const tasks = useTasks(projectId);
  const [over, setOver] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [blocking, setBlocking] = useState<Rec | null>(null);
  const cols = TASK_STATUS.filter((s) => showDone || !["انجام‌شده", "لغوشده"].includes(s));
  return (
    <>
      <label className="check small" style={{ marginBottom: 8 }}>
        <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> نمایش انجام‌شده و لغوشده
      </label>
      <div className="kanban">
        {cols.map((s) => {
          const list = tasks.filter((t) => (t.status || "آماده‌سازی") === s);
          return (
            <div
              key={s}
              className={`kan-col ${over === s ? "over" : ""}`}
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes("application/x-vetbi-task")) {
                  e.preventDefault();
                  setOver(s);
                }
              }}
              onDragLeave={() => setOver(null)}
              onDrop={async (e) => {
                e.preventDefault();
                e.stopPropagation();
                setOver(null);
                const id = e.dataTransfer.getData("application/x-vetbi-task");
                const t = tasks.find((x) => x.id === id);
                if (t && t.status !== s && s === "مسدود") setBlocking(t);
                else if (t && t.status !== s) await run({ type: "update", collection: "tasks", id: t.id, baseVersion: t.version, patch: { status: s } }, { okText: `وضعیت ${t.id}: ${s}` });
              }}
            >
              <h4>
                {s} <span className="muted">{faDigits(list.length)}</span>
              </h4>
              {list.map((t) => (
                <div
                  key={t.id}
                  className={`kan-card ${isOverdue(t.due, t.status) ? "late" : ""}`}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("application/x-vetbi-task", t.id)}
                  onClick={() => openRecord("tasks", t.id)}
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && openRecord("tasks", t.id)}
                >
                  {t.title}
                  <div className="meta">
                    <span>{t.owner || "مسئول تعیین نشده"}</span>
                    <DueText due={t.due} status={t.status} />
                  </div>
                  {t.side === "مشتری" && <div className="meta">طرف اقدام: مشتری</div>}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {blocking && <BlockTaskDialog task={blocking} onClose={() => setBlocking(null)} />}
    </>
  );
}

function MonthCalendar({ projectId }: { projectId?: string }) {
  const { openRecord } = useStore();
  const tasks = useTasks(projectId);
  const t0 = isoToJalali(todayIso());
  const [m, setM] = useState({ jy: t0.jy, jm: t0.jm });
  const days = jalaliMonthLength(m.jy, m.jm);
  const first = jalaliWeekday(jalaliToIso(m.jy, m.jm, 1));
  const today = todayIso();
  const byDay = useMemo(() => {
    const map: Record<string, Rec[]> = {};
    for (const t of tasks) if (t.due) (map[t.due] ||= []).push(t);
    return map;
  }, [tasks]);
  const undated = tasks.filter((t) => !t.due && !["انجام‌شده", "لغوشده"].includes(t.status)).length;
  const move = (d: number) =>
    setM((v) => {
      let jm = v.jm + d,
        jy = v.jy;
      if (jm < 1) (jm = 12), (jy -= 1);
      if (jm > 12) (jm = 1), (jy += 1);
      return { jy, jm };
    });
  return (
    <>
      <div className="row gap" style={{ marginBottom: 8 }}>
        <button className="icon-btn" onClick={() => move(-1)} aria-label="ماه قبل">
          <ChevronRight size={18} />
        </button>
        <strong>
          {JALALI_MONTHS[m.jm - 1]} {faDigits(m.jy)}
        </strong>
        <button className="icon-btn" onClick={() => move(1)} aria-label="ماه بعد">
          <ChevronLeft size={18} />
        </button>
        <Button size="sm" variant="ghost" onClick={() => setM({ jy: t0.jy, jm: t0.jm })}>
          امروز
        </Button>
        <span className="spacer" />
        {undated > 0 && <span className="muted small">{faDigits(undated)} کار باز بدون موعد در تقویم نیست</span>}
      </div>
      <div className="calendar">
        {WEEKDAYS_SHORT.map((w) => (
          <div key={w} className="wd">
            {w}
          </div>
        ))}
        {Array.from({ length: first }).map((_, i) => (
          <div key={"e" + i} className="day" />
        ))}
        {Array.from({ length: days }).map((_, i) => {
          const iso = jalaliToIso(m.jy, m.jm, i + 1);
          return (
            <div key={iso} className={`day ${iso === today ? "today" : ""}`}>
              <span className="n">{faDigits(i + 1)}</span>
              {(byDay[iso] || []).map((t) => (
                <button
                  key={t.id}
                  className={`cal-task ${t.status === "انجام‌شده" ? "done" : isOverdue(t.due, t.status) ? "late" : ""}`}
                  onClick={() => openRecord("tasks", t.id)}
                  title={`${t.title} — ${t.owner || "مسئول تعیین نشده"} — ${t.status}`}
                >
                  {t.title}
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </>
  );
}

function Timeline({ projectId }: { projectId?: string }) {
  const { openRecord } = useStore();
  const tasks = useTasks(projectId)
    .filter((t) => t.due && t.status !== "لغوشده")
    .sort((a, b) => a.due.localeCompare(b.due));
  const today = todayIso();
  if (!tasks.length) return <p className="muted">کاری با موعد ثبت نشده است.</p>;
  const starts = tasks.map((t) => t.createdAt.slice(0, 10));
  let min = [...starts, today].sort()[0];
  let max = [...tasks.map((t) => t.due), ...tasks.map((t) => t.dueBaseline || t.due), today].sort().reverse()[0];
  min = addDaysIso(min, -3);
  max = addDaysIso(max, 5);
  const span = Math.max(1, diffDays(max, min));
  const pos = (iso: string) => (diffDays(iso, min) / span) * 100;
  return (
    <>
      <p className="muted small">
        نوار: از ثبت کار تا موعد جاری. خط زیر نوار: موعد مبنا. خط قرمز: امروز ({fmtDate(today)}). بازه {fmtDate(min)} تا {fmtDate(max)}.
      </p>
      <div className="gantt">
        {tasks.map((t) => {
          const s = t.createdAt.slice(0, 10) < t.due ? t.createdAt.slice(0, 10) : t.due;
          const late = isOverdue(t.due, t.status);
          return (
            <div key={t.id} className="gantt-row">
              <button className="name rec-link" onClick={() => openRecord("tasks", t.id)} title={t.title}>
                {t.id} — {t.title}
              </button>
              <div className="gantt-track">
                <div className="gantt-today" style={{ insetInlineStart: `${pos(today)}%` }} />
                <div
                  className="gantt-bar"
                  style={{
                    insetInlineStart: `${pos(s)}%`,
                    width: `${Math.max(1, pos(t.due) - pos(s))}%`,
                    background: t.status === "انجام‌شده" ? "var(--ok)" : late ? "var(--bad)" : t.status === "مسدود" ? "var(--warn)" : undefined,
                  }}
                  title={`${t.status} · موعد ${fmtDate(t.due)}`}
                />
                {t.dueBaseline && t.dueBaseline !== t.due && (
                  <div
                    className="gantt-base"
                    style={{ insetInlineStart: `${pos(s)}%`, width: `${Math.max(1, pos(t.dueBaseline) - pos(s))}%` }}
                    title={`موعد مبنا ${fmtDate(t.dueBaseline)}`}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}


