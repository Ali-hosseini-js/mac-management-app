"use client";
// مرحله ۴ — «کارهای من»: همه موارد باز یک نفر در یک صفحه. این یک نما است، نه کنترل دسترسی.
import React, { useEffect, useMemo, useState } from "react";
import { Check, OctagonAlert } from "lucide-react";
import { useStore } from "@/components/store";
import { Badge, Button, Card, Empty, PageHead } from "@/components/ui";
import { DueText, RecLink } from "@/components/display";
import { usePeople } from "@/components/inputs";
import { DecideButtons, ResolveBlockerButton } from "@/components/Decide";
import { BlockTaskDialog } from "@/components/Workflows";
import { ManagerOverview } from "@/components/ManagerOverview";
import { computeAlerts } from "@/lib/alerts";
import { live } from "@/lib/calc";
import { TASK_OPEN, type CollectionKey } from "@/lib/schema";
import { diffDays, todayIso } from "@/lib/jalali";
import { faDigits } from "@/lib/format";
import type { Rec } from "@/lib/types";

const KEY = "my.person";

type Group = { key: string; label: string; tone?: "bad" | "warn"; items: Rec[] };

export default function MyWorkPage() {
  const { db, demo, settings } = useStore();
  const people = usePeople();
  const [person, setPerson] = useState("");
  useEffect(() => {
    let saved = "";
    try {
      saved = localStorage.getItem(KEY) || "";
    } catch {
      /* */
    }
    setPerson(saved || settings?.userName || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.userName]);

  const today = todayIso();
  const data = useMemo(() => {
    if (!db || !person) return null;
    const mine = (r: Rec) => live(r) && r.demo === demo;
    const tasks = db.data.tasks
      .filter((t) => mine(t) && t.owner === person && TASK_OPEN.includes(t.status || "آماده‌سازی"))
      .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
    const late = tasks.filter((t) => t.due && diffDays(today, t.due) > 0);
    const todays = tasks.filter((t) => t.due === today);
    const week = tasks.filter((t) => t.due && diffDays(t.due, today) > 0 && diffDays(t.due, today) <= 7);
    const later = tasks.filter((t) => t.due && diffDays(t.due, today) > 7);
    const undated = tasks.filter((t) => !t.due);
    const groups: Group[] = [
      { key: "late", label: "عقب‌افتاده", tone: "bad", items: late },
      { key: "today", label: "امروز", tone: "warn", items: todays },
      { key: "week", label: "این هفته", items: week },
      { key: "later", label: "بعد", items: later },
      { key: "undated", label: "بدون موعد", items: undated },
    ];
    const reviews = db.data.tasks.filter((t) => mine(t) && t.reviewer === person && t.owner !== person && t.status === "در بررسی");
    const decisions = computeAlerts(db, demo, { owner: person }).decisions;
    const risks = db.data.risks.filter((k) => mine(k) && k.owner === person && k.status !== "بسته").sort((a, b) => (a.kind === "مانع" ? -1 : 1) - (b.kind === "مانع" ? -1 : 1));
    const tickets = db.data.tickets.filter((x) => mine(x) && x.owner === person && !["حل‌شده", "بسته"].includes(x.status));
    const manages = db.data.projects.some((p) => mine(p) && p.manager === person && !["لغوشده", "مختومه"].includes(p.status));
    return { groups, total: tasks.length, late: late.length, reviews, decisions, risks, tickets, manages };
  }, [db, demo, person, today]);

  if (!db) return null;
  const options = [...new Set([settings?.userName, ...people].filter(Boolean) as string[])];

  return (
    <>
      <PageHead
        title="کارهای من"
        desc="همه موارد باز یک نفر، از همه پروژه‌ها، در یک صفحه. این صفحه فقط نما است و دسترسی کسی را محدود نمی‌کند."
        actions={
          <select
            value={person}
            onChange={(e) => {
              setPerson(e.target.value);
              try {
                localStorage.setItem(KEY, e.target.value);
              } catch {
                /* */
              }
            }}
            aria-label="فرد"
          >
            {options.map((p) => (
              <option key={p} value={p}>
                {p}
                {p === settings?.userName ? " (کاربر این لپ‌تاپ)" : ""}
              </option>
            ))}
          </select>
        }
      />
      {!data ? (
        <Empty text="نام کاربر را در تنظیمات ثبت کنید." />
      ) : (
        <>
          <div className="stat-row">
            <div className={`stat ${data.late ? "bad" : ""}`}>
              <span className="label">کار باز</span>
              <span className="value">{faDigits(data.total)}</span>
            </div>
            <div className={`stat ${data.late ? "bad" : ""}`}>
              <span className="label">عقب‌افتاده</span>
              <span className="value">{faDigits(data.late)}</span>
            </div>
            <div className={`stat ${data.decisions.length ? "warn" : ""}`}>
              <span className="label">منتظر تصمیم من</span>
              <span className="value">{faDigits(data.decisions.length)}</span>
            </div>
            <div className={`stat ${data.risks.length ? "warn" : ""}`}>
              <span className="label">مانع و ریسک</span>
              <span className="value">{faDigits(data.risks.length)}</span>
            </div>
            <div className="stat">
              <span className="label">بازبینی و تیکت</span>
              <span className="value">{faDigits(data.reviews.length + data.tickets.length)}</span>
            </div>
          </div>

          <div className="grid grid-2">
            <Card title="کارهای من">
              {data.total === 0 ? (
                <Empty text="کار بازی به این نام ثبت نشده." />
              ) : (
                data.groups
                  .filter((g) => g.items.length)
                  .map((g) => (
                    <div key={g.key} className="my-group">
                      <h4>
                        <Badge value={g.label} tone={g.tone || "muted"} /> <span className="muted small">{faDigits(g.items.length)}</span>
                      </h4>
                      <ul className="alert-list">
                        {g.items.map((t) => (
                          <TaskRow key={t.id} t={t} />
                        ))}
                      </ul>
                    </div>
                  ))
              )}
            </Card>

            <div className="stack">
              <Card title="منتظر تصمیم من">
                {data.decisions.length === 0 ? (
                  <Empty text="موردی منتظر تصمیم شما نیست." />
                ) : (
                  <ul className="alert-list">
                    {data.decisions.map((x) => (
                      <li key={x.collection + x.rec.id}>
                        <div className="t">
                          <RecLink collection={x.collection as CollectionKey} id={x.rec.id} />
                          <div className="muted small row gap wrap">
                            {x.rec.projectId && <RecLink collection="projects" id={x.rec.projectId} short />}
                            {x.note && <span>{x.note}</span>}
                          </div>
                          <DecideButtons collection={x.collection as CollectionKey} rec={x.rec} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card title="مانع‌ها و ریسک‌های من">
                {data.risks.length === 0 ? (
                  <Empty text="مانع یا ریسک بازی به این نام نیست." />
                ) : (
                  <ul className="alert-list">
                    {data.risks.map((k) => (
                      <li key={k.id}>
                        <div className="t">
                          <RecLink collection="risks" id={k.id} />
                          <div className="muted small row gap wrap">
                            <span>{k.kind}</span>
                            {k.projectId && <RecLink collection="projects" id={k.projectId} short />}
                            {k.kind === "مانع" && <span>{faDigits(Math.max(0, diffDays(today, (k.startedAt || k.createdAt).slice(0, 10))))} روز</span>}
                            {k.due && <DueText due={k.due} status={k.status} />}
                          </div>
                          {k.kind === "مانع" && <ResolveBlockerButton rec={k} />}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              {(data.reviews.length > 0 || data.tickets.length > 0) && (
                <Card title="بازبینی و تیکت">
                  <ul className="alert-list">
                    {data.reviews.map((t) => (
                      <li key={t.id}>
                        <span className="tag">بازبینی</span>
                        <div className="t">
                          <RecLink collection="tasks" id={t.id} />
                          <div className="muted small">مسئول: {t.owner || "تعیین نشده"}</div>
                        </div>
                      </li>
                    ))}
                    {data.tickets.map((x) => (
                      <li key={x.id}>
                        <span className="tag">تیکت</span>
                        <div className="t">
                          <RecLink collection="tickets" id={x.id} />
                          <div className="muted small row gap wrap">
                            {x.severity && <span>شدت: {x.severity}</span>}
                            <span>
                              پاسخ: <DueText due={x.responseDue} status={x.status} />
                            </span>
                          </div>
                        </div>
                        {x.status && <Badge value={x.status} />}
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          </div>

          {data.manages && (
            <>
              <div style={{ height: 14 }} />
              <ManagerOverview owner={person} />
            </>
          )}
        </>
      )}
    </>
  );
}

function TaskRow({ t }: { t: Rec }) {
  const { run } = useStore();
  const [blocking, setBlocking] = useState(false);
  return (
    <li>
      <div className="t">
        <RecLink collection="tasks" id={t.id} />
        <div className="muted small row gap wrap">
          {t.projectId && <RecLink collection="projects" id={t.projectId} short />}
          <DueText due={t.due} status={t.status} />
          {t.side === "مشتری" && <span>طرف مشتری</span>}
        </div>
        {t.status !== "مسدود" && (
          <div className="decide-btns">
            <Button
              size="sm"
              className="btn-ok"
              onClick={() => run({ type: "update", collection: "tasks", id: t.id, baseVersion: t.version, patch: { status: "انجام‌شده" } }, { okText: `${t.id} انجام شد` })}
            >
              <Check size={13} /> انجام شد
            </Button>
            <Button size="sm" variant="danger" onClick={() => setBlocking(true)}>
              <OctagonAlert size={13} /> مسدود
            </Button>
          </div>
        )}
      </div>
      {t.status && <Badge value={t.status} />}
      {blocking && <BlockTaskDialog task={t} onClose={() => setBlocking(false)} />}
    </li>
  );
}
