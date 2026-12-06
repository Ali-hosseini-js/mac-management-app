// تحلیل مدیریتی: همه اعداد از رکوردهای ثبت‌شده محاسبه می‌شوند و قاعده و شاهدشان همراهشان است.
// «نامعلوم» با «صفر» یکی نیست؛ درصد ساختگی، تاریخ حدسی و وضعیت سبز گمراه‌کننده ساخته نمی‌شود.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { AuditEvent, DB, Rec, Settings } from "./types";
import { ACTION_OPEN, DECISION_PENDING, ENTITIES, stageLabel, type CollectionKey } from "./schema";
import { diffDays, addDaysIso } from "./jalali";
import { financeSummary, invoiceBalance, isIssued, isVoid, live, nextAction, openBlockers, progress, type Progress } from "./calc";
import { normalizeFa } from "./text";

export type View = Pick<DB, "data" | "audit" | "settings">;

/** رکوردهای فعال در حالت داده فعلی (واقعی یا نمایشی) */
export function recs(db: View, c: CollectionKey): Rec[] {
  const demo = db.settings.mode === "demo";
  return (db.data[c] || []).filter((r) => r.demo === demo && live(r));
}

export const isOpen = (a: Rec) => ACTION_OPEN.includes(a.status || "باز");
const norm = (s?: string) => normalizeFa(s || "");

/* ---------------- اقدام‌ها ---------------- */

export type OwnerKind = "founder" | "delegated" | "unknown";

export function ownerKind(a: Rec, s: Settings): OwnerKind {
  if (!a.owner?.trim()) return "unknown";
  return norm(a.owner) === norm(s.userName) ? "founder" : "delegated";
}

export interface ActionBuckets {
  overdue: Rec[];
  today: Rec[];
  upcoming: Rec[];
  waiting: Rec[];
  blocked: Rec[];
  reported: Rec[];
  unscheduled: Rec[];
  later: Rec[];
}

/** دسته‌بندی اقدام‌های باز؛ هر اقدام فقط در یک دسته (به ترتیب اولویت) */
export function bucketActions(list: Rec[], today: string, horizonDays = 7): ActionBuckets {
  const b: ActionBuckets = { overdue: [], today: [], upcoming: [], waiting: [], blocked: [], reported: [], unscheduled: [], later: [] };
  const horizon = addDaysIso(today, horizonDays);
  for (const a of list.filter(isOpen)) {
    if (a.status === "گزارش انجام") b.reported.push(a);
    else if (a.due && a.due < today) b.overdue.push(a);
    else if (a.status === "مسدود") b.blocked.push(a);
    else if (a.status === "منتظر دیگران") b.waiting.push(a);
    else if (a.due === today || a.plannedFor === today || (a.plannedFor && a.plannedFor < today)) b.today.push(a);
    else if (a.due && a.due <= horizon) b.upcoming.push(a);
    else if (!a.due && !a.plannedFor) b.unscheduled.push(a);
    else b.later.push(a);
  }
  const byDue = (x: Rec, y: Rec) => (x.due || x.plannedFor || "9999").localeCompare(y.due || y.plannedFor || "9999") || x.createdAt.localeCompare(y.createdAt);
  for (const k of Object.keys(b) as (keyof ActionBuckets)[]) b[k].sort(byDue);
  return b;
}

/* ---------------- انتظار ---------------- */

export interface WaitingItem {
  rec: Rec;
  collection: CollectionKey;
  party: string;
  /** null یعنی تاریخ شروع انتظار معلوم نیست */
  days: number | null;
  rule: string;
}

