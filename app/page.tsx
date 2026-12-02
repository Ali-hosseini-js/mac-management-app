"use client";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/store";
import { Badge, Button, Card, Empty, PageHead } from "@/components/ui";
import { computeAlerts, type AlertItem } from "@/lib/alerts";
import { fmtDate, fmtDateTime, fmtMoney, faDigits, type Currency } from "@/lib/format";
import { todayIso } from "@/lib/jalali";
import { ENTITIES, type CollectionKey } from "@/lib/schema";
import { recTitle, usePeople } from "@/components/inputs";
import { DueText, RecLink } from "@/components/display";
import { invoiceBalance } from "@/lib/calc";
import { DecideButtons, ResolveBlockerButton } from "@/components/Decide";
import { ManagerOverview } from "@/components/ManagerOverview";

// مرحله ۴: ده کارت به هفت؛ سلامت پروژه‌ها در جدول «پروژه‌های فعال» بالای صفحه است
type CardKey = "decisions" | "overdue" | "blockers" | "waitingCustomer" | "money" | "ready" | "incomplete";

const CARDS: { key: CardKey; label: string; tone?: "bad" | "warn"; desc: string }[] = [
  { key: "decisions", label: "نیازمند تصمیم من", tone: "warn", desc: "درخواست‌های تأیید، تغییرهای در انتظار، تصمیم‌های پیشنهادی و مطالبه‌های آماده بررسی" },
  { key: "overdue", label: "عقب‌افتاده و امروز", tone: "bad", desc: "کارهای باز با موعد گذشته (با مسئول و علت تأخیر) و کارهای موعد امروز" },
  { key: "blockers", label: "مانع‌های باز", tone: "bad", desc: "مانع‌هایی که کار را متوقف کرده‌اند، با مالک، مدت و کارهای متوقف" },
  { key: "waitingCustomer", label: "منتظر مشتری", tone: "warn", desc: "پاسخ، نمونه داده، مجوز یا پذیرش" },
  { key: "money", label: "پول: معوق و نزدیک", tone: "bad", desc: "صورتحساب‌های سررسیدگذشته، و تعهد، تمدید، قسط و سررسید ۱۴ روز آینده" },
  { key: "ready", label: "خروجی‌های آماده بررسی", desc: "انجام‌شده توسط تیم و هنوز پذیرفته‌نشده" },
  { key: "incomplete", label: "اطلاعات ناقص یا قدیمی", desc: "مواردی که مانع قضاوت درباره سلامت پروژه‌اند" },
];
/** کارت‌های قدیمی که ادغام شده‌اند (برای انتخاب ذخیره‌شده در مرورگر) */
const MERGED: Record<string, CardKey> = { today: "overdue", receivables: "money", upcoming: "money", attention: "decisions" };

function load(key: string, def: string) {
  try {
    return localStorage.getItem(key) ?? def;
  } catch {
    return def;
  }
}
function save(key: string, v: string) {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* بدون ذخیره محلی هم کار می‌کند */
  }
}

