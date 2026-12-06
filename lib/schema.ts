// SNP 2 — مدل داده سیستم‌عامل مدیریتی مدیرعامل.
// هر فهرست، فرم و جزئیات رکورد از روی همین تعریف ساخته می‌شود.
// اصل: ایجاد پروژه و اقدام فقط با عنوان؛ هر مقدار نامعلوم «تعیین‌نشده» می‌ماند و حدس زده نمی‌شود.

export type FieldType =
  | "text"
  | "textarea"
  | "select"
  | "date"
  | "money"
  | "number"
  | "ref"
  | "refs"
  | "person"
  | "bool"
  | "email"
  | "phone"
  | "currency";

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: readonly string[];
  ref?: CollectionKey;
  required?: boolean;
  list?: boolean;
  help?: string;
  full?: boolean;
  section?: string;
  /** پس از ثبت اولیه فقط با ذکر دلیل قابل تغییر است (مثل موعد مبنا) */
  guarded?: boolean;
  hideInForm?: boolean;
  /** متن ذخیره می‌شود، ولی ورودی شناسه رکوردهای همان پروژه را پیشنهاد می‌دهد */
  idRef?: boolean;
  /** گزینه‌ها از تنظیمات خوانده می‌شوند (انواع پروژه = کلیدهای چرخه عمر) */
  dynamic?: "projectTypes";
}

export interface EntityDef {
  key: CollectionKey;
  label: string;
  single: string;
  prefix: string;
  /** پیشوندهای شناسه نسخه ۱ که پس از مهاجرت در همین مجموعه‌اند */
  legacyPrefixes?: string[];
  titleField: string;
  /** پیوند به پروژه پشتیبانی می‌شود */
  project: boolean;
  /** پیوند به پروژه اجباری است (مثلاً نقطه عطف) */
  projectRequired?: boolean;
  statusField?: string;
  dateField?: string;
  finance?: boolean;
  /** رکوردهای قطعی به‌جای حذف، ابطال می‌شوند */
  voidable?: boolean;
  fields: FieldDef[];
  empty: string;
}

export const COLLECTIONS = [
  "objectives",
  "projects",
  "organizations",
  "contacts",
  "actions",
  "milestones",
  "events",
  "decisions",
  "risks",
  "contracts",
  "billing",
  "budgets",
  "commitments",
  "expenses",
  "invoices",
  "receipts",
  "payments",
  "renewals",
  "sources",
  "imports",
  "references",
] as const;
export type CollectionKey = (typeof COLLECTIONS)[number];

/* ---------- گزینه‌های مشترک ---------- */

export const UNSET = "تعیین‌نشده";
export const UNKNOWN = "نامعلوم";
export const NOT_APPLICABLE = "موضوعیت ندارد";

export interface StageDef {
  key: string;
  label: string;
  /** شرط‌های عبور؛ خالی یعنی عبور آزاد */
  gate: string[];
}

/** مراحل تجاری (همان دروازه‌های نسخه ۱ برای پروژه‌های تجاری حفظ شده‌اند) */
export const COMMERCIAL_STAGES: StageDef[] = [
  { key: "opportunity", label: "فرصت و معرفی", gate: ["صاحب پیگیری مشخص است", "هدف گفت‌وگو مشخص است"] },
  {
    key: "discovery",
    label: "شناخت و طراحی",
    gate: ["مسئله‌ها توسط مشتری تأیید شده‌اند", "اولویت‌ها تأیید شده‌اند", "محدودیت‌ها تأیید شده‌اند", "تأیید هزینه اجرا (تصمیم مستقل)", "مجوز داده برای اجرا (تصمیم مستقل)"],
  },
  { key: "execution", label: "اجرا", gate: ["آزمون بسته‌های کاری انجام شده", "بسته کاری توسط مشتری پذیرفته شده"] },
  { key: "deployment", label: "استقرار، آزمون و آموزش", gate: ["صورت‌جلسه تحویل ثبت شده", "پذیرش توسط فرد مجاز مشتری"] },
  { key: "support", label: "پشتیبانی و توسعه", gate: ["توافق هر توسعه جدید ثبت شده"] },
  { key: "closure", label: "اختتام / توقف", gate: [] },
];

export const PROJECT_TYPES = ["تجاری", "نهادی و انجمنی", "پژوهشی", "داخلی شرکت", "سایر"] as const;