export function waitingItems(db: View, today: string): WaitingItem[] {
  const out: WaitingItem[] = [];
  for (const a of recs(db, "actions")) {
    if (!isOpen(a)) continue;
    if (a.status !== "منتظر دیگران" && !a.waitingOn) continue;
    const since = a.waitingSince;
    out.push({ rec: a, collection: "actions", party: a.waitingOn || "نامعلوم", days: since ? diffDays(today, since) : null, rule: since ? "از «منتظر از تاریخ» ثبت‌شده" : "تاریخ شروع انتظار ثبت نشده؛ مدت نامعلوم" });
  }
  for (const m of recs(db, "milestones")) {
    if (m.status !== "در انتظار پذیرش") continue;
    const p = db.data.projects.find((x) => x.id === m.projectId);
    const org = p?.organizationId ? db.data.organizations.find((o) => o.id === p.organizationId)?.name : undefined;
    const since = statusSince(db, m.id, "status", "در انتظار پذیرش");
    out.push({ rec: m, collection: "milestones", party: org || "پذیرنده نامعلوم", days: since ? diffDays(today, since.slice(0, 10)) : null, rule: since ? "از زمان ثبت وضعیت «در انتظار پذیرش» در سوابق" : "زمان شروع انتظار در سوابق نیست" });
  }
  for (const k of openBlockers({ data: db.data }).filter((r) => r.demo === (db.settings.mode === "demo"))) {
    out.push({ rec: k, collection: "risks", party: k.owner || "مالک نامعلوم", days: k.startedAt ? diffDays(today, k.startedAt) : null, rule: k.startedAt ? "از «زمان آغاز» مانع" : "زمان آغاز مانع ثبت نشده" });
  }
  return out.sort((a, b) => (b.days ?? -1) - (a.days ?? -1));
}

/** زمان ثبت یک مقدار مشخص برای فیلد (از سوابق تغییرات) */
export function statusSince(db: Pick<DB, "audit">, recordId: string, field: string, value: string): string | undefined {
  for (let i = db.audit.length - 1; i >= 0; i--) {
    const e = db.audit[i];
    if (e.recordId !== recordId) continue;
    const ch = e.changes?.find((c) => c.field === field);
    if (ch && ch.after === value) return e.at;
  }
  return undefined;
}

/* ---------------- تازگی و وضعیت پروژه ---------------- */

const MEANINGFUL_FIELDS = new Set(["status", "stage", "due", "acceptedAt", "decision", "eventDate", "waitingOn", "blockedActions"]);
const MEANINGFUL_OPS = new Set(["create", "stage", "void", "import"]);

export interface Freshness {
  last: string | null;
  days: number | null;
  stale: boolean;
  basis: string;
  rule: string;
}

/** آخرین به‌روزرسانی معنادار: رویداد مهم، تغییر وضعیت/مرحله/موعد یا ثبت رکورد تازه — نه ویرایش جزئی */
export function freshness(db: View, p: Rec, today: string): Freshness {
  let last: string | null = null;
  let basis = "";
  const consider = (d: string | undefined, why: string) => {
    if (d && (!last || d > last)) {
      last = d;
      basis = why;
    }
  };
  for (const e of recs(db, "events")) if (e.projectId === p.id && e.eventDate && e.eventDate <= today) consider(e.eventDate, `رویداد ${e.id}`);
  const projectRecIds = new Set<string>([p.id]);
  for (const c of ["actions", "milestones", "decisions", "risks", "events"] as CollectionKey[]) for (const r of db.data[c]) if (r.projectId === p.id) projectRecIds.add(r.id);
  for (const ev of db.audit) {
    if (!ev.recordId || !projectRecIds.has(ev.recordId)) continue;
    const meaningful = MEANINGFUL_OPS.has(ev.op) || (ev.changes || []).some((c) => MEANINGFUL_FIELDS.has(c.field));
    if (meaningful) consider(ev.at.slice(0, 10), `${ev.summary}`);
  }
  const staleDays = db.settings.staleDays || 14;
  const days = last ? diffDays(today, last) : null;
  return {
    last,
    days,
    stale: days === null ? true : days > staleDays,
    basis,
    rule: `آخرین رویداد مهم یا تغییر وضعیت/مرحله/موعد در پروژه؛ بیش از ${staleDays} روز = راکد`,
  };
}

export interface ProjectStatus {
  p: Rec;
  stage: string;
  next?: Rec;
  latestEvent?: Rec;
  deadline?: { date: string; what: string; id: string };
  waiting: string[];
  openRisks: number;
  blockers: Rec[];
  overdue: Rec[];
  pendingDecisions: Rec[];
  progress: Progress;
  freshness: Freshness;
  openActions: number;
  owner?: string;
  orgName?: string;
  attention: string[];
}

