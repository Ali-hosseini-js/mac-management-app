// داده نمایشی (demo=true). فقط در «حالت نمایشی» دیده می‌شود و در محاسبات واقعی وارد نمی‌شود.
// برای پیگیر و رویان هیچ مرحله، مبلغ، موعد یا قراردادی حدس زده نشده است.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { applyOp } from "./ops";
import type { DB, Op } from "../types";
import { addDaysIso, todayIso } from "../jalali";

export function seedDemo(db: DB) {
  const prevMode = db.settings.mode;
  db.settings.mode = "demo";
  const now = new Date().toISOString();
  const run = (op: Op) => {
    const r = applyOp(db, op, now);
    return r.records?.[0]?.record as any;
  };
  const c = (collection: any, data: any) => run({ type: "create", collection, data });
  const t0 = todayIso();
  const d = (n: number) => addDaysIso(t0, n);

  /* ---------- پیگیر ---------- */
  const paygir = c("clients", {
    name: "پیگیر (پرونده نمونه)",
    goal: "الگوی خرید و تأمین: داده، قیمت، موجودی و اقدام. وضعیت‌های تأییدنشده «تعیین‌نشده» ثبت شده‌اند.",
    confidentiality: "هیچ داده محرمانه پیگیر به رویان یا هسته عمومی منتقل نشود.",
  });
  const pP = run({ type: "clientToProject", id: paygir.id, baseVersion: paygir.version, data: { title: "پیگیر — الگوی خرید و تأمین (نمونه)" } });
  const paygirProject = db.data.projects.find((p) => p.clientId === paygir.id)!;
  void pP;
  delete paygirProject.stage; // مرحله واقعی تأیید نشده
  c("problems", {
    projectId: paygirProject.id,
    description: "تصمیم خرید و تأمین بدون دید یکپارچه از قیمت و موجودی گرفته می‌شود (فرضیه؛ نیازمند تأیید مشتری).",
    state: "فرضیه",
    priority: "تعیین‌نشده",
  });
  c("tasks", { projectId: paygirProject.id, title: "تأیید مرحله فعلی همکاری و مسئول پیگیری با مدیر طرح" });

  /* ---------- رویان ---------- */
  const royan = c("clients", {
    name: "رویان (پرونده نمونه)",
    goal: "الگوی فروش: نماینده، محصول و مالی مرتبط با فروش. وضعیت‌های تأییدنشده «تعیین‌نشده» ثبت شده‌اند.",
    confidentiality: "پرونده مستقل؛ داده و قواعد آن با پیگیر مخلوط نشود.",
  });
  run({ type: "clientToProject", id: royan.id, baseVersion: royan.version, data: { title: "رویان — الگوی فروش (نمونه)" } });
  const royanProject = db.data.projects.find((p) => p.clientId === royan.id)!;
  delete royanProject.stage;
  c("problems", {
    projectId: royanProject.id,
    description: "عملکرد فروش به تفکیک نماینده و محصول به‌موقع قابل مقایسه نیست (فرضیه؛ نیازمند تأیید مشتری).",
    state: "فرضیه",
    priority: "تعیین‌نشده",
  });
  c("tasks", { projectId: royanProject.id, title: "دریافت تأیید محدوده داده مجاز فروش" , side: "مشتری" });

  /* ---------- پروژه کاملاً فرضی برای نمایش محاسبات ---------- */
  const fict = c("clients", {
    name: "مجموعه فرضی آموزشی",
    industry: "زنجیره تولید گوشت مرغ",
    negotiationStage: "مذاکره",
    owner: "مدیر طرح",
    nextAction: "ارسال پیش‌نویس سند اجرا",
    nextActionDue: d(2),
    goal: "این مجموعه ساختگی است و فقط برای نمایش محاسبات و گردش کار ساخته شده.",
  });
  run({ type: "clientToProject", id: fict.id, baseVersion: fict.version, data: { title: "داشبورد تولید و تلفات (فرضی)", manager: "مدیر پروژه نمونه", startDate: d(-60) } });
  let P = db.data.projects.find((p) => p.clientId === fict.id)!;
  run({
    type: "update",
    collection: "projects",
    id: P.id,
    baseVersion: P.version,
    patch: {
      why: "مدیریت می‌خواهد تصمیم جایگزینی گله و برنامه خوراک را با داده تلفات و ضریب تبدیل بگیرد.",
      priorityNote: "شاخص تلفات روزانه و ضریب تبدیل خوراک",
      approvedSoFar: "بسته شناخت و دامنه فاز اول",
      whereNow: "اجرای مدل داده و نسخه اول داشبورد",
      nextOutput: "نسخه قابل بررسی داشبورد تلفات",
      waitingOn: "مشتری",
      waitingNote: "نمونه داده ماه گذشته",
      healthTime: "نیازمند توجه",
      healthScope: "خوب",
      healthData: "نیازمند توجه",
      healthFinance: "خوب",
      healthReason: "نمونه داده ماه گذشته هنوز نرسیده و یک کار وابسته عقب افتاده است.",
      weightsApproved: true,
      weightMethod: "توافق جلسه شروع اجرا (فرضی)",
    },
  });
  P = db.data.projects.find((p) => p.id === P.id)!;
  run({ type: "advanceStage", id: P.id, baseVersion: P.version, to: "discovery", checks: ["صاحب پیگیری مشخص است", "هدف گفت‌وگو مشخص است"] });
  P = db.data.projects.find((p) => p.id === P.id)!;
  run({
    type: "advanceStage",
    id: P.id,
    baseVersion: P.version,
    to: "execution",
    checks: ["مسئله‌ها توسط مشتری تأیید شده‌اند", "اولویت‌ها تأیید شده‌اند", "محدودیت‌ها تأیید شده‌اند", "تأیید هزینه اجرا (تصمیم مستقل)", "مجوز داده برای اجرا (تصمیم مستقل)"],
  });
  P = db.data.projects.find((p) => p.id === P.id)!;
  P.discoverySteps = [0, 1, 2, 3, 4, 5, 6].map(() => ({ status: "انجام‌شده" }));
  const pid = P.id;

  const pb = c("problems", {
    projectId: pid,
    description: "تلفات روزانه دیر جمع‌بندی می‌شود و تصمیم درمان یا جایگزینی با تأخیر گرفته می‌شود.",
    relatedDecision: "زمان مداخله دامپزشکی و جایگزینی گله",
    state: "تصمیم مصوب",
    priority: "بالا",
    priorityReason: "ارزش و فوریت بالا؛ داده روزانه موجود است.",
    successCriteria: "گزارش تلفات تا ساعت ۹ صبح روز بعد در دسترس مدیر باشد.",
    approver: "مدیر تولید (فرضی)",
  });
  const rq = c("requirements", {
    projectId: pid,
    problemId: pb.id,
    question: "تلفات روزانه هر سالن نسبت به میانگین هفت روز قبل چقدر است؟",
    kpiDefinition: "درصد تلفات روزانه = تعداد تلف / تعداد زنده ابتدای روز",
    formula: "dead / alive_start",
    unit: "درصد",
    state: "تصمیم مصوب",
  });
  c("fitgaps", { projectId: pid, need: "گزارش تلفات روزانه", requirementId: rq.id, component: "مدل داده تولید", maturity: "آزموده‌شده", category: "نیازمند پیکربندی", estimate: "۵ روز کاری" });
  c("demos", { projectId: pid, scenario: "داشبورد تلفات با داده ساختگی", targetDecision: "زمان مداخله", dataType: "ساختگی", date: d(-30), decision: "ادامه", displayOnly: "نمودار پیش‌بینی صرفاً نمایشی است." });

  const dl1 = c("deliverables", { projectId: pid, title: "بسته شناخت", stage: "شناخت و طراحی", weight: 20, teamStatus: "انجام‌شده توسط تیم", due: d(-40) });
  run({ type: "update", collection: "deliverables", id: dl1.id, baseVersion: dl1.version, patch: { acceptance: "پذیرفته‌شده توسط مشتری", acceptedBy: "مدیر تولید (فرضی)", acceptedAt: d(-35) } });
  const dl2 = c("deliverables", { projectId: pid, title: "مدل داده و اتصال", stage: "اجرا", weight: 30, teamStatus: "انجام‌شده توسط تیم", acceptance: "در انتظار پذیرش", due: d(-3) });
  const dl3 = c("deliverables", { projectId: pid, title: "داشبورد تلفات نسخه ۱", stage: "اجرا", weight: 50, due: d(14) });

  const t1 = c("tasks", { projectId: pid, title: "دریافت نمونه داده ماه گذشته", owner: "رابط مشتری", side: "مشتری", status: "در حال انجام", due: d(-4), delayReason: "تأخیر در تأیید مجوز داده" });
  const t2 = c("tasks", { projectId: pid, title: "پاک‌سازی و تطبیق داده نمونه", owner: "تحلیلگر نمونه", status: "آماده اجرا", due: d(1), dependsOn: [t1.id], deliverableId: dl3.id });
  // کار مسدود همیشه با مانع مرتبط ثبت می‌شود
  run({ type: "blockTask", id: t2.id, baseVersion: t2.version, data: { reason: "تا رسیدن نمونه داده ماه گذشته، پاک‌سازی ممکن نیست", owner: "رابط مشتری", due: d(3) } });
  c("tasks", { projectId: pid, title: "طراحی صفحه تلفات", owner: "تحلیلگر نمونه", status: "در حال انجام", due: d(0), deliverableId: dl3.id });
  c("tasks", { projectId: pid, title: "آزمون تطبیق جمع با گزارش مرجع", owner: "مسئول آزمون نمونه", status: "آماده اجرا", due: d(10), deliverableId: dl3.id });
  c("tasks", { projectId: pid, title: "پیگیری پذیرش مدل داده", owner: "مدیر پروژه نمونه", status: "در بررسی", deliverableId: dl2.id });
  c("tests", { projectId: pid, title: "کنترل جمع تلفات ماهانه", testType: "کنترل جمع", requirementId: rq.id, deliverableId: dl2.id, result: "موفق", tester: "مسئول آزمون نمونه" });

  const mt = c("meetings", {
    projectId: pid,
    subject: "جلسه شروع اجرا",
    date: d(-20),
    participants: "مدیر طرح، مدیر پروژه نمونه، مدیر تولید (فرضی)",
    approvalStatus: "تأییدشده",
    findings: "داده تلفات روزانه در دو سامانه جدا ثبت می‌شود.",
    proposals: "ادغام دو منبع در مدل واحد مطرح شد (هنوز توافق نشده).",
  });
  run({
    type: "meetingItems",
    id: mt.id,
    baseVersion: mt.version,
    items: [
      { key: "a1", kind: "decision", text: "فاز اول فقط سالن‌های گوشتی را پوشش می‌دهد" },
      { key: "a2", kind: "task", text: "ارسال فهرست سالن‌ها", owner: "رابط مشتری", side: "مشتری", due: d(-10) },
    ],
  });
  const dec = db.data.decisions.find((x) => x.dedupeKey === `meeting:${mt.id}:a1`)!;
  run({ type: "update", collection: "decisions", id: dec.id, baseVersion: dec.version, patch: { status: "مصوب", decider: "مدیر تولید (فرضی)", decision: "دامنه فاز اول: فقط سالن‌های گوشتی" } });
  const dec2 = db.data.decisions.find((x) => x.id === dec.id)!;
  run({ type: "reviseDecision", id: dec2.id, baseVersion: dec2.version, reason: "افزودن سالن مادر به درخواست مشتری", data: { decision: "دامنه فاز اول: سالن‌های گوشتی و یک سالن مادر", date: d(-5) } });

  c("approvals", { projectId: pid, subject: "برآورد زمان فاز دوم", type: "برآورد", requester: "مدیر پروژه نمونه", content: "برآورد ۴۵ روز کاری برای فاز دوم" });
  c("changes", { projectId: pid, description: "افزودن گزارش ضریب تبدیل خوراک", requester: "مدیر تولید (فرضی)", impactTime: "۱۰ روز", impactCost: "نیازمند برآورد", status: "در انتظار تأیید" });
  c("risks", { projectId: pid, kind: "مانع", description: "مجوز دسترسی به داده ماه گذشته صادر نشده", owner: "رابط مشتری", status: "باز", startedAt: d(-6), blockedTasks: [t1.id] });
  c("risks", { projectId: pid, kind: "ریسک", description: "تغییر سامانه ثبت تلفات مشتری در میانه پروژه", probability: "۲", impact: "۴", owner: "مدیر پروژه نمونه" });

  /* مالی (همه اعداد ساختگی و سازگار؛ واحد ذخیره: ریال) */
  c("contracts", { projectId: pid, title: "سند اجرای فاز اول (فرضی)", docVersion: "۱.۰", status: "امضاشده", signedAt: d(-45), cooperationType: "اجرا", baseAmount: 1_000_000_000, discount: 50_000_000 });
  const bs1 = c("billing", { projectId: pid, milestone: "پیش‌پرداخت", amount: 400_000_000, due: d(-40), condition: "امضای سند" });
  run({ type: "update", collection: "billing", id: bs1.id, baseVersion: bs1.version, patch: { status: "صورتحساب شده" } });
  c("billing", { projectId: pid, milestone: "تحویل مدل داده", amount: 250_000_000, deliverableId: dl2.id, condition: "پذیرش مدل داده" });
  c("billing", { projectId: pid, milestone: "تحویل داشبورد", amount: 300_000_000, deliverableId: dl3.id, condition: "پذیرش داشبورد", due: d(30) });
  const inv1 = c("invoices", { projectId: pid, number: "DEMO-1405-001", amount: 400_000_000, date: d(-40), due: d(-25), status: "صادرشده" });
  c("invoices", { projectId: pid, number: "DEMO-1405-002", amount: 250_000_000, status: "پیش‌نویس" });
  const rc = c("receipts", { projectId: pid, title: "واریز بخشی از پیش‌پرداخت", amount: 300_000_000, date: d(-30), account: "حساب نمونه" });
  run({ type: "setAllocations", collection: "receipts", id: rc.id, baseVersion: rc.version, allocations: [{ targetId: inv1.id, amount: 250_000_000 }] });
  c("budgets", { projectId: pid, category: "نیروی انسانی", amount: 450_000_000, period: "فاز اول", budgetVersion: "۱" });
  c("budgets", { projectId: pid, category: "پیمانکار و زیرساخت", amount: 150_000_000, period: "فاز اول", budgetVersion: "۱" });
  const ex = c("expenses", { projectId: pid, title: "دستمزد تحلیلگر — ماه اول", category: "نیروی انسانی", amount: 120_000_000, date: d(-15), approvedBy: "مدیر طرح", status: "تأییدشده" });
  const cm = c("commitments", { projectId: pid, title: "سرور آزمایشی", category: "پیمانکار و زیرساخت", amount: 50_000_000, approvedBy: "مدیر طرح", due: d(-2) });
  run({ type: "convertCommitment", id: cm.id, baseVersion: cm.version, data: { date: d(-2), evidence: "فاکتور نمونه", approvedBy: "مدیر طرح" } });
  c("commitments", { projectId: pid, title: "پیمانکار طراحی رابط", category: "پیمانکار و زیرساخت", amount: 80_000_000, approvedBy: "مدیر طرح", due: d(12) });
  const py = c("payments", { projectId: pid, title: "پرداخت دستمزد ماه اول", amount: 100_000_000, date: d(-10), evidence: "رسید بانکی نمونه", approvedBy: "مدیر طرح" });
  run({ type: "setAllocations", collection: "payments", id: py.id, baseVersion: py.version, allocations: [{ targetId: ex.id, amount: 100_000_000 }] });
  c("renewals", { projectId: pid, title: "هاست داشبورد", kind: "هاست", decisionDue: d(9), paymentDue: d(15), amount: 30_000_000 });
  c("tickets", { projectId: pid, title: "عدم نمایش فیلتر سالن در نسخه آزمایشی", severity: "متوسط", owner: "تحلیلگر نمونه", responseDue: d(1) });
  c("documents", { projectId: pid, title: "درس‌آموخته: تأیید مجوز داده را پیش از شروع اجرا بگیرید", category: "دانش اجرایی / درس‌آموخته", description: "تأخیر در دریافت نمونه داده، دو کار وابسته را متوقف کرد." });

  void dl3;
  db.settings.mode = prevMode;
  db.settings.people = ["مدیر طرح"];
}
