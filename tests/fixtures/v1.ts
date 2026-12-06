// داده ساختگی نسخه ۱ برای آزمون مهاجرت — همه ۲۵ فرم و حالت‌های حساس. هیچ داده واقعی مشتری در آن نیست.
/* eslint-disable @typescript-eslint/no-explicit-any */
const T = "2026-10-01T09:00:00.000Z";
const base = (id: string, extra: Record<string, any> = {}) => ({ id, demo: false, version: 1, createdAt: T, updatedAt: T, createdBy: "مدیر", updatedBy: "مدیر", ...extra });

export function v1Fixture(): any {
  return {
    schemaVersion: 1,
    rev: 40,
    updatedAt: T,
    counters: { clients: 2, projects: 2, tasks: 4, deliverables: 2, decisions: 3, risks: 1, invoices: 2, receipts: 1, payments: 1, commitments: 2, expenses: 2, documents: 1, "demo:projects": 1 },
    settings: { userName: "مدیر", people: ["سارا — تحلیلگر", "رضا"], irrUnit: "toman", mode: "real", selfApprovalPolicy: false, lastReportAt: "2026-09-30T10:00:00.000Z" },
    data: {
      clients: [
        base("CL-0001", { name: "شرکت آزمون یک", industry: "سایر", negotiationStage: "تبدیل به پروژه", owner: "سارا", contactName: "آقای رابط", contactRole: "مدیر فنی", contactPhone: "0000", decisionMaker: "خانم تصمیم", projectId: "PR-0001", nextAction: "ارسال پیشنهاد", nextActionDue: "2026-10-10", source: "معرفی" }),
        base("CL-0002", { name: "مؤسسه آزمون دو", negotiationStage: "گفت‌وگوی شناخت", owner: "رضا", nextAction: "تماس پیگیری", nextActionDue: "2026-10-15" }),
      ],
      projects: [
        base("PR-0001", { title: "پروژه آزمون یک", clientId: "CL-0001", manager: "سارا", stage: "execution", status: "منتظر مشتری", stageHistory: [{ from: "opportunity", to: "discovery", at: T, by: "مدیر", checks: [], missing: [] }], gateChecks: {}, healthTime: "خوب", healthReason: "طبق برنامه", weightsApproved: true, why: "هدف آزمون" }),
        base("PR-0002", { title: "پروژه بدون کار", stage: "opportunity", status: "فعال", nextAction: "جلسه آغاز", nextActionDue: "2026-10-20", stageHistory: [], gateChecks: {} }),
        base("PR-D001", { demo: true, title: "پروژه نمایشی", stage: "opportunity", status: "فعال", stageHistory: [], gateChecks: {} }),
      ],
      problems: [base("PB-0001", { projectId: "PR-0001", description: "گزارش‌ها دیر آماده می‌شوند\nجزئیات بیشتر", state: "پیشنهاد", priority: "بالا" })],
      requirements: [base("RQ-0001", { projectId: "PR-0001", question: "فروش ماهانه چقدر است؟", problemId: "PB-0001", formula: "sum(x)", state: "فرضیه" })],
      fitgaps: [base("FG-0001", { projectId: "PR-0001", need: "داشبورد فروش", category: "نیازمند پیکربندی", maturity: "نمونه" })],
      demos: [base("DM-0001", { projectId: "PR-0001", scenario: "دموی فروش", decision: "ادامه", dataType: "ساختگی" })],
      deliverables: [
        base("DL-0001", { projectId: "PR-0001", title: "داشبورد اول", acceptance: "پذیرفته‌شده توسط مشتری", teamStatus: "انجام‌شده توسط تیم", acceptedBy: "خانم تصمیم", acceptedAt: "2026-09-20", weight: 50, due: "2026-09-15", dueBaseline: "2026-09-10" }),
        base("DL-0002", { projectId: "PR-0001", title: "داشبورد دوم", acceptance: "پذیرفته‌نشده", teamStatus: "انجام‌شده توسط تیم", weight: 50, due: "2026-11-01" }),
      ],
      tasks: [
        base("TK-0001", { projectId: "PR-0001", title: "تهیه داده نمونه", status: "در حال انجام", owner: "رضا", due: "2026-10-05", dueBaseline: "2026-10-01", deliverableId: "DL-0002", side: "تیم", delayReason: "تأخیر داده" }),
        base("TK-0002", { projectId: "PR-0001", title: "ارسال فایل توسط مشتری", status: "آماده اجرا", side: "مشتری", meetingId: "MT-0001", dedupeKey: "meeting:MT-0001:a" }),
        base("TK-0003", { projectId: "PR-0001", title: "استقرار", status: "مسدود", owner: "رضا", side: "تیم", dependsOn: ["TK-0001"] }),
        base("TK-0004", { projectId: "PR-0001", title: "بازبینی گزارش", status: "در بررسی", owner: "سارا", side: "تیم" }),
      ],
      meetings: [base("MT-0001", { projectId: "PR-0001", subject: "جلسه آغاز", date: "2026-09-01", participants: "سارا، آقای رابط", approvalStatus: "تأییدشده", items: [{ key: "a", kind: "task", text: "ارسال فایل توسط مشتری", createdRef: "TK-0002" }] })],
      decisions: [
        base("DC-0001", { projectId: "PR-0001", subject: "انتخاب ابزار", decision: "ابزار الف", status: "جایگزین‌شده", supersededBy: "DC-0002", decider: "مدیر", date: "2026-09-02", meetingId: "MT-0001" }),
        base("DC-0002", { projectId: "PR-0001", subject: "انتخاب ابزار", decision: "ابزار ب", status: "مصوب", supersedes: "DC-0001", decider: "مدیر", date: "2026-09-05" }),
        base("DC-0003", { projectId: "PR-0001", subject: "تصویب درخواست تغییر CR-0001", decision: "افزودن گزارش", status: "مصوب", decider: "مدیر", date: "2026-09-06", dedupeKey: "change:CR-0001:approve" }),
      ],
      approvals: [base("AP-0001", { projectId: "PR-0001", subject: "تأیید هزینه سرور", type: "هزینه", status: "تأیید", requester: "رضا", approver: "مدیر", content: "۵۰ میلیون", decidedAt: "2026-09-07" })],
      changes: [base("CR-0001", { projectId: "PR-0001", description: "افزودن گزارش جدید\nبا جزئیات", requester: "مشتری", status: "مصوب", decisionId: "DC-0003", impactTime: "دو هفته", impactCost: "کم" })],
      risks: [base("RK-0001", { projectId: "PR-0001", kind: "مانع", description: "دسترسی سرور نیست", owner: "آقای رابط", status: "باز", startedAt: "2026-09-25", blockedTasks: ["TK-0003"], restoreStatus: { "TK-0003": "آماده اجرا" } })],
      tests: [base("TS-0001", { projectId: "PR-0001", title: "تطبیق جمع", result: "موفق", deliverableId: "DL-0001", testType: "کنترل جمع", tester: "سارا" })],
      contracts: [base("CT-0001", { projectId: "PR-0001", title: "قرارداد فاز ۱", status: "امضاشده", currency: "IRR", baseAmount: 1_000_000_000, discount: 100_000_000, cooperationType: "اجرا", scope: "دامنه", ownership: "مالکیت هسته" })],
      billing: [base("BS-0001", { projectId: "PR-0001", milestone: "قسط ۱", contractId: "CT-0001", amount: 500_000_000, currency: "IRR", deliverableId: "DL-0001", status: "صورتحساب شده" }), base("BS-0002", { projectId: "PR-0001", milestone: "قسط ۲", contractId: "CT-0001", amount: 400_000_000, currency: "IRR", deliverableId: "DL-0002", status: "در انتظار شرط", due: "2026-11-10" })],
      budgets: [base("BG-0001", { projectId: "PR-0001", category: "سرور", amount: 200_000_000, currency: "IRR" })],
      commitments: [
        base("CM-0001", { projectId: "PR-0001", title: "خرید سرور", amount: 50_000_000, currency: "IRR", status: "تبدیل‌شده به هزینه", expenseId: "EX-0002" }),
        base("CM-0002", { projectId: "PR-0001", title: "مجوز نرم‌افزار", amount: 30_000_000, currency: "IRR", status: "باز", due: "2026-10-30" }),
      ],
      expenses: [
        base("EX-0001", { projectId: "PR-0001", title: "اشتباه ثبت", amount: 10_000_000, currency: "IRR", status: "ابطال‌شده", voidReason: "تکراری", voidedAt: T, isPresale: true }),
        base("EX-0002", { projectId: "PR-0001", title: "خرید سرور", amount: 50_000_000, currency: "IRR", status: "تأییدشده", approvedBy: "مدیر", commitmentId: "CM-0001" }),
      ],
      invoices: [
        base("IN-0001", { projectId: "PR-0001", number: "1001", amount: 500_000_000, currency: "IRR", status: "صادرشده", due: "2026-09-30", billingId: "BS-0001" }),
        base("IN-0002", { projectId: "PR-0001", number: "1002", amount: 1000, currency: "USD", status: "ابطال‌شده", voidReason: "اشتباه", voidedAt: T }),
      ],
      receipts: [base("RC-0001", { projectId: "PR-0001", title: "واریز", amount: 300_000_000, currency: "IRR", status: "ثبت‌شده", allocations: [{ targetId: "IN-0001", amount: 250_000_000 }] })],
      payments: [base("PY-0001", { projectId: "PR-0001", title: "پرداخت سرور", amount: 50_000_000, currency: "IRR", status: "ثبت‌شده", evidence: "رسید", approvedBy: "مدیر", allocations: [{ targetId: "EX-0002", amount: 50_000_000 }] })],
      renewals: [base("RN-0001", { projectId: "PR-0001", title: "تمدید هاست", kind: "هاست", status: "در انتظار تصمیم", decisionDue: "2026-10-25", amount: 100, currency: "USD" })],
      tickets: [base("ST-0001", { projectId: "PR-0001", title: "خطای ورود", status: "منتظر مشتری", severity: "بحرانی", owner: "رضا", responseDue: "2026-10-03", clockStop: "منتظر لاگ" })],
      documents: [base("DOC-0001", { projectId: "PR-0001", title: "قرارداد امضاشده", category: "قرارداد و مالی", confidentiality: "محرمانه", versions: [{ v: 1, fileName: "c.pdf", stored: "PR-0001/DOC-0001/v1-c.pdf", size: 10, mime: "application/pdf", sha256: "a".repeat(64), at: T, by: "مدیر" }] })],
    },
    audit: [
      { id: "a1", at: T, by: "مدیر", op: "create", collection: "tasks", recordId: "TK-0001", projectId: "PR-0001", summary: "ایجاد کار TK-0001", changes: [] },
      { id: "a2", at: T, by: "مدیر", op: "create", collection: "clients", recordId: "CL-0001", summary: "ایجاد", changes: [] },
      { id: "a3", at: T, by: "مدیر", op: "settings", collection: "settings", summary: "تنظیمات" },
    ],
  };
}