export function projectStatus(db: View, p: Rec, today: string): ProjectStatus {
  const acts = recs(db, "actions").filter((a) => a.projectId === p.id);
  const open = acts.filter(isOpen);
  const ms = recs(db, "milestones").filter((m) => m.projectId === p.id);
  const evs = recs(db, "events").filter((e) => e.projectId === p.id).sort((a, b) => (b.eventDate || b.createdAt).localeCompare(a.eventDate || a.createdAt));
  const latestEvent = evs.find((e) => e.material) || evs[0];
  const nextMs = ms.filter((m) => m.due && !["پذیرفته‌شده", "ردشده", "لغوشده"].includes(m.status)).sort((a, b) => a.due.localeCompare(b.due))[0];
  const deadline = nextMs ? { date: nextMs.due, what: nextMs.title, id: nextMs.id } : p.targetDate ? { date: p.targetDate, what: "تاریخ هدف پروژه", id: p.id } : undefined;
  const waiting = [...new Set(open.filter((a) => a.status === "منتظر دیگران" || a.waitingOn).map((a) => a.waitingOn || "نامعلوم"))];
  if (ms.some((m) => m.status === "در انتظار پذیرش")) waiting.push("پذیرش نقطه عطف");
  const blockers = openBlockers({ data: db.data }, p.id);
  const overdue = [...open.filter((a) => a.due && a.due < today), ...ms.filter((m) => m.due && m.due < today && !["پذیرفته‌شده", "ردشده", "لغوشده"].includes(m.status))];
  const pendingDecisions = recs(db, "decisions").filter((d) => d.projectId === p.id && DECISION_PENDING.includes(d.status));
  const fr = freshness(db, p, today);
  const attention: string[] = [];
  if (overdue.length) attention.push(`${overdue.length} مورد عقب‌افتاده`);
  if (blockers.length) attention.push(`${blockers.length} مانع باز`);
  if (pendingDecisions.length) attention.push(`${pendingDecisions.length} تصمیم در انتظار`);
  if (["فعال", "منتظر دیگران"].includes(p.status) && fr.stale) attention.push(fr.days === null ? "بدون رویداد یا تغییر معنادار" : `${fr.days} روز بدون تغییر معنادار`);
  if (["فعال", "منتظر دیگران"].includes(p.status) && !open.length) attention.push("اقدام بعدی ثبت نشده");
  return {
    p,
    stage: stageLabel(p, db.settings.lifecycles),
    next: nextAction({ data: db.data }, p.id),
    latestEvent,
    deadline,
    waiting,
    openRisks: recs(db, "risks").filter((r) => r.projectId === p.id && r.status !== "بسته").length,
    blockers,
    overdue,
    pendingDecisions,
    progress: progress({ data: db.data }, p),
    freshness: fr,
    openActions: open.length,
    owner: p.owner,
    orgName: p.organizationId ? db.data.organizations.find((o) => o.id === p.organizationId)?.name : undefined,
    attention,
  };
}

/* ---------------- تغییرات از آخرین بازبینی ---------------- */

export interface ChangeGroup {
  projectId: string | null;
  title: string;
  events: AuditEvent[];
  lines: string[];
}

const SKIP_OPS = new Set(["settings", "review", "migrate", "restore"]);

export function changesSince(db: View, since: string | undefined): { since: string | undefined; total: number; groups: ChangeGroup[] } {
  const demo = db.settings.mode === "demo";
  const evs = db.audit.filter((e) => (!since || e.at > since) && !SKIP_OPS.has(e.op) && (e.demo === undefined || e.demo === demo) && e.collection !== "imports");
  const map = new Map<string | null, AuditEvent[]>();
  for (const e of evs) {
    const k = e.projectId || null;
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(e);
  }
  const groups: ChangeGroup[] = [];
  for (const [pid, list] of map) {
    const p = pid ? db.data.projects.find((x) => x.id === pid) : undefined;
    groups.push({ projectId: pid, title: p ? p.title : "سطح شرکت", events: list, lines: summarize(db, list) });
  }
  groups.sort((a, b) => b.events.length - a.events.length);
  return { since, total: evs.length, groups };
}

