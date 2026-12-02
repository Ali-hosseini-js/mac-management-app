"use client";
import { PageHead } from "@/components/ui";
import { TabbedLists } from "@/components/TabbedLists";

export default function MeetingsPage() {
  return (
    <>
      <PageHead
        title="جلسات و تصمیم‌ها"
        desc="«مطرح شد» معادل «توافق شد» نیست. تصمیم‌ها نسخه دارند و صف تأیید، درخواست‌کننده و تأییدکننده را جدا ثبت می‌کند. تغییر تا تصویب، تعهد اجرا نمی‌سازد. ریسک‌ها و موانع در «کارها و موانع» هستند."
      />
      <TabbedLists id="meetings" collections={["meetings", "decisions", "approvals", "changes"]} />
    </>
  );
}