/** چرخه عمر پیش‌فرض هر نوع پروژه؛ در تنظیمات قابل تغییر است */
export const DEFAULT_LIFECYCLES: Record<string, StageDef[]> = {
  تجاری: COMMERCIAL_STAGES,
  "نهادی و انجمنی": [
    { key: "idea", label: "ایده و هدف", gate: [] },
    { key: "drafting", label: "تدوین و هماهنگی", gate: [] },
    { key: "advocacy", label: "رایزنی و پیگیری", gate: [] },
    { key: "running", label: "اجرا", gate: [] },
    { key: "stabilize", label: "تثبیت", gate: [] },
    { key: "closure", label: "اختتام / توقف", gate: [] },
  ],
  پژوهشی: [
    { key: "framing", label: "تعریف مسئله", gate: [] },
    { key: "design", label: "طراحی", gate: [] },
    { key: "running", label: "اجرا", gate: [] },
    { key: "analysis", label: "تحلیل", gate: [] },
    { key: "transfer", label: "انتشار و انتقال", gate: [] },
    { key: "closure", label: "اختتام / توقف", gate: [] },
  ],
  "داخلی شرکت": [
    { key: "idea", label: "ایده", gate: [] },
    { key: "planning", label: "برنامه‌ریزی", gate: [] },
    { key: "running", label: "اجرا", gate: [] },
    { key: "stabilize", label: "تثبیت", gate: [] },
    { key: "closure", label: "اختتام / توقف", gate: [] },
  ],
  سایر: [
    { key: "start", label: "شروع", gate: [] },
    { key: "running", label: "اجرا", gate: [] },
    { key: "closure", label: "اختتام / توقف", gate: [] },
  ],
};

export const PROJECT_LEVELS = ["طرح", "پروژه", "زیرپروژه", "جریان کاری"] as const;
export const PROJECT_STATUS = ["فعال", "منتظر دیگران", "متوقف", "مختومه", "لغوشده"];
export const PRIORITY = ["بالا", "متوسط", "پایین", UNSET];

export const ACTION_STATUS = ["باز", "در حال انجام", "منتظر دیگران", "مسدود", "گزارش انجام", "انجام‌شده", "لغوشده"];
/** «گزارش انجام» یعنی تیم گزارش داده ولی بنیان‌گذار هنوز تأیید نکرده؛ پس هنوز باز است */
export const ACTION_OPEN = ["باز", "در حال انجام", "منتظر دیگران", "مسدود", "گزارش انجام"];
export const ACTION_KINDS = ["اقدام", "پیگیری", "پشتیبانی", "تمدید", "یادآوری"];

export const MILESTONE_STATUS = ["برنامه‌ریزی", "در حال انجام", "گزارش تکمیل", "در انتظار پذیرش", "پذیرفته‌شده", "ردشده", "لغوشده"];
export const MILESTONE_ACCEPTED = "پذیرفته‌شده";

export const DECISION_KINDS = ["تصمیم", "تأیید", "تغییر دامنه"];
export const DECISION_STATUS = ["پیشنهاد", "در انتظار تصمیم", "مصوب", "رد", "نیازمند اصلاح", "پس‌گرفته‌شده", "جایگزین‌شده", "لغوشده"];
/** وضعیت‌هایی که هنوز تصمیم بنیان‌گذار را می‌خواهند */
export const DECISION_PENDING = ["پیشنهاد", "در انتظار تصمیم", "نیازمند اصلاح"];

export const EVENT_KINDS = ["جلسه", "گزارش", "رویداد", "تماس", "یادداشت", "پیام"];
export const ORG_KINDS = ["مشتری", "شریک", "نهاد / انجمن", "تأمین‌کننده", "سرمایه‌گذار", "سایر"];
export const RELATIONSHIP_STAGES = ["شناسایی", "معرفی اولیه", "گفت‌وگوی شناخت", "پیشنهاد همکاری", "مذاکره", "تبدیل به پروژه", "رابطه جاری", "عدم ادامه"];
export const CONFIDENTIALITY = ["عادی", "داخلی", "محرمانه"];
export const SOURCE_KINDS = ["فایل", "یادداشت", "متن چسبانده", "خروجی تلگرام", "خلاصه ChatGPT", "فایل پوشه محلی", "پیوند"];
export const REFERENCE_KINDS = ["مسئله", "نیازمندی و شاخص", "تطبیق با هسته", "دمو", "آزمون و پذیرش"];