/** خلاصه خوانای تغییرات (تکرارهای یک رکورد ادغام می‌شوند) */
function summarize(db: View, list: AuditEvent[]): string[] {
  const byRec = new Map<string, AuditEvent[]>();
  for (const e of list) {
    const k = e.recordId || e.id;
    if (!byRec.has(k)) byRec.set(k, []);
    byRec.get(k)!.push(e);
  }
  const lines: string[] = [];
  for (const [rid, es] of byRec) {
    const c = es[0].collection as CollectionKey;
    const ent = ENTITIES[c];
    const rec = ent ? db.data[c]?.find((r) => r.id === rid) : undefined;
    const title = rec ? String(rec[ent.titleField] || rid).slice(0, 90) : rid;
    const created = es.some((e) => e.op === "create");
    const statusCh = es.flatMap((e) => e.changes || []).filter((ch) => ch.field === "status" || ch.field === "stage");
    const lastStatus = statusCh[statusCh.length - 1];
    if (created) lines.push(`جدید — ${ent?.single || c}: ${title}${es.some((e) => e.importId) ? " (از ورود)" : ""}`);
    else if (lastStatus) lines.push(`${ent?.single || c}: ${title} — ${lastStatus.before ?? "?"} ← ${lastStatus.after ?? "?"}`);
    else if (es.some((e) => e.op === "void")) lines.push(`ابطال ${ent?.single || c}: ${title}`);
    else if (es.some((e) => e.op === "archive")) lines.push(`بایگانی ${ent?.single || c}: ${title}`);
    else lines.push(`ویرایش ${ent?.single || c}: ${title}`);
  }
  return lines;
}

/* ---------------- اتاق فرمان ---------------- */

export interface DatedItem {
  collection: CollectionKey;
  rec: Rec;
  date: string;
  label: string;
  kind: string;
}

