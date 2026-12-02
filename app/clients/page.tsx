"use client";
import { PageHead } from "@/components/ui";
import { EntityList } from "@/components/EntityList";

export default function ClientsPage() {
  return (
    <>
      <PageHead
        title="مجموعه‌ها و فرصت‌های همکاری"
        desc="هر مجموعه پرونده مستقل و شناسه ثابت دارد. از فروش فهرست امکانات شروع نمی‌کنیم؛ اول تصمیم‌ها و مسائل واقعی مجموعه را می‌شناسیم. کارت را باز کنید و «تبدیل به پروژه» را بزنید."
      />
      <EntityList collection="clients" />
    </>
  );
}
