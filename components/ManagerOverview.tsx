"use client";
// مرحله ۴ — نمای مدیر: یک ردیف برای هر پروژه فعال، تا «امروز چه چیزی به من نیاز دارد» بدون باز کردن پروژه دیده شود.
import React, { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "./store";
import { Badge, Card, Empty } from "./ui";
import { DueText, RecLink } from "./display";
import { financeSummary, live, nextAction, openBlockers, overallHealth } from "@/lib/calc";
import { computeAlerts } from "@/lib/alerts";
import { suggestHealth } from "@/lib/health";
import { stageLabel } from "@/lib/schema";
import { faDigits, fmtMoneyMulti } from "@/lib/format";
import type { Rec } from "@/lib/types";

const RANK: Record<string, number> = { بحرانی: 3, "نیازمند توجه": 2, نامعلوم: 1, خوب: 0 };

export function ManagerOverview({ projectId, owner }: { projectId?: string; owner?: string }) {
  const { db, demo, settings } = useStore();
  const router = useRouter();
  const rows = useMemo(() => {
    if (!db) return [];
    return db.data.projects
      .filter((p) => live(p) && p.demo === demo && !["لغوشده", "مختومه"].includes(p.status))
      .filter((p) => !projectId || p.id === projectId)
      .filter((p) => !owner || p.manager === owner)
      .map((p) => {
        const saved = overallHealth(p);
        const sugg = suggestHealth(db, p);
        const suggested = overallHealth({ ...p, ...Object.fromEntries(sugg.map((s) => [s.key, s.level])), healthReason: "" } as Rec).level;
        const pending = computeAlerts(db, demo, { projectId: p.id }).decisions;
        const blockers = openBlockers(db, p.id);
        const fin = financeSummary(db, (r) => r.projectId === p.id);
        const overdueMoney = Object.values(fin.overdue).some((v) => (v || 0) > 0);
        const next = nextAction(db, p);
        const score = Math.max(RANK[saved.level] ?? 1, RANK[suggested] ?? 1) * 100 + blockers.length * 10 + pending.length * 5 + (overdueMoney ? 5 : 0);
        return { p, saved, suggested, pending, blockers, fin, overdueMoney, next, score };
      })
      .sort((a, b) => b.score - a.score);
  }, [db, demo, projectId, owner]);
  if (!db) return null;
  const u = settings?.irrUnit || "toman";
  return (
    <Card title="پروژه‌های فعال" action={<span className="muted small">مرتب بر اساس نیاز به توجه؛ ردیف را برای باز کردن پروژه بزنید</span>} className="mb">
      {rows.length === 0 ? (
        <Empty text={owner ? "پروژه فعالی با این مدیر نیست." : "پروژه فعالی نیست."} />
      ) : (
        <div className="table-wrap">
          <table className="table overview">
            <thead>
              <tr>
                <th>پروژه</th>
                <th>مرحله</th>
                <th>سلامت</th>
                <th>اقدام بعدی</th>
                <th>مانع باز</th>
                <th>منتظر تصمیم</th>
                <th>مطالبه معوق</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ p, saved, suggested, pending, blockers, fin, overdueMoney, next }) => (
                <tr key={p.id} tabIndex={0} onClick={() => router.push(`/projects/${p.id}`)} onKeyDown={(e) => e.key === "Enter" && router.push(`/projects/${p.id}`)}>
                  <td>
                    <span className="mono small">{p.id}</span>
                    <div className="ov-title">{p.title}</div>
                    <div className="small muted">{p.manager || "مدیر تعیین نشده"}</div>
                  </td>
                  <td className="small">{stageLabel(p.stage)}</td>
                  <td>
                    <Badge value={saved.level} />
                    {suggested !== saved.level && <div className="small muted">داده: {suggested}</div>}
                  </td>
                  <td className="small">
                    {next.source === "none" ? (
                      <span className="unset">کار بازی ثبت نشده</span>
                    ) : (
                      <>
                        {next.text} <DueText due={next.due} />
                      </>
                    )}
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    {blockers.length ? (
                      <span className="ref-list">
                        {blockers.slice(0, 2).map((b) => (
                          <RecLink key={b.id} collection="risks" id={b.id} short />
                        ))}
                        {blockers.length > 2 && <span className="muted small">+{faDigits(blockers.length - 2)}</span>}
                      </span>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td className="num">{pending.length ? <strong>{faDigits(pending.length)}</strong> : <span className="muted">—</span>}</td>
                  <td className="small num">{overdueMoney ? <span className="late">{fmtMoneyMulti(fin.overdue, u)}</span> : <span className="muted">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