export function financialDeadlines(db: View, today: string, horizonDays = 14): DatedItem[] {
  const end = addDaysIso(today, horizonDays);
  const out: DatedItem[] = [];
  const within = (d?: string) => !!d && d <= end;
  for (const inv of recs(db, "invoices")) {
    if (isVoid(inv) || !isIssued(inv) || !inv.due) continue;
    if (invoiceBalance({ data: db.data }, inv) > 0 && within(inv.due)) out.push({ collection: "invoices", rec: inv, date: inv.due, label: `سررسید صورتحساب ${inv.number}`, kind: "دریافتنی" });
  }
  for (const b of recs(db, "billing")) if (["در انتظار شرط", "آماده بررسی مطالبه"].includes(b.status) && within(b.due)) out.push({ collection: "billing", rec: b, date: b.due, label: `مطالبه: ${b.milestone}`, kind: "مطالبه" });
  for (const c of recs(db, "commitments")) if (c.status === "باز" && within(c.due)) out.push({ collection: "commitments", rec: c, date: c.due, label: `تعهد پرداخت: ${c.title}`, kind: "پرداختنی" });
  for (const r of recs(db, "renewals")) {
    if (r.status !== "در انتظار تصمیم") continue;
    if (within(r.decisionDue)) out.push({ collection: "renewals", rec: r, date: r.decisionDue, label: `تصمیم تمدید: ${r.title}`, kind: "تمدید" });
    else if (within(r.paymentDue)) out.push({ collection: "renewals", rec: r, date: r.paymentDue, label: `پرداخت تمدید: ${r.title}`, kind: "تمدید" });
  }
  for (const ct of recs(db, "contracts")) if (ct.status === "امضاشده" && within(ct.endDate)) out.push({ collection: "contracts", rec: ct, date: ct.endDate, label: `پایان قرارداد: ${ct.title}`, kind: "قرارداد" });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export interface CommandCenter {
  today: string;
  priorities: { label: string; collection: CollectionKey; rec: Rec; why: string }[];
  changes: ReturnType<typeof changesSince>;
  overdue: DatedItem[];
  upcoming: DatedItem[];
  waiting: WaitingItem[];
  decisions: Rec[];
  blockers: Rec[];
  stale: ProjectStatus[];
  finance: DatedItem[];
  meetings: Rec[];
  reported: Rec[];
  unknownOwner: Rec[];
  projects: ProjectStatus[];
}

export function commandCenter(db: View, today: string): CommandCenter {
  const s = db.settings;
  const acts = recs(db, "actions");
  const buckets = bucketActions(acts, today);
  const decisions = recs(db, "decisions")
    .filter((d) => DECISION_PENDING.includes(d.status))
    .sort((a, b) => (a.neededBy || "9999").localeCompare(b.neededBy || "9999") || a.createdAt.localeCompare(b.createdAt));
  const blockers = openBlockers({ data: db.data }).filter((r) => r.demo === (s.mode === "demo"));
  const projects = recs(db, "projects").map((p) => projectStatus(db, p, today));
  const active = projects.filter((x) => ["فعال", "منتظر دیگران"].includes(x.p.status || "فعال"));

  const overdue: DatedItem[] = [];
  for (const a of buckets.overdue) overdue.push({ collection: "actions", rec: a, date: a.due, label: a.title, kind: ownerKind(a, s) === "founder" ? "اقدام من" : "اقدام" });
  for (const m of recs(db, "milestones")) if (m.due && m.due < today && !["پذیرفته‌شده", "ردشده", "لغوشده"].includes(m.status)) overdue.push({ collection: "milestones", rec: m, date: m.due, label: m.title, kind: "نقطه عطف" });
  for (const d of decisions) if (d.neededBy && d.neededBy < today) overdue.push({ collection: "decisions", rec: d, date: d.neededBy, label: d.subject, kind: "تصمیم" });
  const fin = financialDeadlines(db, today);
  for (const f of fin) if (f.date < today) overdue.push(f);
  overdue.sort((a, b) => a.date.localeCompare(b.date));

  const end = addDaysIso(today, 7);
  const upcoming: DatedItem[] = [];
  for (const a of acts) if (isOpen(a) && a.due && a.due >= today && a.due <= end) upcoming.push({ collection: "actions", rec: a, date: a.due, label: a.title, kind: "اقدام" });
  for (const m of recs(db, "milestones")) if (m.due && m.due >= today && m.due <= end && !["پذیرفته‌شده", "ردشده", "لغوشده"].includes(m.status)) upcoming.push({ collection: "milestones", rec: m, date: m.due, label: m.title, kind: "نقطه عطف" });
  for (const d of decisions) if (d.neededBy && d.neededBy >= today && d.neededBy <= end) upcoming.push({ collection: "decisions", rec: d, date: d.neededBy, label: d.subject, kind: "تصمیم" });
  upcoming.sort((a, b) => a.date.localeCompare(b.date));

  const priorities: CommandCenter["priorities"] = [];
  for (const a of buckets.overdue.filter((a) => ownerKind(a, s) === "founder")) priorities.push({ label: a.title, collection: "actions", rec: a, why: "اقدام شما، عقب‌افتاده" });
  for (const d of decisions.filter((d) => d.neededBy && d.neededBy <= end)) priorities.push({ label: d.subject, collection: "decisions", rec: d, why: "تصمیم شما لازم است" });
  for (const a of buckets.today.filter((a) => ownerKind(a, s) !== "delegated")) priorities.push({ label: a.title, collection: "actions", rec: a, why: ownerKind(a, s) === "founder" ? "اقدام شما برای امروز" : "امروز — مسئول نامعلوم" });
  for (const k of blockers.filter((k) => !k.owner || norm(k.owner) === norm(s.userName))) priorities.push({ label: k.description, collection: "risks", rec: k, why: "مانع باز بدون مالک دیگر" });
  for (const a of buckets.reported) priorities.push({ label: a.title, collection: "actions", rec: a, why: "گزارش انجام؛ منتظر تأیید شما" });

  const meetings = recs(db, "events")
    .filter((e) => e.kind === "جلسه" && e.eventDate && e.eventDate >= today && e.eventDate <= end)
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate));

  return {
    today,
    priorities: priorities.slice(0, 12),
    changes: changesSince(db, s.lastReviewAt),
    overdue,
    upcoming,
    waiting: waitingItems(db, today),
    decisions,
    blockers,
    stale: active.filter((x) => x.freshness.stale),
    finance: fin,
    meetings,
    reported: buckets.reported,
    unknownOwner: acts.filter((a) => isOpen(a) && !a.owner),
    projects,
  };
}

/* ---------------- راهبرد و هم‌راستایی ---------------- */

export interface ObjectiveAlignment {
  o: Rec;
  projects: Rec[];
  milestones: Rec[];
  acceptedMilestones: number;
  openActions: number;
  gaps: string[];
}

