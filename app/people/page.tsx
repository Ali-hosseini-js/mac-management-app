"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useStore } from "@/components/store";
import { peopleLoad, recs as recsOf, isOpen } from "@/lib/analytics";
import { fmtDate, faDigits } from "@/lib/format";
import { todayIso } from "@/lib/jalali";
import { Badge, Button, Empty, PageHead, Tabs, Unset } from "@/components/ui";
import { EntityList } from "@/components/EntityList";
import { DueText } from "@/components/display";

type Tab = "people" | "orgs" | "meetings" | "events";

export default function PeoplePage() {
  const { db, openForm, openRecord } = useStore();
  const [tab, setTab] = useState<Tab>("people");
  const today = todayIso();
  const load = useMemo(() => (db ? peopleLoad(db, today) : []), [db, today]);
  if (!db) return null;
  const orgs = recsOf(db, "organizations");
  const acts = recsOf(db, "actions").filter(isOpen);
  const projects = recsOf(db, "projects");
  return (
    <div className="page">
      <PageHead
        title="تیم و ارتباطات"
        desc="افراد، نقش‌ها، سازمان‌ها، فرصت‌ها، جلسات و تعهدات. بار کاری فقط از اقدام‌های ثبت‌شده محاسبه می‌شود؛ رتبه‌بندی عملکرد ساخته نمی‌شود و کسی لازم نیست وارد برنامه شود."
        actions={
          <>
            <Button onClick={() => openForm({ collection: "organizations", quick: true })}>
              <Plus size={14} /> سازمان
            </Button>
            <Button variant="primary" onClick={() => openForm({ collection: "contacts", quick: true })}>
              <Plus size={14} /> فرد
            </Button>
          </>
        }
      />
      <Tabs
        tabs={[
          { key: "people", label: "افراد", count: load.length },
          { key: "orgs", label: "سازمان‌ها و فرصت‌ها", count: orgs.length },
          { key: "meetings", label: "جلسات", count: recsOf(db, "events").filter((e) => e.kind === "جلسه").length },
          { key: "events", label: "همه رویدادها" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "people" &&
        (!load.length ? (
          <Empty title="هنوز فردی ثبت نشده" text="اعضای تیم و طرف‌های بیرونی را با نام ثبت کنید. نام‌ها در فرم‌ها و در تشخیص مسئول از گزارش‌ها استفاده می‌شوند." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>نام</th>
                  <th>نقش / سازمان</th>
                  <th title="اقدام‌های باز که این فرد مسئولشان است">اقدام باز</th>
                  <th>عقب‌افتاده</th>
                  <th title="اقدام‌هایی که منتظر این فرد هستند">منتظر این فرد</th>
                  <th>آخرین رویداد</th>
                  <th>پیگیری بعدی</th>
                </tr>
              </thead>
              <tbody>
                {load
                  .sort((a, b) => Number(!!b.c.isTeam) - Number(!!a.c.isTeam) || b.overdue.length - a.overdue.length || a.c.name.localeCompare(b.c.name, "fa"))
                  .map((x) => (
                    <tr key={x.c.id} tabIndex={0} onClick={() => openRecord("contacts", x.c.id)}>
                      <td>
                        {x.c.name} {x.c.isTeam && <Badge value="تیم" tone="info" />}
                      </td>
                      <td className="small">
                        {[x.c.role, x.c.organizationId ? db.data.organizations.find((o) => o.id === x.c.organizationId)?.name : ""].filter(Boolean).join(" · ") || <Unset text="—" />}
                      </td>
                      <td className="num">{faDigits(x.open.length)}</td>
                      <td className={`num ${x.overdue.length ? "late" : ""}`}>{faDigits(x.overdue.length)}</td>
                      <td className="num">{faDigits(x.waitingOnThem.length)}</td>
                      <td className="small">{x.lastEvent ? <>{x.lastEvent.title.slice(0, 40)} <span className="muted">{x.lastEvent.eventDate ? fmtDate(x.lastEvent.eventDate) : ""}</span></> : <Unset text="—" />}</td>
                      <td className="small">{x.nextFollowUp ? <>{x.nextFollowUp.title.slice(0, 40)} <DueText due={x.nextFollowUp.due} status={x.nextFollowUp.status} /></> : <Unset text="—" />}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ))}
      {tab === "orgs" &&
        (!orgs.length ? (
          <Empty title="سازمانی ثبت نشده" text="مشتری، شریک، نهاد یا تأمین‌کننده را با نام ثبت کنید. فرصت تجاری همان سازمان با «مرحله رابطه» است." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>سازمان</th>
                  <th>نوع</th>
                  <th>مرحله رابطه</th>
                  <th>مسئول</th>
                  <th>پروژه‌ها</th>
                  <th>پیگیری باز</th>
                  <th>پیگیری بعدی</th>
                </tr>
              </thead>
              <tbody>
                {orgs.map((o) => {
                  const ps = projects.filter((p) => p.organizationId === o.id);
                  const follow = acts.filter((a) => a.organizationId === o.id || (a.projectId && ps.some((p) => p.id === a.projectId) && a.waitingOn));
                  const next = follow.filter((a) => a.due).sort((a, b) => a.due.localeCompare(b.due))[0];
                  return (
                    <tr key={o.id} tabIndex={0} onClick={() => openRecord("organizations", o.id)}>
                      <td>{o.name}</td>
                      <td className="small">{o.kind || "—"}</td>
                      <td>
                        <Badge value={o.relationshipStage} />
                      </td>
                      <td className="small">{o.owner || <Unset text="نامعلوم" />}</td>
                      <td className="small" onClick={(e) => e.stopPropagation()}>
                        {ps.map((p) => (
                          <Link key={p.id} href={`/portfolio/${p.id}`} className="chip-proj">
                            {p.title}
                          </Link>
                        ))}
                      </td>
                      <td className="num">{faDigits(follow.length)}</td>
                      <td className="small">{next ? <>{next.title.slice(0, 40)} <DueText due={next.due} status={next.status} /></> : <Unset text="—" />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
      {tab === "meetings" && <EntityList collection="events" filter={(e) => e.kind === "جلسه"} initial={{ kind: "جلسه" }} />}
      {tab === "events" && <EntityList collection="events" />}
    </div>
  );
}