export default function Dashboard() {
  const { db, demo, recs, run, settings, openRecord } = useStore();
  const router = useRouter();
  const people = usePeople();
  const [projectId, setProjectId] = useState("");
  const [owner, setOwner] = useState("");
  const [sel, setSel] = useState<CardKey>("decisions");
  useEffect(() => {
    setProjectId(load("dash.project", ""));
    setOwner(load("dash.owner", ""));
    const saved = load("dash.card", "decisions");
    setSel((MERGED[saved] || (CARDS.some((c) => c.key === saved) ? saved : "decisions")) as CardKey);
  }, []);
  const a = useMemo(() => (db ? computeAlerts(db, demo, { projectId: projectId || undefined, owner: owner || undefined }) : null), [db, demo, projectId, owner]);
  if (!db || !a) return null;
  const projects = recs("projects");
  const isEmpty = !projects.length && !recs("clients").length;

  const open = (x: AlertItem) => (x.collection === "projects" ? router.push(`/projects/${x.rec.id}`) : openRecord(x.collection as CollectionKey, x.rec.id));
  const lists: Record<CardKey, AlertItem[]> = {
    decisions: a.decisions,
    overdue: [...a.overdue, ...a.today.map((x) => ({ ...x, note: "موعد امروز" }))],
    blockers: a.blockers,
    waitingCustomer: a.waitingCustomer,
    money: [...a.receivables, ...a.upcoming],
    ready: a.ready,
    incomplete: a.incomplete,
  };
  const list = lists[sel];

  return (
    <>
      <PageHead
        title="اتاق فرمان من"
        desc={
          <span className="report-stamp">
            تاریخ برش: {fmtDate(todayIso(), { long: true })} · آخرین به‌روزرسانی داده: {fmtDateTime(db.updatedAt)}
          </span>
        }
        actions={
          <>
            <select
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                save("dash.project", e.target.value);
              }}
              aria-label="فیلتر پروژه"
            >
              <option value="">همه پروژه‌ها</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} — {p.title}
                </option>
              ))}
            </select>
            <select
              value={owner}
              onChange={(e) => {
                setOwner(e.target.value);
                save("dash.owner", e.target.value);
              }}
              aria-label="فیلتر مسئول"
            >
              <option value="">همه مسئولان</option>
              {people.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </>
        }
      />

      {isEmpty && (
        <Card title="شروع کار" className="mb">
          <ol className="start-steps">
            <li>
              در <Link href="/settings">تنظیمات</Link> نام خود و اعضای تیم را ثبت کنید.
            </li>
            <li>
              اولین <Link href="/projects?tab=clients">مجموعه / فرصت همکاری</Link> را بسازید؛ فقط نام اجباری است.
            </li>
            <li>از کارت مجموعه، «تبدیل به پروژه» را بزنید؛ سوابق بدون ورود دوباره منتقل می‌شوند.</li>
            <li>فایل‌ها را از Finder روی برنامه بکشید تا در پوشه پروژه ذخیره شوند.</li>
          </ol>
          <Button onClick={() => run({ type: "settings", patch: { mode: "demo" } })}>دیدن نمونه نمایشی (پیگیر، رویان و یک پروژه فرضی)</Button>
        </Card>
      )}

      {!isEmpty && <ManagerOverview projectId={projectId || undefined} owner={owner || undefined} />}

      <div className="stat-row">
        {CARDS.map((c) => {
          const n = lists[c.key].length;
          return (
            <button
              key={c.key}
              className={`stat ${n && c.tone ? c.tone : ""} ${sel === c.key ? "active" : ""}`}
              onClick={() => {
                setSel(c.key);
                save("dash.card", c.key);
              }}
              title={c.desc}
              aria-pressed={sel === c.key}
            >
              <span className="label">{c.label}</span>
              <span className="value">{faDigits(n)}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-2">
        <Card title={CARDS.find((c) => c.key === sel)!.label}>
          <p className="muted small" style={{ marginTop: -6 }}>{CARDS.find((c) => c.key === sel)!.desc}</p>
          {list.length === 0 ? (
            <Empty text="موردی نیست." />
          ) : (
            <ul className="alert-list">
              {list.map((x, i) => (
                <li key={x.collection + x.rec.id + i}>
                  <span className="tag">{ENTITIES[x.collection as CollectionKey].single}</span>
                  <div className="t">
                    <button className="rec-link" onClick={() => open(x)}>
                      {recTitle(x.collection as CollectionKey, x.rec)}
                    </button>
                    <div className="muted small row gap wrap">
                      <span className="mono">{x.rec.id}</span>
                      {x.rec.projectId && <RecLink collection="projects" id={x.rec.projectId} short />}
                      {x.collection === "tasks" && (
                        <>
                          <DueText due={x.rec.due} status={x.rec.status} />
                          <span>{x.rec.owner || "مسئول تعیین نشده"}</span>
                        </>
                      )}
                      {x.collection === "invoices" && (
                        <span className="num">مانده {fmtMoney(invoiceBalance(db, x.rec), x.rec.currency as Currency, settings?.irrUnit)}</span>
                      )}
                      {x.note && <span>{x.note}</span>}
                    </div>
                    {sel === "decisions" && <DecideButtons collection={x.collection as CollectionKey} rec={x.rec} />}
                    {sel === "blockers" && x.collection === "risks" && <ResolveBlockerButton rec={x.rec} />}
                  </div>
                  {x.rec.status && <Badge value={x.rec.status} />}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="تغییرات مهم از گزارش قبل"
          action={
            <Button size="sm" variant="ghost" onClick={() => run({ type: "settings", patch: { lastReportAt: new Date().toISOString() } }, { okText: "نقطه گزارش جدید ثبت شد" })}>
              علامت «دیده شد»
            </Button>
          }
        >
          <p className="muted small">
            از {settings?.lastReportAt ? fmtDateTime(settings.lastReportAt) : "هفت روز گذشته"} تاکنون: ایجاد رکورد، عبور مرحله، ابطال و بایگانی.
          </p>
          {a.changes.length === 0 ? (
            <Empty text="تغییر مهمی ثبت نشده." />
          ) : (
            <ul className="alert-list">
              {a.changes.map((e) => (
                <li key={e.id}>
                  <div className="t">
                    {e.recordId && e.collection !== "settings" && e.collection !== "system" ? (
                      <button
                        className="rec-link"
                        onClick={() => (e.collection === "projects" ? router.push(`/projects/${e.recordId}`) : openRecord(e.collection as CollectionKey, e.recordId!))}
                      >
                        {e.summary}
                      </button>
                    ) : (
                      e.summary
                    )}
                    <div className="muted small">
                      {fmtDateTime(e.at)} · {e.by}
                      {e.reason ? ` · دلیل: ${e.reason}` : ""}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
