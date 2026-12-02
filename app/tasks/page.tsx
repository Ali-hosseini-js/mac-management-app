"use client";
import React, { useEffect, useState } from "react";
import { PageHead, Tabs } from "@/components/ui";
import { TaskViews } from "@/components/TaskViews";
import { EntityList } from "@/components/EntityList";
import { useStore } from "@/components/store";

// مرحله ۵: ریسک‌ها و موانع کنار کارها (پیش‌تر در صفحه جلسات بودند)
type Tab = "tasks" | "risks";

export default function TasksPage() {
  const { recs } = useStore();
  const [tab, setTab] = useState<Tab>("tasks");
  useEffect(() => {
    if (new URLSearchParams(location.search).get("tab") === "risks") setTab("risks");
  }, []);
  const openRisks = recs("risks").filter((k) => k.status !== "بسته").length;
  return (
    <>
      <PageHead
        title="کارها و موانع"
        desc="هر اقدام مسئول، وضعیت و موعد دارد (یا «موعد تعیین نشده»). موعد مبنا با تغییر موعد جاری پاک نمی‌شود. کار انجام‌شده توسط تیم با پذیرش مشتری یکی نیست. کار فقط با «مسدود کردن» و ثبت مانع مسدود می‌شود."
      />
      <Tabs
        tabs={[
          { key: "tasks", label: "کارها" },
          { key: "risks", label: "ریسک‌ها و موانع", count: openRisks },
        ]}
        value={tab}
        onChange={(k) => {
          setTab(k);
          history.replaceState(null, "", k === "tasks" ? "/tasks" : "/tasks?tab=risks");
        }}
      />
      {tab === "tasks" ? <TaskViews /> : <EntityList collection="risks" />}
    </>
  );
}