export const ENTITIES: Record<CollectionKey, EntityDef> = {
  objectives: {
    key: "objectives",
    label: "اهداف و اولویت‌ها",
    single: "هدف",
    prefix: "OB",
    titleField: "title",
    project: false,
    statusField: "status",
    dateField: "targetDate",
    empty: "هدف شرکت را با یک عنوان ثبت کنید؛ پروژه‌ها و نقاط عطف بعداً به آن وصل می‌شوند.",
    fields: [
      { key: "title", label: "عنوان هدف", type: "text", required: true, list: true, full: true },
      { key: "kind", label: "نوع", type: "select", options: ["هدف شرکت", "اولویت", "نتیجه کلیدی"], list: true },
      { key: "status", label: "وضعیت", type: "select", options: ["فعال", "محقق‌شده", "کنار گذاشته", "متوقف"], list: true },
      { key: "priority", label: "اولویت", type: "select", options: PRIORITY, list: true },
      { key: "parentId", label: "زیرمجموعه هدف", type: "ref", ref: "objectives" },
      { key: "owner", label: "مسئول", type: "person" },
      { key: "horizon", label: "افق زمانی", type: "text", help: "مثلاً «پایان ۱۴۰۵» یا «سه ماه آینده»" },
      { key: "targetDate", label: "تاریخ هدف", type: "date", list: true },
      { key: "outcome", label: "نتیجه مورد انتظار", type: "textarea", full: true },
      { key: "evidence", label: "شاهد تحقق", type: "textarea", full: true, help: "فقط شاهد واقعی؛ امتیاز ساختگی ثبت نمی‌شود." },
      { key: "description", label: "توضیح", type: "textarea", full: true },
    ],
  },
  projects: {
    key: "projects",
    label: "طرح‌ها و پروژه‌ها",
    single: "پروژه",
    prefix: "PR",
    titleField: "title",
    project: false,
    statusField: "status",
    empty: "طرح یا پروژه را فقط با عنوان بسازید؛ مشتری، قرارداد و درآمد لازم نیست.",
    fields: [
      { key: "title", label: "عنوان", type: "text", required: true, list: true, full: true },
      { key: "type", label: "نوع", type: "select", options: PROJECT_TYPES, dynamic: "projectTypes", list: true },
      { key: "level", label: "سطح", type: "select", options: PROJECT_LEVELS },
      { key: "parentId", label: "زیرمجموعه", type: "ref", ref: "projects", help: "برای زیرپروژه یا جریان کاری" },
      { key: "status", label: "وضعیت", type: "select", options: PROJECT_STATUS, list: true },
      { key: "stage", label: "مرحله", type: "text", hideInForm: true, list: true },
      { key: "owner", label: "مسئول", type: "person", list: true },
      { key: "objectiveIds", label: "اهداف مرتبط", type: "refs", ref: "objectives" },
      { key: "organizationId", label: "سازمان طرف همکاری", type: "ref", ref: "organizations" },
      { key: "startDate", label: "تاریخ شروع", type: "date", section: "جزئیات" },
      { key: "targetDate", label: "تاریخ هدف", type: "date", section: "جزئیات" },
      { key: "summary", label: "خلاصه و چرایی", type: "textarea", full: true, section: "جزئیات" },
      { key: "folderPath", label: "پوشه فنی محلی (فقط پیوند)", type: "text", full: true, section: "جزئیات", help: "اسناد فنی در همان پوشه می‌مانند؛ SNP فقط پیوند را نگه می‌دارد." },
      { key: "confidential", label: "محرمانه (در گزارش بیرونی حذف شود)", type: "bool", section: "جزئیات" },
      { key: "weightsApproved", label: "وزن نقاط عطف مصوب است", type: "bool", section: "سنجش پیشرفت", help: "تا وزن‌ها مصوب نشده‌اند، درصد پیشرفت نمایش داده نمی‌شود." },
      { key: "weightMethod", label: "روش تعیین وزن", type: "text", section: "سنجش پیشرفت" },
    ],
  },
  organizations: {
    key: "organizations",
    label: "سازمان‌ها و فرصت‌ها",
    single: "سازمان",
    prefix: "OR",
    legacyPrefixes: ["CL"],
    titleField: "name",
    project: false,
    statusField: "relationshipStage",
    empty: "سازمان را با نام ثبت کنید؛ مشتری، شریک، نهاد یا تأمین‌کننده.",
    fields: [
      { key: "name", label: "نام", type: "text", required: true, list: true },
      { key: "kind", label: "نوع رابطه", type: "select", options: ORG_KINDS, list: true },
      { key: "relationshipStage", label: "مرحله رابطه / فرصت", type: "select", options: RELATIONSHIP_STAGES, list: true },
      { key: "owner", label: "مسئول پیگیری", type: "person", list: true },
      { key: "industry", label: "حوزه", type: "text" },
      { key: "legalName", label: "نام حقوقی", type: "text" },
      { key: "goal", label: "هدف رابطه", type: "textarea", full: true },
      { key: "confidentiality", label: "محدودیت محرمانگی", type: "textarea", full: true, section: "جزئیات" },
      { key: "continueReason", label: "دلیل ادامه / عدم ادامه", type: "textarea", full: true, section: "جزئیات" },
      { key: "notes", label: "یادداشت", type: "textarea", full: true, section: "جزئیات" },
    ],
  },
  contacts: {
    key: "contacts",
    label: "افراد",
    single: "فرد",
    prefix: "CN",
    titleField: "name",
    project: false,
    empty: "اعضای تیم و طرف‌های بیرونی را با نام ثبت کنید. هیچ‌کس لازم نیست وارد برنامه شود.",
    fields: [
      { key: "name", label: "نام", type: "text", required: true, list: true },
      { key: "isTeam", label: "عضو تیم شرکت", type: "bool", list: true },
      { key: "role", label: "نقش", type: "text", list: true },
      { key: "organizationId", label: "سازمان", type: "ref", ref: "organizations", list: true },
      { key: "phone", label: "تلفن", type: "phone" },
      { key: "email", label: "ایمیل", type: "email" },
      { key: "telegram", label: "تلگرام", type: "text" },
      { key: "aliases", label: "نام‌های دیگر (با ویرگول)", type: "text", help: "برای تشخیص نام در گزارش‌های واردشده" },
      { key: "notes", label: "یادداشت", type: "textarea", full: true },
    ],
  },
  actions: {
    key: "actions",
    label: "اقدام‌ها و پیگیری‌ها",
    single: "اقدام",
    prefix: "AC",
    legacyPrefixes: ["TK", "ST"],
    titleField: "title",
    project: true,
    statusField: "status",
    dateField: "due",
    empty: "اقدام را فقط با عنوان ثبت کنید؛ مسئول و موعد نامعلوم آشکارا علامت می‌خورند.",
    fields: [
      { key: "title", label: "عنوان اقدام", type: "text", required: true, list: true, full: true },
      { key: "status", label: "وضعیت", type: "select", options: ACTION_STATUS, list: true },
      { key: "owner", label: "مسئول", type: "person", list: true },
      { key: "due", label: "موعد", type: "date", list: true },
      { key: "plannedFor", label: "برنامه‌ریزی برای روز", type: "date", help: "روزی که می‌خواهید به آن بپردازید (با موعد فرق دارد)" },
      { key: "waitingOn", label: "منتظر چه کسی", type: "person", list: true },
      { key: "waitingSince", label: "منتظر از تاریخ", type: "date" },
      { key: "kind", label: "نوع", type: "select", options: ACTION_KINDS },
      { key: "priority", label: "اولویت", type: "select", options: PRIORITY },
      { key: "milestoneId", label: "نقطه عطف مرتبط", type: "ref", ref: "milestones", section: "جزئیات" },
      { key: "organizationId", label: "سازمان مرتبط", type: "ref", ref: "organizations", section: "جزئیات" },
      { key: "dueBaseline", label: "موعد مبنا", type: "date", guarded: true, section: "جزئیات", help: "پس از ثبت، فقط با ذکر دلیل تغییر می‌کند." },
      { key: "dependsOn", label: "وابسته به اقدام‌های", type: "refs", ref: "actions", section: "جزئیات" },
      { key: "description", label: "شرح", type: "textarea", full: true, section: "جزئیات" },
      { key: "evidence", label: "شاهد انجام", type: "text", full: true, section: "جزئیات" },
      { key: "sourceIds", label: "منابع", type: "refs", ref: "sources", hideInForm: true },
    ],
  },
  milestones: {
    key: "milestones",
    label: "نقاط عطف و خروجی‌ها",
    single: "نقطه عطف",
    prefix: "MS",
    legacyPrefixes: ["DL"],
    titleField: "title",
    project: true,
    projectRequired: true,
    statusField: "status",
    dateField: "due",
    empty: "نقطه عطف مبنای سنجش پیشرفت است. «گزارش تکمیل» با «پذیرفته‌شده» یکی نیست.",
    fields: [
      { key: "title", label: "عنوان", type: "text", required: true, list: true, full: true },
      { key: "status", label: "وضعیت", type: "select", options: MILESTONE_STATUS, list: true },
      { key: "due", label: "موعد", type: "date", list: true },
      { key: "owner", label: "مسئول", type: "person", list: true },
      { key: "acceptedBy", label: "پذیرنده", type: "text", help: "برای «پذیرفته‌شده» لازم است" },
      { key: "acceptedAt", label: "تاریخ پذیرش", type: "date" },
      { key: "acceptanceEvidence", label: "شاهد پذیرش", type: "text", full: true },
      { key: "weight", label: "وزن مصوب", type: "number", section: "جزئیات", help: "اگر وزن تصویب نشده، خالی بگذارید." },
      { key: "objectiveId", label: "هدف مرتبط", type: "ref", ref: "objectives", section: "جزئیات" },
      { key: "dueBaseline", label: "موعد مبنا", type: "date", guarded: true, section: "جزئیات" },
      { key: "description", label: "شرح", type: "textarea", full: true, section: "جزئیات" },
    ],
  },
  events: {
    key: "events",
    label: "رویدادها و جلسات",
    single: "رویداد",
    prefix: "EV",
    legacyPrefixes: ["MT"],
    titleField: "title",
    project: true,
    statusField: "kind",
    dateField: "eventDate",
    empty: "رویداد مهم، جلسه یا گزارش. تاریخ رویداد با تاریخ ثبت یکی نیست.",
    fields: [
      { key: "title", label: "عنوان", type: "text", required: true, list: true, full: true },
      { key: "kind", label: "نوع", type: "select", options: EVENT_KINDS, list: true },
      { key: "eventDate", label: "تاریخ رویداد", type: "date", list: true, help: "تاریخی که رخ داده؛ اگر نمی‌دانید خالی بماند." },
      { key: "material", label: "رویداد مهم (در خط زمانی پروژه)", type: "bool" },
      { key: "organizationId", label: "سازمان", type: "ref", ref: "organizations" },
      { key: "participants", label: "شرکت‌کنندگان", type: "text", full: true },
      { key: "reportedBy", label: "گزارش‌دهنده", type: "person" },
      { key: "summary", label: "خلاصه", type: "textarea", full: true },
      { key: "findings", label: "یافته‌ها", type: "textarea", full: true, section: "جزئیات جلسه" },
      { key: "proposals", label: "پیشنهادها (مطرح‌شده، نه توافق‌شده)", type: "textarea", full: true, section: "جزئیات جلسه" },
      { key: "ambiguities", label: "ابهام‌ها", type: "textarea", full: true, section: "جزئیات جلسه" },
      { key: "sourceIds", label: "منابع", type: "refs", ref: "sources", hideInForm: true },
    ],
  },
  decisions: {
    key: "decisions",
    label: "تصمیم‌ها و تأییدها",
    single: "تصمیم",
    prefix: "DC",
    legacyPrefixes: ["AP", "CR"],
    titleField: "subject",
    project: true,
    statusField: "status",
    dateField: "date",
    empty: "تصمیم پیشنهادی تا تأیید شما «مصوب» نمی‌شود. اصلاح تصمیم مصوب نسخه جدید می‌سازد.",
    fields: [
      { key: "subject", label: "موضوع", type: "text", required: true, list: true, full: true },
      { key: "kind", label: "نوع", type: "select", options: DECISION_KINDS, list: true },
      { key: "status", label: "وضعیت", type: "select", options: DECISION_STATUS, list: true },
      { key: "decision", label: "متن تصمیم / درخواست", type: "textarea", full: true },
      { key: "neededBy", label: "تصمیم تا تاریخ", type: "date", list: true },
      { key: "decider", label: "تصمیم‌گیر", type: "person", list: true },
      { key: "requester", label: "درخواست‌کننده", type: "person" },
      { key: "date", label: "تاریخ تصمیم", type: "date" },
      { key: "options", label: "گزینه‌ها", type: "textarea", section: "جزئیات" },
      { key: "reason", label: "دلیل", type: "textarea", section: "جزئیات" },
      { key: "authority", label: "حدود اختیار", type: "text", section: "جزئیات" },
      { key: "affected", label: "رکوردهای متأثر", type: "text", idRef: true, section: "جزئیات" },
      { key: "impact", label: "اثر بر دامنه، زمان، هزینه", type: "textarea", full: true, section: "جزئیات" },
      { key: "eventId", label: "جلسه / رویداد", type: "ref", ref: "events", section: "جزئیات" },
      { key: "source", label: "منبع", type: "text", section: "جزئیات" },
      { key: "supersedes", label: "جایگزین تصمیم", type: "ref", ref: "decisions", hideInForm: true },
    ],
  },
  risks: {
    key: "risks",
    label: "ریسک‌ها و موانع",
    single: "ریسک / مانع",
    prefix: "RK",
    titleField: "description",
    project: true,
    statusField: "status",
    dateField: "due",
    empty: "ریسک رخداد احتمالی است؛ مانع رخداد واقعی که کار را متوقف کرده.",
    fields: [
      { key: "description", label: "شرح", type: "textarea", required: true, list: true, full: true },
      { key: "kind", label: "نوع", type: "select", options: ["ریسک", "مانع"], list: true },
      { key: "status", label: "وضعیت", type: "select", options: ["باز", "در حال رسیدگی", "بسته"], list: true },
      { key: "owner", label: "مالک", type: "person", list: true },
      { key: "due", label: "موعد رسیدگی", type: "date", list: true },
      { key: "probability", label: "احتمال (۱ تا ۵)", type: "select", options: ["۱", "۲", "۳", "۴", "۵", UNSET] },
      { key: "impact", label: "اثر (۱ تا ۵)", type: "select", options: ["۱", "۲", "۳", "۴", "۵", UNSET] },
      { key: "response", label: "پاسخ / اقدام بعدی", type: "textarea", full: true },
      { key: "blockedActions", label: "اقدام‌های متوقف", type: "refs", ref: "actions" },
      { key: "startedAt", label: "زمان آغاز", type: "date" },
    ],
  },
  contracts: {
    key: "contracts",
    label: "قراردادها و توافق‌ها",
    single: "قرارداد",
    prefix: "CT",
    titleField: "title",
    project: true,
    statusField: "status",
    finance: true,
    empty: "قرارداد یا توافق مالی با نسخه. فقط قرارداد «امضاشده» در «مبلغ توافق‌شده» شمرده می‌شود.",
    fields: [
      { key: "title", label: "عنوان", type: "text", required: true, list: true },
      { key: "organizationId", label: "طرف قرارداد", type: "ref", ref: "organizations", list: true },
      { key: "status", label: "وضعیت", type: "select", options: ["پیش‌نویس", "در بررسی", "امضاشده", "منقضی", "لغوشده"], list: true },
      { key: "direction", label: "جهت", type: "select", options: ["درآمدی (فروش)", "هزینه‌ای (خرید)"] },
      { key: "currency", label: "ارز", type: "currency" },
      { key: "baseAmount", label: "مبلغ پایه", type: "money", list: true },
      { key: "discount", label: "تخفیف", type: "money" },
      { key: "deductions", label: "کسورات", type: "money" },
      { key: "signedAt", label: "تاریخ امضا", type: "date" },
      { key: "endDate", label: "تاریخ پایان / تمدید", type: "date", list: true },
      { key: "docVersion", label: "نسخه سند", type: "text", section: "جزئیات" },
      { key: "scope", label: "دامنه و خروجی‌ها", type: "textarea", full: true, section: "جزئیات" },
      { key: "obligations", label: "تعهدات طرفین", type: "textarea", full: true, section: "جزئیات" },
      { key: "notes", label: "یادداشت", type: "textarea", full: true, section: "جزئیات" },
    ],
  },
  billing: {
    key: "billing",
    label: "برنامه مطالبه",
    single: "مرحله مطالبه",
    prefix: "BS",
    titleField: "milestone",
    project: true,
    statusField: "status",
    dateField: "due",
    finance: true,
    empty: "پذیرش نقطه عطف فقط «آماده بررسی مطالبه» می‌سازد؛ صورتحساب خودکار صادر نمی‌شود.",
    fields: [
      { key: "milestone", label: "عنوان مرحله", type: "text", required: true, list: true },
      { key: "contractId", label: "قرارداد", type: "ref", ref: "contracts" },
      { key: "currency", label: "ارز", type: "currency" },
      { key: "amount", label: "مبلغ وعده‌شده", type: "money", list: true },
      { key: "due", label: "سررسید", type: "date", list: true },
      { key: "milestoneId", label: "نقطه عطف شرط", type: "ref", ref: "milestones" },
      { key: "condition", label: "شرط قراردادی", type: "text" },
      { key: "status", label: "وضعیت", type: "select", options: ["در انتظار شرط", "آماده بررسی مطالبه", "صورتحساب شده", "لغوشده"], list: true },
    ],
  },
  budgets: {
    key: "budgets",
    label: "بودجه",
    single: "ردیف بودجه",
    prefix: "BG",
    titleField: "category",
    project: true,
    finance: true,
    empty: "بودجه مصوب شرکت یا پروژه با دوره.",
    fields: [
      { key: "category", label: "دسته", type: "text", required: true, list: true },
      { key: "currency", label: "ارز", type: "currency" },
      { key: "amount", label: "مبلغ مصوب", type: "money", list: true },
      { key: "period", label: "دوره", type: "text", list: true },
      { key: "budgetVersion", label: "نسخه", type: "text" },
    ],
  },
  commitments: {
    key: "commitments",
    label: "تعهدات هزینه",
    single: "تعهد هزینه",
    prefix: "CM",
    titleField: "title",
    project: true,
    statusField: "status",
    dateField: "due",
    finance: true,
    voidable: true,
    empty: "مبلغ تأییدشده‌ای که هنوز پرداخت نشده. با «تبدیل به هزینه» دوباره شمرده نمی‌شود.",
    fields: [
      { key: "title", label: "شرح", type: "text", required: true, list: true },
      { key: "currency", label: "ارز", type: "currency" },
      { key: "amount", label: "مبلغ", type: "money", list: true, required: true },
      { key: "due", label: "موعد", type: "date", list: true },
      { key: "category", label: "دسته", type: "text" },
      { key: "reference", label: "مرجع", type: "text" },
      { key: "approvedBy", label: "تأییدکننده", type: "person" },
      { key: "status", label: "وضعیت", type: "select", options: ["باز", "تبدیل‌شده به هزینه", "ابطال‌شده"], list: true, hideInForm: true },
      { key: "expenseId", label: "هزینه ثبت‌شده", type: "ref", ref: "expenses", hideInForm: true },
    ],
  },
  expenses: {
    key: "expenses",
    label: "هزینه‌ها",
    single: "هزینه",
    prefix: "EX",
    titleField: "title",
    project: true,
    statusField: "status",
    dateField: "date",
    finance: true,
    voidable: true,
    empty: "اصلاح هزینه قطعی با ابطال و ثبت اصلاحیه انجام می‌شود.",
    fields: [
      { key: "title", label: "شرح", type: "text", required: true, list: true },
      { key: "currency", label: "ارز", type: "currency" },
      { key: "amount", label: "مبلغ", type: "money", list: true, required: true },
      { key: "date", label: "تاریخ", type: "date", list: true },
      { key: "status", label: "وضعیت", type: "select", options: ["ثبت‌شده", "تأییدشده", "ابطال‌شده"], list: true },
      { key: "category", label: "دسته", type: "text" },
      { key: "payee", label: "ذی‌نفع", type: "text" },
      { key: "evidence", label: "مدرک", type: "text" },
      { key: "approvedBy", label: "تأییدکننده", type: "person" },
      { key: "commitmentId", label: "از تعهد", type: "ref", ref: "commitments", hideInForm: true },
    ],
  },
  invoices: {
    key: "invoices",
    label: "صورتحساب‌ها",
    single: "صورتحساب",
    prefix: "IN",
    titleField: "number",
    project: true,
    statusField: "status",
    dateField: "due",
    finance: true,
    voidable: true,
    empty: "صدور صورتحساب با دریافت پول یکی نیست. مانده = مبلغ نهایی − دریافت‌های تخصیص‌یافته.",
    fields: [
      { key: "number", label: "شماره صورتحساب", type: "text", required: true, list: true },
      { key: "organizationId", label: "طرف حساب", type: "ref", ref: "organizations", list: true },
      { key: "currency", label: "ارز", type: "currency" },
      { key: "amount", label: "مبلغ", type: "money", list: true, required: true },
      { key: "adjustments", label: "تعدیلات (+/−)", type: "money" },
      { key: "date", label: "تاریخ صدور", type: "date" },
      { key: "due", label: "سررسید", type: "date", list: true },
      { key: "status", label: "وضعیت", type: "select", options: ["پیش‌نویس", "تأییدشده", "صادرشده", "ارسال‌شده", "ابطال‌شده"], list: true },
      { key: "billingId", label: "از برنامه مطالبه", type: "ref", ref: "billing" },
      { key: "accountingRef", label: "مرجع حسابداری", type: "text" },
    ],
  },
  receipts: {
    key: "receipts",
    label: "دریافت‌ها",
    single: "دریافت",
    prefix: "RC",
    titleField: "title",
    project: true,
    statusField: "status",
    dateField: "date",
    finance: true,
    voidable: true,
    empty: "دریافت واقعی پول. مبلغ تخصیص‌نیافته، پیش‌دریافت محسوب می‌شود.",
    fields: [
      { key: "title", label: "شرح", type: "text", required: true, list: true },
      { key: "currency", label: "ارز", type: "currency" },
      { key: "amount", label: "مبلغ", type: "money", list: true, required: true },
      { key: "date", label: "تاریخ", type: "date", list: true },
      { key: "account", label: "حساب", type: "text" },
      { key: "evidence", label: "مدرک", type: "text" },
      { key: "status", label: "وضعیت", type: "select", options: ["ثبت‌شده", "ابطال‌شده"], list: true, hideInForm: true },
    ],
  },
  payments: {
    key: "payments",
    label: "پرداخت‌ها",
    single: "پرداخت",
    prefix: "PY",
    titleField: "title",
    project: true,
    statusField: "status",
    dateField: "date",
    finance: true,
    voidable: true,
    empty: "پرداخت واقعی با مدرک و تأییدکننده.",
    fields: [
      { key: "title", label: "شرح", type: "text", required: true, list: true },
      { key: "currency", label: "ارز", type: "currency" },
      { key: "amount", label: "مبلغ", type: "money", list: true, required: true },
      { key: "date", label: "تاریخ", type: "date", list: true },
      { key: "evidence", label: "مدرک", type: "text", required: true },
      { key: "approvedBy", label: "تأییدکننده", type: "person", required: true },
      { key: "account", label: "حساب", type: "text" },
      { key: "status", label: "وضعیت", type: "select", options: ["ثبت‌شده", "ابطال‌شده"], list: true, hideInForm: true },
    ],
  },
  renewals: {
    key: "renewals",
    label: "تمدیدها",
    single: "تمدید",
    prefix: "RN",
    titleField: "title",
    project: true,
    statusField: "status",
    dateField: "decisionDue",
    finance: true,
    empty: "قرارداد پشتیبانی، هاست، سرویس یا مجوز با موعد تصمیم و پرداخت.",
    fields: [
      { key: "title", label: "عنوان", type: "text", required: true, list: true },
      { key: "kind", label: "نوع", type: "select", options: ["قرارداد پشتیبانی", "هاست", "سرویس", "مجوز", "سایر"], list: true },
      { key: "decisionDue", label: "موعد تصمیم", type: "date", list: true },
      { key: "paymentDue", label: "موعد پرداخت", type: "date", list: true },
      { key: "currency", label: "ارز", type: "currency" },
      { key: "amount", label: "مبلغ", type: "money", list: true },
      { key: "status", label: "وضعیت", type: "select", options: ["در انتظار تصمیم", "تمدید شد", "تمدید نمی‌شود"], list: true },
      { key: "note", label: "توضیح", type: "textarea", full: true },
    ],
  },
  sources: {
    key: "sources",
    label: "منابع و اسناد",
    single: "منبع",
    prefix: "SR",
    legacyPrefixes: ["DOC"],
    titleField: "title",
    project: true,
    statusField: "kind",
    dateField: "capturedAt",
    empty: "فایل، یادداشت، خروجی تلگرام یا خلاصه ChatGPT. اسناد فنی در پوشه خودشان می‌مانند.",
    fields: [
      { key: "title", label: "عنوان", type: "text", required: true, list: true },
      { key: "kind", label: "نوع", type: "select", options: SOURCE_KINDS, list: true },
      { key: "confidentiality", label: "سطح محرمانگی", type: "select", options: CONFIDENTIALITY, list: true },
      { key: "documentDate", label: "تاریخ سند", type: "date", help: "تاریخ نوشته شدن سند؛ با تاریخ ثبت فرق دارد." },
      { key: "url", label: "پیوند / مسیر", type: "text", full: true },
      { key: "description", label: "شرح", type: "textarea", full: true },
    ],
  },
  imports: {
    key: "imports",
    label: "دسته‌های ورود",
    single: "دسته ورود",
    prefix: "IM",
    titleField: "title",
    project: false,
    statusField: "status",
    empty: "هر بار ورود اطلاعات و پیشنهادهای استخراج‌شده با تصمیم شما اینجا ثبت می‌شود.",
    fields: [
      { key: "title", label: "عنوان", type: "text", required: true, list: true },
      { key: "status", label: "وضعیت", type: "select", options: ["تأییدشده", "تأیید جزئی", "ردشده"], list: true, hideInForm: true },
    ],
  },
  references: {
    key: "references",
    label: "سوابق فنی پیشرفته",
    single: "سابقه فنی",
    prefix: "RF",
    legacyPrefixes: ["PB", "RQ", "FG", "DM", "TS"],
    titleField: "title",
    project: true,
    statusField: "kind",
    empty: "سوابق فنی نسخه قبل (مسئله، نیازمندی، تطبیق، دمو، آزمون). مستندات فنی جدید در پوشه‌های خودشان می‌مانند.",
    fields: [
      { key: "title", label: "عنوان", type: "text", required: true, list: true, full: true },
      { key: "kind", label: "نوع", type: "select", options: REFERENCE_KINDS, list: true },
      { key: "milestoneId", label: "نقطه عطف مرتبط", type: "ref", ref: "milestones" },
      { key: "state", label: "وضعیت", type: "text", list: true },
      { key: "body", label: "متن", type: "textarea", full: true },
    ],
  },
};