export function strategy(db: View, today: string) {
  const projects = recs(db, "projects");
  const ms = recs(db, "milestones");
  const actions = recs(db, "actions");
  const objectives = recs(db, "objectives").map<ObjectiveAlignment>((o) => {
    const ps = projects.filter((p) => (p.objectiveIds || []).includes(o.id));
    const pids = new Set(ps.map((p) => p.id));
    const m = ms.filter((x) => x.objectiveId === o.id || pids.has(x.projectId!));
    const open = actions.filter((a) => isOpen(a) && a.projectId && pids.has(a.projectId)).length;
    const gaps: string[] = [];
    if (o.status === "فعال" || !o.status) {
      if (!ps.length) gaps.push("هیچ پروژه‌ای به این هدف وصل نیست");
      else if (!ps.some((p) => ["فعال", "منتظر دیگران"].includes(p.status))) gaps.push("پروژه فعالی برای این هدف نیست");
      if (ps.length && !open) gaps.push("اقدام بازی برای پروژه‌های این هدف ثبت نشده");
      if (o.targetDate && o.targetDate < today) gaps.push("تاریخ هدف گذشته و هدف هنوز فعال است");
      if (!o.evidence && o.status === "محقق‌شده") gaps.push("بدون شاهد تحقق");
    }
    return { o, projects: ps, milestones: m, acceptedMilestones: m.filter((x) => x.status === "پذیرفته‌شده").length, openActions: open, gaps };
  });
  const unaligned = projects.filter((p) => ["فعال", "منتظر دیگران"].includes(p.status) && !(p.objectiveIds || []).length);
  return { objectives, unaligned };
}

/* ---------------- افراد و روابط (بدون رتبه‌بندی عملکرد) ---------------- */

export interface PersonLoad {
  c: Rec;
  open: Rec[];
  overdue: Rec[];
  waitingOnThem: Rec[];
  lastEvent?: Rec;
  nextFollowUp?: Rec;
}

export function peopleLoad(db: View, today: string): PersonLoad[] {
  const acts = recs(db, "actions").filter(isOpen);
  const evs = recs(db, "events");
  return recs(db, "contacts").map((c) => {
    const names = [c.name, ...String(c.aliases || "").split(/[,،]/)].map(norm).filter(Boolean);
    const mine = (v?: string) => !!v && names.includes(norm(v));
    const open = acts.filter((a) => mine(a.owner));
    const waitingOnThem = acts.filter((a) => mine(a.waitingOn));
    const lastEvent = evs
      .filter((e) => names.some((n) => norm(e.participants).includes(n) || norm(e.reportedBy) === n) || (c.organizationId && e.organizationId === c.organizationId))
      .sort((a, b) => (b.eventDate || b.createdAt).localeCompare(a.eventDate || a.createdAt))[0];
    const nextFollowUp = [...open, ...waitingOnThem, ...acts.filter((a) => c.organizationId && a.organizationId === c.organizationId)]
      .filter((a) => a.due)
      .sort((a, b) => a.due.localeCompare(b.due))[0];
    return { c, open, overdue: open.filter((a) => a.due && a.due < today), waitingOnThem, lastEvent, nextFollowUp };
  });
}

/* ---------------- مالی ---------------- */

export function financeOverview(db: View, projectId?: string, today?: string) {
  const demo = db.settings.mode === "demo";
  return financeSummary({ data: db.data }, (r) => r.demo === demo && (!projectId || r.projectId === projectId), today);
}

/* ---------------- جست‌وجوی سراسری ---------------- */

export function search(db: View, q: string, limit = 30): { collection: CollectionKey; rec: Rec; title: string }[] {
  const t = norm(q);
  if (t.length < 2) return [];
  const out: { collection: CollectionKey; rec: Rec; title: string; score: number }[] = [];
  const demo = db.settings.mode === "demo";
  for (const c of Object.keys(ENTITIES) as CollectionKey[]) {
    if (c === "imports") continue;
    const ent = ENTITIES[c];
    for (const r of db.data[c] || []) {
      if (r.demo !== demo) continue;
      const title = String(r[ent.titleField] || "");
      const nt = norm(title);
      let score = 0;
      if (r.id.toLowerCase() === t) score = 100;
      else if (nt.startsWith(t)) score = 50;
      else if (nt.includes(t)) score = 30;
      else if (Object.entries(r).some(([k, v]) => typeof v === "string" && k !== "text" && !k.endsWith("At") && norm(v).includes(t))) score = 10;
      if (score) out.push({ collection: c, rec: r, title, score: score - (r.archived ? 5 : 0) });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}
