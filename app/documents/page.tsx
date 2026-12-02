"use client";
import { PageHead } from "@/components/ui";
import { DocumentsPanel } from "@/components/DocumentsPanel";

export default function DocumentsPage() {
  return (
    <>
      <PageHead
        title="اسناد و دانش اجرایی"
        desc="هر سند به یک پروژه تعلق دارد و نسخه‌هایش حفظ می‌شود. داده خام مشتری را اینجا کپی نکنید؛ فقط ارجاع مجاز، خلاصه غیرحساس و اسناد اجرایی."
      />
      <DocumentsPanel />
    </>
  );
}
