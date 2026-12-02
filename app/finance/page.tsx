"use client";
import { PageHead, Card } from "@/components/ui";
import { TabbedLists } from "@/components/TabbedLists";
import { FinanceSummaryCards } from "@/components/FinanceSummary";
import { useStore } from "@/components/store";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { todayIso } from "@/lib/jalali";

export default function FinancePage() {
  const { db } = useStore();
  return (
    <>
      <PageHead
        title="مالی و تمدیدها"
        desc="مدیریت پول و تعهدات پروژه‌های خود SNP؛ جایگزین حسابداری قانونی نیست. مبالغ به‌صورت عدد صحیح ذخیره می‌شوند، ارزهای مختلف با هم جمع نمی‌شوند و رکورد قطعی فقط با ابطال اصلاح می‌شود."
      />
      <Card title="خلاصه" action={<span className="report-stamp">تاریخ برش {fmtDate(todayIso())} · به‌روزرسانی {fmtDateTime(db?.updatedAt)}</span>}>
        <FinanceSummaryCards />
      </Card>
      <div style={{ height: 14 }} />
      <TabbedLists id="finance" collections={["contracts", "billing", "invoices", "receipts", "budgets", "commitments", "expenses", "payments", "renewals"]} />
    </>
  );
}