export const FIELD_MAP: Record<string, Record<string, FieldDef>> = Object.fromEntries(
  Object.values(ENTITIES).map((e) => [e.key, Object.fromEntries(e.fields.map((f) => [f.key, f]))]),
);

/** یافتن نوع رکورد از پیشوند شناسه (شامل شناسه‌های نسخه ۱ مثل TK-0001) */
export function collectionOfId(id: string): CollectionKey | undefined {
  const prefix = String(id || "").split("-")[0];
  return Object.values(ENTITIES).find((e) => e.prefix === prefix || e.legacyPrefixes?.includes(prefix))?.key;
}

/** وضعیت‌هایی که «بسته» به حساب می‌آیند (برای محاسبه عقب‌افتادگی) */
export const CLOSED_STATES = new Set([
  "انجام‌شده",
  "لغوشده",
  "بسته",
  "ابطال‌شده",
  "تبدیل‌شده به هزینه",
  "مختومه",
  "تمدید شد",
  "تمدید نمی‌شود",
  "صورتحساب شده",
  "جایگزین‌شده",
  "رد",
  "پس‌گرفته‌شده",
  "مصوب",
  "پذیرفته‌شده",
  "ردشده",
  "محقق‌شده",
  "کنار گذاشته",
]);

export function lifecycleFor(type: string | undefined, lifecycles: Record<string, StageDef[]>): StageDef[] {
  return (type && lifecycles[type]) || [];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function stageLabel(p: Record<string, any>, lifecycles: Record<string, StageDef[]>): string {
  if (!p.stage) return UNSET;
  const st = lifecycleFor(p.type, lifecycles).find((s) => s.key === p.stage);
  if (st) return st.label;
  for (const list of Object.values(lifecycles)) {
    const s = list.find((x) => x.key === p.stage);
    if (s) return s.label;
  }
  return p.stage;
}
