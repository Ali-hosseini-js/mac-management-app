"use client";
import { PageHead } from "@/components/ui";
import { TabbedLists } from "@/components/TabbedLists";

export default function SupportPage() {
  return (
    <>
      <PageHead title="پشتیبانی و تمدیدها" desc="تیکت‌ها با شدت، مسئول و موعد پاسخ؛ SLA فقط از توافق همان پروژه خوانده می‌شود. تمدید قرارداد پشتیبانی، هاست، سرویس یا مجوز با موعد تصمیم و پرداخت." />
      <TabbedLists id="support" collections={["tickets", "renewals"]} />
    </>
  );
}
