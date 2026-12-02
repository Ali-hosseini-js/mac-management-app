"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { LayoutGrid, List } from "lucide-react";
import { useStore } from "@/components/store";
import { Badge, Button, Empty, PageHead, Tabs } from "@/components/ui";
import { EntityList } from "@/components/EntityList";
import { overallHealth, progress, lastActivity } from "@/lib/calc";
import { stageLabel } from "@/lib/schema";
import { fmtDateTime, faDigits } from "@/lib/format";
import { RecLink } from "@/components/display";
import { NextActionText } from "@/components/ProjectFacts";

export default function ProjectsPage() {
  const { recs, db, openForm } = useStore();
  const [view, setView] = useState<"cards" | "table">("cards");
  // مرحله ۵: مجموعه‌ها و فرصت‌ها زبانه دوم همین صفحه است
  const [tab, setTab] = useState<"projects" | "clients">("projects");
  useEffect(() => {
    if (new URLSearchParams(location.search).get("tab") === "clients") setTab("clients");
  }, []);
  if (!db) return null;
  const switchTab = (k: "projects" | "clients") => {
    setTab(k);
    history.replaceState(null, "", k === "clients" ? "/projects?tab=clients" : "/projects");
  };
  const tabs = (
    <Tabs
      tabs={[
        { key: "projects" as const, label: "پروژه‌ها", count: recs("projects").length },
        { key: "clients" as const, label: "مجموعه‌ها و فرصت‌ها", count: recs("clients").filter((c) => !c.projectId).length },
      ]}
      value={tab}
      onChange={switchTab}
    />
  );
  if (tab === "clients")
    return (
      <>
        <PageHead
          title="پروژه‌ها و فرصت‌ها"
          desc="هر مجموعه پرونده مستقل و شناسه ثابت دارد. از فروش فهرست امکانات شروع نمی‌کنیم؛ اول تصمیم‌ها و مسائل واقعی مجموعه را می‌شناسیم. کارت را باز کنید و «تبدیل به پروژه» را بزنید."
        />
        {tabs}
        <EntityList collection="clients" />
      </>
    );
  const projects = recs("projects").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <>
      <PageHead
        title="پروژه‌ها و فرصت‌ها"
        desc="مرحله، وضعیت همکاری و سلامت جدا از هم‌اند. «منتظر مشتری» وضعیت است، نه مرحله."
        actions={
          <>
            <Button size="sm" variant={view === "cards" ? "primary" : "default"} onClick={() => setView("cards")} aria-label="نمای کارت">
              <LayoutGrid size={14} />
            </Button>
            <Button size="sm" variant={view === "table" ? "primary" : "default"} onClick={() => setView("table")} aria-label="نمای جدول">
              <List size={14} />
            </Button>
            <Button size="sm" variant="primary" onClick={() => openForm({ collection: "projects" })}>
              پروژه جدید
            </Button>
          </>
        }
      />
      {tabs}
      {view === "table" ? (
        <EntityList collection="projects" hideNew />
      ) : projects.length === 0 ? (
        <Empty title="هنوز پروژه‌ای نیست" text="پروژه را از کارت یک مجموعه («تبدیل به پروژه») یا با دکمه «پروژه جدید» بسازید." />
      ) : (
        <div className="doc-grid">
          {projects.map((p) => {
            const h = overallHealth(p);
            const pr = progress(db, p);
            const last = lastActivity(db, p.id);
            return (
              <Link key={p.id} href={`/projects/${p.id}`} className="doc-card" style={{ color: "inherit" }}>
                <div className="row gap wrap">
                  <span className="mono">{p.id}</span>
                  <Badge value={stageLabel(p.stage)} tone={p.stage ? "accent" : "muted"} />
                  <Badge value={p.status} />
                </div>
                <strong>{p.title}</strong>
                <div className="small muted">
                  مجموعه: {p.clientId ? <RecLink collection="clients" id={p.clientId} /> : "—"} · مدیر: {p.manager || "تعیین نشده"}
                </div>
                <div className="small">
                  سلامت: <Badge value={h.level} /> {h.reason && <span className="muted">{h.reason}</span>}
                </div>
                <div className="small">
                  اقدام بعدی: <NextActionText p={p} withLink={false} />
                </div>
                <div className="small muted">
                  {pr.mode === "percent" ? `پیشرفت: ${faDigits(pr.percent!)}٪ (وزن مصوب خروجی‌های پذیرفته‌شده)` : `خروجی پذیرفته‌شده: ${faDigits(pr.accepted)} از ${faDigits(pr.total)}`}
                </div>
                <div className="small muted">آخرین ثبت: {fmtDateTime(last)}</div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
