// داده نمایشی کاملاً فرضی (demo=true). فقط در «حالت نمایشی» دیده می‌شود و در محاسبات واقعی وارد نمی‌شود.
// همه رکوردها از مسیر همان عملیات واقعی ساخته می‌شوند تا قواعد کسب‌وکار رعایت شود.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { DB, Op, Rec } from "../types";
import type { CollectionKey } from "../schema";
import { applyOp } from "./ops";

const day = (base: string, n: number) => {
  const d = new Date(base + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export function seedDemo(db: DB, now = new Date().toISOString()) {
  const prevMode = db.settings.mode;
  db.settings.mode = "demo";
  const t = now.slice(0, 10);
  const run = (op: Op) => {
    const r = applyOp(db, op, now);
    if (!r.ok) throw new Error(r.error);
    return r;
  };
  const make = (collection: CollectionKey, data: Record<string, any>): Rec => run({ type: "create", collection, data }).records!.find((x) => x.collection === collection)!.record;

  try {
    const ob1 = make("objectives", { title: "گسترش همکاری‌های تحلیلی با سازمان‌های بیرونی (فرضی)", kind: "هدف شرکت", priority: "بالا", horizon: "پایان سال", outcome: "دست‌کم دو همکاری امضاشده" });
    const ob2 = make("objectives", { title: "تقویت ساختار داخلی شرکت (فرضی)", kind: "هدف شرکت", priority: "متوسط" });
    make("objectives", { title: "حضور در یک شبکه تخصصی بین‌المللی (فرضی)", kind: "اولویت" });

    const orgA = make("organizations", { name: "شرکت نمونه آلفا (فرضی)", kind: "مشتری", relationshipStage: "رابطه جاری", owner: "مدیرعامل" });
    const orgB = make("organizations", { name: "انجمن نمونه بتا (فرضی)", kind: "نهاد / انجمن", relationshipStage: "گفت‌وگوی شناخت" });
    make("organizations", { name: "مؤسسه نمونه گاما (فرضی)", kind: "مشتری", relationshipStage: "پیشنهاد همکاری", owner: "سارا (فرضی)" });

    make("contacts", { name: "سارا (فرضی)", isTeam: true, role: "مدیر تحلیل" });
    make("contacts", { name: "رضا (فرضی)", isTeam: true, role: "مهندس داده" });
    make("contacts", { name: "نگار (فرضی)", isTeam: true, role: "امور مالی" });
    make("contacts", { name: "آقای کریمی (فرضی)", role: "مدیر عملیات", organizationId: orgA.id });

    const p1 = make("projects", { title: "سامانه پایش نمونه آلفا (فرضی)", type: "تجاری", level: "پروژه", organizationId: orgA.id, owner: "سارا (فرضی)", objectiveIds: [ob1.id], startDate: day(t, -60) });
    run({ type: "setStage", id: p1.id, baseVersion: p1.version, to: "execution", checks: [], exception: { reason: "مرحله در زمان ورود داده نمایشی تعیین شد", approver: "مدیرعامل" } });
    const p2 = make("projects", { title: "همکاری نهادی با انجمن بتا (فرضی)", type: "نهادی و انجمنی", organizationId: orgB.id, objectiveIds: [ob1.id] });
    const p3 = make("projects", { title: "بازطراحی فرایندهای داخلی (فرضی)", type: "داخلی شرکت", owner: "مدیرعامل", objectiveIds: [ob2.id] });
    make("projects", { title: "جریان کاری مستندسازی (فرضی)", type: "داخلی شرکت", level: "جریان کاری", parentId: p3.id });
    // پروژه راکد: رویداد مهمی ندارد
    make("projects", { title: "طرح پژوهشی نمونه (فرضی)", type: "پژوهشی", status: "فعال" });

    const m1 = make("milestones", { title: "داشبورد نسخه اول", projectId: p1.id, due: day(t, -20), weight: 40 });
    run({ type: "acceptMilestone", id: m1.id, baseVersion: m1.version, acceptedBy: "آقای کریمی (فرضی)", evidence: "صورت‌جلسه تحویل (فرضی)", date: day(t, -15) });
    make("milestones", { title: "اتصال منبع داده دوم", projectId: p1.id, due: day(t, 10), weight: 60, status: "گزارش تکمیل" });
    make("milestones", { title: "تفاهم‌نامه اولیه", projectId: p2.id, due: day(t, 30) });

    make("actions", { title: "ارسال پیش‌نویس گزارش ماهانه به مشتری", projectId: p1.id, owner: "سارا (فرضی)", due: day(t, -3) });
    make("actions", { title: "تماس با مدیر عملیات آلفا درباره دسترسی داده", projectId: p1.id, owner: "مدیرعامل", due: t });
    make("actions", { title: "دریافت فایل نمونه داده از مشتری", projectId: p1.id, status: "منتظر دیگران", waitingOn: "آقای کریمی (فرضی)", waitingSince: day(t, -9) });
    make("actions", { title: "تهیه پیش‌نویس تفاهم‌نامه", projectId: p2.id, owner: "مدیرعامل", due: day(t, 5) });
    make("actions", { title: "بررسی گزینه‌های بیمه تکمیلی کارکنان" });
    make("actions", { title: "پیگیری پاسخ مؤسسه گاما", owner: "سارا (فرضی)", due: day(t, 2), kind: "پیگیری" });
    make("actions", { title: "مستندسازی فرایند استخدام", projectId: p3.id, status: "گزارش انجام", owner: "نگار (فرضی)" });
    const blocked = make("actions", { title: "استقرار نسخه آزمایشی روی سرور مشتری", projectId: p1.id, owner: "رضا (فرضی)", due: day(t, 7) });
    run({ type: "blockAction", id: blocked.id, baseVersion: blocked.version, data: { reason: "دسترسی VPN مشتری هنوز صادر نشده", owner: "آقای کریمی (فرضی)", due: day(t, 3) } });

    make("decisions", { subject: "انتخاب مدل قیمت‌گذاری فاز دوم", projectId: p1.id, kind: "تصمیم", status: "در انتظار تصمیم", neededBy: day(t, 4), options: "ثابت / ساعتی" });
    make("decisions", { subject: "پذیرش عضویت در کارگروه انجمن", projectId: p2.id, status: "پیشنهاد" });
    const d3 = make("decisions", { subject: "استفاده از زیرساخت ابری داخلی برای پروژه‌ها", decision: "از زیرساخت داخلی استفاده می‌شود", status: "پیشنهاد" });
    run({ type: "decide", id: d3.id, baseVersion: d3.version, status: "مصوب", decider: "مدیرعامل" });

    make("risks", { description: "تأخیر مشتری در تأیید شاخص‌ها ممکن است مرحله اجرا را عقب بیندازد", kind: "ریسک", projectId: p1.id, probability: "۳", impact: "۴", owner: "سارا (فرضی)" });

    make("events", { title: "جلسه پیشرفت با مشتری آلفا", kind: "جلسه", projectId: p1.id, eventDate: day(t, -4), material: true, summary: "نسخه اول داشبورد مرور شد؛ درخواست اتصال منبع دوم." });
    make("events", { title: "اولین گفت‌وگو با هیئت‌مدیره انجمن بتا", kind: "جلسه", projectId: p2.id, eventDate: day(t, -12), material: true });

    const ct = make("contracts", { title: "قرارداد فاز اول آلفا", projectId: p1.id, organizationId: orgA.id, status: "امضاشده", direction: "درآمدی (فروش)", baseAmount: 4_000_000_000, signedAt: day(t, -55), endDate: day(t, 120) });
    make("billing", { milestone: "قسط دوم پس از اتصال منبع دوم", projectId: p1.id, contractId: ct.id, amount: 2_000_000_000, due: day(t, 20) });
    const inv = make("invoices", { number: "D-1001", projectId: p1.id, organizationId: orgA.id, amount: 2_000_000_000, status: "صادرشده", date: day(t, -14), due: day(t, -2) });
    const rc = make("receipts", { title: "واریز بخشی از قسط اول", projectId: p1.id, amount: 1_200_000_000, date: day(t, -5), account: "حساب جاری" });
    run({ type: "setAllocations", collection: "receipts", id: rc.id, baseVersion: rc.version, allocations: [{ targetId: inv.id, amount: 1_200_000_000 }] });
    make("commitments", { title: "خرید سرور آزمایشی", projectId: p1.id, amount: 350_000_000, due: day(t, 8), approvedBy: "مدیرعامل" });
    make("expenses", { title: "اجاره دفتر (ماه جاری)", amount: 180_000_000, date: day(t, -6), status: "تأییدشده", approvedBy: "مدیرعامل" });
    make("budgets", { category: "زیرساخت و نرم‌افزار", amount: 900_000_000, period: "شش‌ماهه دوم" });
    make("renewals", { title: "تمدید اشتراک سرویس ابری", kind: "سرویس", decisionDue: day(t, 6), paymentDue: day(t, 12), currency: "USD", amount: 4900 });
    make("invoices", { number: "D-2001", projectId: p2.id, organizationId: orgB.id, currency: "USD", amount: 150000, status: "صادرشده", date: day(t, -30), due: day(t, -1) });
  } finally {
    db.settings.mode = prevMode;
  }
  // تاریخچه ساخت داده نمایشی برای «تغییرات از آخرین بازبینی» معنا ندارد
  db.settings.lastReviewAt = now;
}
