"use client";
// مرحله ۵: مجموعه‌ها و فرصت‌ها زبانه‌ای از «پروژه‌ها و فرصت‌ها» است؛ این مسیر برای پیوندهای قدیمی باز می‌ماند.
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ClientsPage() {
  const router = useRouter();
  useEffect(() => router.replace("/projects?tab=clients"), [router]);
  return null;
}
