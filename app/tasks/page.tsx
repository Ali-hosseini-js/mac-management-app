"use client";
import { PageHead } from "@/components/ui";
import { TaskViews } from "@/components/TaskViews";

export default function TasksPage() {
  return (
    <>
      <PageHead
        title="کارها و پیگیری‌ها"
        desc="هر اقدام مسئول، وضعیت و موعد دارد (یا «موعد تعیین نشده»). موعد مبنا با تغییر موعد جاری پاک نمی‌شود. کار انجام‌شده توسط تیم با پذیرش مشتری یکی نیست."
      />
      <TaskViews />
    </>
  );
}
