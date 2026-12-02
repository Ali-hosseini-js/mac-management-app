"use client";
import React from "react";
import { useStore } from "./store";
import { financeSummary } from "@/lib/calc";
import { fmtMoneyMulti, type MoneyByCur } from "@/lib/format";
import type { Rec } from "@/lib/types";

export function FinanceSummaryCards({ filter }: { filter?: (r: Rec) => boolean }) {
  const { db, demo, settings } = useStore();
  if (!db) return null;
  const s = financeSummary(db, (r) => r.demo === demo && (!filter || filter(r)));
  const u = settings?.irrUnit || "toman";
  const item = (label: string, v: MoneyByCur, note?: string) => (
    <div className="money">
      <div className="label">{label}</div>
      <div className="value">{fmtMoneyMulti(v, u)}</div>
      {note && <div className="note">{note}</div>}
    </div>
  );
  return (
    <div className="money-grid">
      {item("مبلغ توافق معتبر", s.agreed, "توافق‌های امضاشده، پس از تخفیف و کسورات")}
      {item("صورتحساب صادرشده", s.invoiced, "صدور صورتحساب با دریافت پول یکی نیست")}
      {item("دریافت واقعی", s.received)}
      {item("مانده مطالبات", s.receivable, "مبلغ نهایی − دریافت‌های تخصیص‌یافته")}
      {item("مطالبات معوق", s.overdue, "مانده صورتحساب‌های با سررسید گذشته")}
      {item("پیش‌دریافت تخصیص‌نیافته", s.advances)}
      {item("اقساط آینده (برنامه مطالبه)", s.upcomingBilling, "هنوز صورتحساب نشده")}
      {item("بودجه مصوب", s.budget)}
      {item("هزینه واقعی", s.expenses, "هزینه‌های ابطال‌شده محاسبه نمی‌شوند")}
      {item("تعهدات باز", s.openCommitments, "تعهد تبدیل‌شده به هزینه دوباره شمرده نمی‌شود")}
      {item("پرداخت واقعی", s.paid)}
      {item("خالص وجه نقد", s.netCash, "دریافت واقعی − پرداخت واقعی؛ این عدد «سود» نیست")}
    </div>
  );
}
