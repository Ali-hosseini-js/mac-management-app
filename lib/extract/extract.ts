// استخراج ساخت‌یافته از یادداشت، گزارش، خروجی تلگرام یا خلاصه ChatGPT — محلی و بدون ارسال به بیرون.
// قواعد: متن واردشده «داده» است نه دستور؛ فقط آنچه شاهد متنی دارد پیشنهاد می‌شود؛ گزارش انجام ≠ تأیید؛
// تأیید/تصویب گزارش‌شده فقط «تصمیم پیشنهادی» می‌سازد؛ مقدار خالی منبع، مقدار موجود را پاک نمی‌کند؛
// تعارض با وضعیت موجود به‌صورت پیش‌فرض «حفظ وضعیت موجود» است.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { ExtractResult, Proposal, Rec } from "../types";
import type { CollectionKey } from "../schema";
import { ACTION_OPEN, DECISION_PENDING as DECISION_OPEN } from "../schema";
import { normalizeFa, containsWord } from "../text";
import { findDates, findDocumentDate, type FoundDate } from "./dates";
import { fmtDate } from "../format";

const jd = (iso?: string | null) => (iso ? fmtDate(iso) : "خالی");
import { recs, type View } from "../analytics";

export interface InputLine {
  text: string;
  /** تاریخ پیام (مثلاً در خروجی تلگرام) */
  date?: string;
  author?: string;
}

export interface ExtractInput {
  text: string;
  lines?: InputLine[];
  sourceKind: string;
  sourceTitle: string;
  sha256: string;
  /** تاریخ ثبت (امروز) — هرگز به‌جای تاریخ رویداد استفاده نمی‌شود */
  capture: string;
  documentDate?: string;
  /** پروژه پیش‌فرض انتخاب‌شده در صفحه ورود */
  projectId?: string;
}

/* ---------- واژگان ---------- */
const RX = {
  bullet: /^\s*(?:[-*•▪◦–]|\d+[.)]|[۰-۹]+[.)])\s+/,
  checkboxOpen: /^\s*[-*]?\s*\[\s\]\s*/,
  checkboxDone: /^\s*[-*]?\s*\[[xX✓]\]\s*/,
  heading: /^\s*#{1,6}\s+/,
  /** «پروژه: نام» یا «پروژه نام:» (جمله عادی که با «پروژه» شروع شود سرآیند نیست) */
  projectTag: /^(?:پروژه|طرح|project)\s*[:：]\s*(.+?)\s*[:：]?\s*$|^(?:پروژه|طرح|project)\s+(.{2,60}?)\s*[:：]\s*$/i,
  projectWord: /^(?:پروژه|طرح|project)\s+(.+)$/i,
  tag: /^(اقدام|کار|todo|action|task|پیگیری|follow ?up|انجام شد|انجام‌شده|done|completed|تصمیم پیشنهادی|تصمیم لازم|نیاز به تصمیم|پیشنهاد|proposed decision|decision needed|تصمیم|decision|ریسک|risk|مانع|blocker|blocked|نقطه عطف|milestone|رویداد|event|جلسه|meeting|منتظر|waiting|مالی|finance|یادداشت|note)\s*[:：]\s*/i,
  blocker: /(مانع|مسدود|گیر کرده|متوقف شده|متوقف است|blocked|blocker|stuck)/i,
  risk: /(ریسک|خطر|نگرانی|ممکن است .{0,40}(تاخیر|عقب|مشکل)|risk|concern)/i,
  approvedReported: /(تصویب شد|مصوب شد|تایید شد|موافقت شد|موافقت کرد|امضا شد|approved|signed off)/i,
  decision: /(تصمیم|باید انتخاب|انتخاب کنیم|پیشنهاد می ?شود|پیشنهاد|decide|decision|propose)/i,
  completed: /(انجام شد|انجام داد|تکمیل شد|تمام شد|به پایان رسید|ارسال شد|تحویل شد|تحویل داده شد|نهایی شد|اجرا شد|برگزار شد|done|completed|finished|delivered|sent)/i,
  waiting: /(منتظر|در انتظار|waiting for|awaiting|pending from)/i,
  deadline: /(موعد|مهلت|ددلاین|سررسید|تا تاریخ|تا پایان|حداکثر تا|قبل از|deadline|due|by\s)/i,
  untilWord: /(?:^|\s)تا(?:\s|$)/,
  actionVerb: /(باید|لازم است|قرار است|قرار شد|پیگیری|ارسال کند|ارسال شود|تهیه|بررسی شود|بررسی کند|هماهنگ|تماس بگیر|need to|needs to|will|should|follow up|todo|to do)/i,
  milestone: /(نقطه عطف|تحویل|فاز|مرحله اول|مرحله دوم|milestone|delivery|release)/i,
  money: /(\d[\d,٬.]*)\s*(هزار|میلیون|میلیارد|k|m)?\s*(ریال|تومان|دلار|یورو|usd|eur|\$|€)/i,
  meeting: /(جلسه|ملاقات|meeting)/i,
  ownerField: /(?:مسئول|مسوول|owner|assignee|با مسئولیت)\s*[:：]?\s*([^|،,؛;\n()]+)/i,
  dueField: /(?:موعد|مهلت|سررسید|due|deadline)\s*[:：]\s*([^|،,؛;\n]+)/i,
  waitingField: /(?:منتظر|waiting for|awaiting)\s*[:：]?\s*([^|،,؛;\n.]+)/i,
  atMention: /@([\p{L}\p{N}_]+)/u,
};

const strip = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/\*\*|__|`/g, "")
    .trim();

/** هش FNV-1a برای کلید یکتاسازی (نه امنیتی) */
function fnv(s: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ c, 2246822519) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

const tokens = (s: string) => normalizeFa(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3);

/** میزان پوشش واژه‌های عنوان رکورد در متن سطر */
function overlap(line: string, title: string): number {
  const tt = [...new Set(tokens(title))];
  if (!tt.length) return 0;
  const lt = new Set(tokens(line));
  return tt.filter((w) => lt.has(w)).length / tt.length;
}

function shortTitle(t: string): string {
  return normalizeFa(t)
    .replace(/\(.*?\)/g, " ")
    .replace(/^(پروژه|طرح|project)\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

const DATE_PHRASE = new RegExp(
  [
    "(?:تا|حداکثر تا|قبل از|موعد|مهلت|سررسید|by|due|until)?\\s*(?:تاریخ\\s*)?",
    "(?:[0-9۰-۹]{4}[/\\-.][0-9۰-۹]{1,2}[/\\-.][0-9۰-۹]{1,2}",
    "|[0-9۰-۹]{1,2}\\s*(?:ام|م)?\\s+(?:فروردین|اردیبهشت|خرداد|تیر|مرداد|شهریور|مهر|آبان|ابان|آذر|اذر|دی|بهمن|اسفند)(?:\\s*(?:ماه)?\\s*[0-9۰-۹]{4})?)",
  ].join(""),
  "gi",
);

/** عنوان خوانا: بدون مسئول/موعد برچسب‌دار و بدون عبارت تاریخ (تاریخ جداگانه ثبت می‌شود) */
function cleanTitle(text: string): string {
  return text
    .replace(/(?:مسئول|مسوول|owner|assignee)\s*[:：]\s*[^|،,؛;\n]+/gi, "")
    .replace(/(?:موعد|مهلت|سررسید|due|deadline)\s*[:：]\s*[^|،,؛;\n]+/gi, "")
    .replace(DATE_PHRASE, " ")
    .replace(/\s*[|]\s*/g, " ")
    .replace(/\s+(است|می‌باشد|میباشد)\s*\.?\s*$/u, "")
    .replace(/[|،,؛;:\s]+$/u, "")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 200);
}

interface ProjectRef {
  id?: string;
  newKey?: string;
  title: string;
}

export function extract(db: View, input: ExtractInput): ExtractResult {
  const warnings: string[] = [];
  const proposals: Proposal[] = [];
  let seq = 0;
  const key = () => `p${++seq}`;
  const capture = input.capture;
  const documentDate = input.documentDate || findDocumentDate(input.text, capture);
  const founder = db.settings.userName;

  const projects = recs(db, "projects");
  const actions = recs(db, "actions");
  const milestones = recs(db, "milestones");
  const decisions = recs(db, "decisions");
  const contacts = recs(db, "contacts");
  const orgs = recs(db, "organizations");

  const people: { name: string; n: string }[] = [];
  for (const c of contacts) for (const nm of [c.name, ...String(c.aliases || "").split(/[,،]/)]) if (nm?.trim()) people.push({ name: c.name, n: normalizeFa(nm).replace(/\(.*?\)/g, "").trim() });
  if (founder) people.push({ name: founder, n: normalizeFa(founder) });
  for (const w of ["من", "خودم"]) people.push({ name: founder, n: w });

  const previous = db.data.sources.find((s) => s.sha256 === input.sha256 && !s.archived);
  const previousImportId = previous ? db.data.imports.find((i) => i.sourceId === previous.id)?.id || previous.importId : undefined;
  if (previous) warnings.push(`همین محتوا قبلاً وارد شده است (${previous.id}${previousImportId ? `، دسته ${previousImportId}` : ""}). موارد قبلاً ثبت‌شده تکراری علامت خورده‌اند.`);

  /* ---------- پروژه‌ها ---------- */
  const newProjects = new Map<string, Proposal>();
  const projIndex = projects.map((p) => ({ p, n: shortTitle(p.title) })).filter((x) => x.n.length >= 3);
  const findProject = (text: string): Rec | undefined => {
    const n = normalizeFa(text);
    const hits = projIndex.filter((x) => containsWord(n, x.n) || n === x.n);
    if (hits.length) return hits.sort((a, b) => b.n.length - a.n.length)[0].p;
    // نام سازمان با دقیقاً یک پروژه فعال
    for (const o of orgs) {
      const on = shortTitle(o.name);
      if (on.length >= 3 && containsWord(n, on)) {
        const ps = projects.filter((p) => p.organizationId === o.id && !["مختومه", "لغوشده"].includes(p.status));
        if (ps.length === 1) return ps[0];
      }
    }
    return undefined;
  };
  const projectFromHeading = (raw: string): ProjectRef | null | undefined => {
    const h = strip(raw.replace(RX.heading, "").replace(RX.bullet, "")).replace(/[:：]\s*$/, "");
    const tm = h.match(RX.projectTag);
    const tagged = tm ? tm[1] || tm[2] : RX.heading.test(raw) ? h.match(RX.projectWord)?.[1] : undefined;
    const name = (tagged || h).trim();
    const existing = findProject(name);
    if (existing) return { id: existing.id, title: existing.title };
    if (!tagged) return null; // عنوان بدون برچسب «پروژه» که با پروژه‌ای تطبیق ندارد: زمینه پروژه پاک می‌شود
    const nk = normalizeFa(name);
    if (!nk || nk.length < 2) return null;
    if (!newProjects.has(nk)) {
      const p: Proposal = {
        key: key(),
        action: "create",
        collection: "projects",
        data: { title: name.slice(0, 200) },
        summary: `پروژه جدید: ${name}`,
        evidence: { quote: raw.trim().slice(0, 300) },
        state: "پیشنهادی",
        ambiguities: ["پروژه‌ای با این نام پیدا نشد؛ فقط با عنوان ساخته می‌شود (نوع، مسئول و مرحله نامعلوم)."],
        selected: true,
        dedupeKey: `x:${fnv("projects|" + nk)}`,
      };
      newProjects.set(nk, p);
      proposals.push(p);
    }
    const np = newProjects.get(nk)!;
    return { newKey: np.key, title: name };
  };
  const defaultProject: ProjectRef | undefined = input.projectId ? (() => {
    const p = projects.find((x) => x.id === input.projectId);
    return p ? { id: p.id, title: p.title } : undefined;
  })() : undefined;

  /* ---------- کمک‌ها ---------- */
  const ownerOf = (line: string): { owner?: string; amb?: string } => {
    const f = line.match(RX.ownerField);
    if (f) {
      const raw = strip(f[1]);
      const n = normalizeFa(raw);
      const hit = people.find((p) => p.n === n || containsWord(n, p.n));
      return hit ? { owner: hit.name } : { owner: raw.slice(0, 60), amb: `«${raw}» در فهرست افراد نیست` };
    }
    const at = line.match(RX.atMention);
    if (at) {
      const n = normalizeFa(at[1]);
      const hit = people.find((p) => p.n === n || p.n.startsWith(n));
      if (hit) return { owner: hit.name };
    }
    const n = normalizeFa(line);
    const named = people.filter((p) => p.n.length >= 2 && !["من", "خودم"].includes(p.n) && containsWord(n, p.n));
    const uniq = [...new Set(named.map((p) => p.name))];
    if (uniq.length === 1) return { owner: uniq[0], amb: "مسئول از نام آمده در جمله برداشت شد" };
    if (uniq.length > 1) return { amb: `چند نام در جمله آمده (${uniq.join("، ")})؛ مسئول مشخص نیست` };
    if (/(?:^|\s)(من|خودم)(?:\s|$)/.test(n)) return { owner: founder, amb: "«من» به شما نسبت داده شد" };
    return {};
  };
  const datesOf = (line: string, ld?: string): FoundDate[] => {
    const ref = ld || documentDate || capture;
    return findDates(line, ref, !ld && !documentDate);
  };
  const dueOf = (line: string, ld?: string): { due?: string; amb: string[] } => {
    const amb: string[] = [];
    const f = line.match(RX.dueField);
    const ds = datesOf(f ? f[1] : line, ld);
    if (!ds.length) return { amb };
    if (!f && !RX.deadline.test(normalizeFa(line)) && !RX.untilWord.test(normalizeFa(line)) && ds.length > 0 && !RX.actionVerb.test(normalizeFa(line))) {
      return { amb: [`تاریخ «${ds[0].raw}» آمده ولی معلوم نیست موعد است`] };
    }
    if (ds.length > 1) amb.push(`چند تاریخ در جمله آمده؛ «${ds[0].raw}» موعد فرض شد`);
    if (ds[0].note) amb.push(ds[0].note);
    return { due: ds[0].iso, amb };
  };
  const projRefData = (pr?: ProjectRef) => (pr?.id ? { projectId: pr.id } : pr?.newKey ? { projectId: `@new:${pr.newKey}` } : {});
  const projKey = (pr?: ProjectRef) => pr?.id || (pr?.newKey ? `new:${normalizeFa(pr.title)}` : "company");
  const dedupe = (collection: CollectionKey, pr: ProjectRef | undefined, title: string) => `x:${fnv(`${collection}|${projKey(pr)}|${normalizeFa(title)}`)}`;
  const existingDup = (collection: CollectionKey, pr: ProjectRef | undefined, title: string, dk: string): Rec | undefined => {
    const list = db.data[collection].filter((r) => !r.archived && r.demo === (db.settings.mode === "demo"));
    const byKey = list.find((r) => r.dedupeKey === dk);
    if (byKey) return byKey;
    if (!pr?.id && pr?.newKey) return undefined;
    const n = normalizeFa(title);
    const tf = collection === "decisions" ? "subject" : collection === "risks" ? "description" : "title";
    return list.find((r) => (r.projectId || undefined) === (pr?.id || undefined) && normalizeFa(r[tf]) === n);
  };
  const add = (p: Omit<Proposal, "key" | "selected" | "dedupeKey"> & { selected?: boolean; title: string; pr?: ProjectRef }) => {
    const dk = dedupe(p.collection, p.pr, p.title);
    const dup = p.action === "create" ? existingDup(p.collection, p.pr, p.title, dk) : undefined;
    const prop: Proposal = {
      key: key(),
      action: p.action,
      collection: p.collection,
      data: p.data,
      targetId: p.targetId,
      targetVersion: p.targetVersion,
      changes: p.changes,
      summary: dup ? `تکراری — ${p.summary}` : p.summary,
      evidence: p.evidence,
      state: p.state,
      ambiguities: p.ambiguities,
      conflict: p.conflict,
      duplicateOf: dup?.id,
      selected: dup ? false : p.selected ?? !p.conflict,
      dependsOn: p.pr?.newKey,
      dedupeKey: dk,
    };
    // همان مورد در همین دسته دو بار پیشنهاد نمی‌شود
    if (p.action === "create" && proposals.some((x) => x.dedupeKey === dk && x.action === "create")) return;
    proposals.push(prop);
  };
  const matchExisting = (line: string, pr: ProjectRef | undefined, list: Rec[]): Rec | undefined => {
    const cands = list.filter((r) => !pr?.id || r.projectId === pr.id);
    let best: { r: Rec; s: number } | undefined;
    for (const r of cands) {
      const s = overlap(line, r.title);
      const full = containsWord(normalizeFa(line), normalizeFa(r.title));
      const score = full ? 1 : s;
      if (score >= 0.6 && tokens(r.title).length >= (full ? 1 : 2) && (!best || score > best.s)) best = { r, s: score };
    }
    return best?.r;
  };

  /* ---------- پیمایش سطرها ---------- */
  const lines: InputLine[] = input.lines?.length ? input.lines : input.text.split(/\r?\n/).map((t) => ({ text: t }));
  let current: ProjectRef | undefined = defaultProject;
  const report = new Map<string, { pr?: ProjectRef; lines: string[]; date?: string; material: boolean; firstLine: number }>();
  const reportFor = (pr: ProjectRef | undefined, ln: number, ld?: string) => {
    const k = projKey(pr);
    if (!report.has(k)) report.set(k, { pr, lines: [], date: ld || documentDate, material: false, firstLine: ln });
    return report.get(k)!;
  };
  let classified = 0;
  let skipped = 0;

  lines.forEach((L, idx) => {
    const ln = idx + 1;
    const raw = L.text || "";
    if (!raw.trim()) return;
    if (/^\s*(---|```|<!--)/.test(raw)) return;
    // سرآیند پروژه
    const plain = strip(raw.replace(RX.bullet, ""));
    if (RX.heading.test(raw) || RX.projectTag.test(plain)) {
      // سرآیند مارک‌داون یا «پروژه: ...»: زمینه پروژه عوض می‌شود (عنوان نامرتبط زمینه را به پیش‌فرض برمی‌گرداند)
      current = projectFromHeading(raw) || defaultProject;
      return;
    }
    if (/[:：]\s*$/.test(raw.trim()) && raw.trim().length < 80 && !RX.tag.test(plain)) {
      // سطر کوتاه پایان‌یافته با «:» فقط اگر نام پروژه باشد زمینه را عوض می‌کند (مثل «اقدام‌ها:» نه)
      const hit = findProject(plain.replace(/[:：]\s*$/, ""));
      if (hit) current = { id: hit.id, title: hit.title };
      return;
    }
    let body = strip(raw.replace(RX.checkboxDone, "انجام شد: ").replace(RX.checkboxOpen, "اقدام: ").replace(RX.bullet, ""));
    if (L.author) body = body.replace(/^\s+/, "");
    if (body.length < 3) return;
    if (/^(تاریخ|date|عنوان|title|از|from|به|to)\s*[:：]/i.test(normalizeFa(body))) return; // سرآیند سند
    const n = normalizeFa(body);
    const mention = findProject(body);
    const pr: ProjectRef | undefined = mention ? { id: mention.id, title: mention.title } : current;
    const evidence = { quote: (L.author ? `${L.author}: ` : "") + body.slice(0, 400), line: ln };
    const ld = L.date;
    const tagM = body.match(RX.tag);
    const tag = tagM ? normalizeFa(tagM[1]) : "";
    const text = tagM ? body.slice(tagM[0].length).trim() : body;
    if (!text) return;
    const projAmb = pr ? [] : ["پروژه مشخص نیست؛ در سطح شرکت ثبت می‌شود"];
    const rep = reportFor(pr, ln, ld);
    rep.lines.push(body);
    // «پروژه X: ...» در ابتدای جمله: پروژه شناخته شد، پیشوند از عنوان حذف می‌شود
    const inlineProj = text.match(/^(?:پروژه|طرح|project)\s+([^:：]{2,60})[:：]\s*(.+)$/i);
    const titleText = inlineProj && mention ? inlineProj[2] : text;
    const title = cleanTitle(titleText) || titleText.slice(0, 200);

    const kind =
      /^(انجام شد|انجام‌شده|انجام شده|done|completed)$/.test(tag) ? "done"
      : /^(تصمیم پیشنهادی|تصمیم لازم|نیاز به تصمیم|پیشنهاد|proposed decision|decision needed|تصمیم|decision)$/.test(tag) ? "decision"
      : /^(ریسک|risk)$/.test(tag) ? "risk"
      : /^(مانع|blocker|blocked)$/.test(tag) ? "blocker"
      : /^(نقطه عطف|milestone)$/.test(tag) ? "milestone"
      : /^(رویداد|event|جلسه|meeting)$/.test(tag) ? "event"
      : /^(منتظر|waiting)$/.test(tag) ? "waiting"
      : /^(مالی|finance)$/.test(tag) ? "money"
      : /^(یادداشت|note)$/.test(tag) ? "note"
      : /^(اقدام|کار|todo|action|task|پیگیری|follow ?up)$/.test(tag) ? "action"
      : RX.blocker.test(n) ? "blocker"
      : RX.approvedReported.test(n) ? "approved"
      : RX.completed.test(n) && !RX.actionVerb.test(n) ? "done"
      : RX.risk.test(n) ? "risk"
      : RX.decision.test(n) ? "decision"
      : RX.waiting.test(n) ? "waiting"
      : RX.money.test(n) ? "money"
      : RX.deadline.test(n) && datesOf(body, ld).length ? (RX.milestone.test(n) ? "milestone" : "action")
      : RX.actionVerb.test(n) ? "action"
      : "none";

    if (kind === "none" || kind === "note") {
      skipped += kind === "none" ? 1 : 0;
      return;
    }
    classified += 1;
    rep.material = rep.material || ["done", "approved", "decision", "blocker", "milestone"].includes(kind);

    if (kind === "action" || kind === "waiting") {
      const o = ownerOf(body);
      const d = dueOf(body, ld);
      const amb = [...projAmb, ...d.amb];
      if (o.amb) amb.push(o.amb);
      if (!o.owner) amb.push("مسئول ذکر نشده؛ «نامعلوم» می‌ماند");
      if (!d.due) amb.push("موعد ذکر نشده");
      // موعد برای اقدام/نقطه عطف موجود
      const ex = d.due ? matchExisting(body, pr, [...actions.filter((a) => ACTION_OPEN.includes(a.status)), ...milestones]) : undefined;
      if (ex && d.due) {
        const coll: CollectionKey = ex.id.startsWith("MS") || ex.id.startsWith("DL") || milestones.includes(ex) ? "milestones" : "actions";
        if (ex.due === d.due) return;
        const conflict = ex.due ? `موعد فعلی ${ex.id} «${jd(ex.due)}» است و منبع «${jd(d.due)}» می‌گوید؛ تا تصمیم شما موعد فعلی حفظ می‌شود.` : undefined;
        add({ action: "update", collection: coll, targetId: ex.id, targetVersion: ex.version, data: {}, changes: [{ field: "due", old: ex.due ?? null, new: d.due }], summary: `موعد «${ex.title}» ← ${jd(d.due)}`, evidence, state: "گزارش‌شده", ambiguities: amb.filter((a) => !a.startsWith("مسئول")), conflict, title: ex.title, pr });
        return;
      }
      const waitingOn = kind === "waiting" ? (() => {
        const w = body.match(RX.waitingField);
        const nn = normalizeFa(w?.[1] || "");
        const hit = people.find((p) => containsWord(nn, p.n)) || orgs.map((og) => ({ name: og.name, n: shortTitle(og.name) })).find((p) => p.n.length >= 3 && containsWord(nn, p.n));
        return hit?.name || (w ? strip(w[1]).slice(0, 60) : undefined);
      })() : undefined;
      if (kind === "waiting" && !waitingOn) amb.push("معلوم نیست منتظر چه کسی هستیم");
      add({
        action: "create",
        collection: "actions",
        data: { title, ...projRefData(pr), ...(o.owner && kind !== "waiting" ? { owner: o.owner } : {}), ...(d.due ? { due: d.due } : {}), ...(kind === "waiting" ? { status: "منتظر دیگران", waitingOn, ...(ld || documentDate ? { waitingSince: ld || documentDate } : {}) } : {}) },
        summary: `${kind === "waiting" ? "انتظار" : "اقدام"}: ${title}${o.owner ? ` — ${o.owner}` : ""}${d.due ? ` — موعد ${jd(d.due)}` : ""}`,
        evidence,
        state: "پیشنهادی",
        ambiguities: amb,
        title,
        pr,
      });
      return;
    }
    if (kind === "done") {
      const ex = matchExisting(body, pr, [...actions.filter((a) => ACTION_OPEN.includes(a.status) || ["انجام‌شده", "لغوشده"].includes(a.status)), ...milestones]);
      if (ex) {
        const isMs = milestones.includes(ex);
        const coll: CollectionKey = isMs ? "milestones" : "actions";
        const target = isMs ? "گزارش تکمیل" : "گزارش انجام";
        const doneAlready = isMs ? ["گزارش تکمیل", "در انتظار پذیرش", "پذیرفته‌شده"].includes(ex.status) : ["گزارش انجام", "انجام‌شده"].includes(ex.status);
        if (doneAlready) return;
        const conflict = ["لغوشده", "ردشده"].includes(ex.status) ? `${ex.id} اکنون «${ex.status}» است ولی منبع از انجام آن خبر می‌دهد؛ تا تصمیم شما وضعیت فعلی حفظ می‌شود.` : undefined;
        add({ action: "update", collection: coll, targetId: ex.id, targetVersion: ex.version, data: {}, changes: [{ field: "status", old: ex.status ?? null, new: target }], summary: `گزارش انجام «${ex.title}» (منتظر تأیید شما، نه تأییدشده)`, evidence, state: "گزارش‌شده", ambiguities: [isMs ? "گزارش تکمیل با پذیرش یکی نیست؛ پذیرش جداگانه ثبت می‌شود." : "انجام گزارش‌شده؛ با «تأیید انجام» در برنامه روزانه بسته می‌شود."], conflict, title: ex.title, pr });
      } else {
        add({ action: "create", collection: "events", data: { title: `گزارش انجام: ${title}`.slice(0, 200), kind: "گزارش", ...projRefData(pr), ...(ld || documentDate ? { eventDate: ld || documentDate } : {}), summary: body, ...(L.author ? { reportedBy: L.author } : {}) }, summary: `گزارش انجام (بدون اقدام ثبت‌شده مطابق): ${title}`, evidence, state: "گزارش‌شده", ambiguities: [...projAmb, "اقدام یا نقطه عطف مطابقی پیدا نشد؛ فقط به‌عنوان رویداد گزارش‌شده ثبت می‌شود.", ...(ld || documentDate ? [] : ["تاریخ رویداد معلوم نیست"])], title: `گزارش انجام: ${title}`, pr });
      }
      return;
    }
    if (kind === "decision" || kind === "approved") {
      const ds = datesOf(body, ld);
      const neededBy = kind === "decision" && ds.length && (RX.deadline.test(n) || RX.untilWord.test(n)) ? ds[0].iso : undefined;
      const exD = decisions.find((d) => overlap(body, d.subject) >= 0.7 && tokens(d.subject).length >= 2 && (!pr?.id || d.projectId === pr.id));
      // همان سطر قبلاً همین تصمیم را ساخته است (ورود دوباره): چیزی پیشنهاد نمی‌شود
      if (exD && exD.dedupeKey === dedupe("decisions", pr, title)) return;
      if (exD && kind === "approved" && ["پیشنهاد", "در انتظار تصمیم"].includes(exD.status)) {
        // تأیید گزارش‌شده برای تصمیم موجود: وضعیت تغییر نمی‌کند؛ فقط رویداد شاهد ثبت می‌شود
        add({ action: "create", collection: "events", data: { title: `گزارش تأیید: ${exD.subject}`.slice(0, 200), kind: "گزارش", ...projRefData(pr), ...(ld || documentDate ? { eventDate: ld || documentDate } : {}), summary: body }, summary: `منبع می‌گوید «${exD.subject}» تأیید شده — تصمیم ${exD.id} تا تعیین تکلیف شما «${exD.status}» می‌ماند`, evidence, state: "گزارش‌شده", ambiguities: ["تأیید گزارش‌شده، تأیید شما نیست. برای مصوب کردن از «تصمیم‌های لازم» اقدام کنید."], title: `گزارش تأیید: ${exD.subject}`, pr });
        return;
      }
      if (exD) {
        // پیشنهاد برای تصمیمی که از قبل ثبت شده: به‌صورت به‌روزرسانی قابل بازبینی (هرگز بی‌صدا دور ریخته نمی‌شود)
        const proposed = title;
        if (normalizeFa(exD.decision || "") === normalizeFa(proposed)) return;
        if (!DECISION_OPEN.includes(exD.status)) {
          add({ action: "create", collection: "events", data: { title: `اشاره به تصمیم ${exD.id}: ${proposed}`.slice(0, 200), kind: "گزارش", ...projRefData(pr), ...(ld || documentDate ? { eventDate: ld || documentDate } : {}), summary: body }, summary: `منبع درباره تصمیم «${exD.subject}» (${exD.status}) نظر داده؛ فقط به‌عنوان رویداد ثبت می‌شود`, evidence, state: "گزارش‌شده", ambiguities: ["تصمیم موجود تعیین تکلیف شده؛ برای تغییر آن از «اصلاح تصمیم» استفاده کنید."], title: `اشاره به تصمیم ${exD.id}: ${proposed}`, pr });
          return;
        }
        const conflict = exD.decision ? `متن فعلی تصمیم ${exD.id} «${exD.decision}» است؛ منبع «${proposed}» را پیشنهاد می‌کند. تا تصمیم شما متن فعلی حفظ می‌شود.` : undefined;
        add({ action: "update", collection: "decisions", targetId: exD.id, targetVersion: exD.version, data: {}, changes: [{ field: "decision", old: exD.decision ?? null, new: proposed }], summary: `پیشنهاد برای تصمیم در انتظار «${exD.subject}»: ${proposed}`, evidence, state: "پیشنهادی", ambiguities: ["وضعیت تصمیم تغییر نمی‌کند؛ تصویب فقط با تصمیم شما."], conflict, title: exD.subject, pr });
        return;
      }
      const amb = [...projAmb];
      if (kind === "approved") amb.push("منبع می‌گوید تأیید/تصویب شده؛ تا تأیید شما «پیشنهاد» می‌ماند.");
      if (ds[0]?.note) amb.push(ds[0].note);
      add({ action: "create", collection: "decisions", data: { subject: title, status: "پیشنهاد", ...projRefData(pr), ...(neededBy ? { neededBy } : {}), source: input.sourceTitle }, summary: `تصمیم پیشنهادی: ${title}${neededBy ? ` — تا ${jd(neededBy)}` : ""}`, evidence, state: kind === "approved" ? "گزارش‌شده" : "پیشنهادی", ambiguities: amb, title, pr });
      return;
    }
    if (kind === "risk" || kind === "blocker") {
      const o = ownerOf(body);
      const d = dueOf(body, ld);
      const amb = [...projAmb, ...d.amb];
      if (o.amb) amb.push(o.amb);
      if (kind === "blocker") amb.push("مانع ثبت می‌شود ولی اقدامی خودکار مسدود نمی‌شود.");
      add({ action: "create", collection: "risks", data: { description: title, kind: kind === "blocker" ? "مانع" : "ریسک", ...projRefData(pr), ...(o.owner ? { owner: o.owner } : {}), ...(d.due ? { due: d.due } : {}), ...(kind === "blocker" && (ld || documentDate) ? { startedAt: ld || documentDate } : {}) }, summary: `${kind === "blocker" ? "مانع" : "ریسک"}: ${title}`, evidence, state: "گزارش‌شده", ambiguities: amb, title, pr });
      return;
    }
    if (kind === "milestone") {
      const d = dueOf(body, ld);
      const ex = matchExisting(body, pr, milestones);
      if (ex) {
        if (d.due && ex.due !== d.due) {
          const conflict = ex.due ? `موعد فعلی ${ex.id} «${jd(ex.due)}» است و منبع «${jd(d.due)}» می‌گوید؛ تا تصمیم شما موعد فعلی حفظ می‌شود.` : undefined;
          add({ action: "update", collection: "milestones", targetId: ex.id, targetVersion: ex.version, data: {}, changes: [{ field: "due", old: ex.due ?? null, new: d.due }], summary: `موعد نقطه عطف «${ex.title}» ← ${jd(d.due)}`, evidence, state: "گزارش‌شده", ambiguities: d.amb, conflict, title: ex.title, pr });
        }
        return;
      }
      if (!pr) {
        add({ action: "create", collection: "actions", data: { title, ...(d.due ? { due: d.due } : {}) }, summary: `اقدام (نقطه عطف بدون پروژه): ${title}`, evidence, state: "پیشنهادی", ambiguities: ["نقطه عطف به پروژه نیاز دارد؛ چون پروژه مشخص نیست، به‌صورت اقدام پیشنهاد شد.", ...d.amb], title, pr });
        return;
      }
      add({ action: "create", collection: "milestones", data: { title, ...projRefData(pr), ...(d.due ? { due: d.due } : {}) }, summary: `نقطه عطف: ${title}${d.due ? ` — ${jd(d.due)}` : ""}`, evidence, state: "پیشنهادی", ambiguities: [...d.amb, ...(d.due ? [] : ["موعد ذکر نشده"])], title, pr });
      return;
    }
    if (kind === "event") {
      const ds = datesOf(body, ld);
      const date = ds[0]?.iso || ld || documentDate;
      add({ action: "create", collection: "events", data: { title, kind: RX.meeting.test(n) || /^(جلسه|meeting)$/.test(tag) ? "جلسه" : "رویداد", ...projRefData(pr), ...(date ? { eventDate: date } : {}), material: true, summary: body }, summary: `رویداد: ${title}${date ? ` — ${jd(date)}` : ""}`, evidence, state: "گزارش‌شده", ambiguities: [...projAmb, ...(date ? (ds[0]?.note ? [ds[0].note] : []) : ["تاریخ رویداد معلوم نیست؛ تاریخ ثبت جایگزین آن نمی‌شود."])], title, pr });
      return;
    }
    if (kind === "money") {
      add({ action: "create", collection: "events", data: { title: `اشاره مالی: ${title}`.slice(0, 200), kind: "گزارش", ...projRefData(pr), ...(ld || documentDate ? { eventDate: ld || documentDate } : {}), summary: body }, summary: `اشاره مالی: ${title}`, evidence, state: "گزارش‌شده", ambiguities: [...projAmb, "مبلغ فقط به‌عنوان اشاره ثبت می‌شود؛ هیچ رکورد یا تعهد مالی خودکار ساخته نمی‌شود."], title: `اشاره مالی: ${title}`, pr });
    }
  });

  /* ---------- رویداد گزارش برای هر پروژه (خط زمانی) ---------- */
  const multiLine = lines.filter((l) => l.text.trim()).length > 3;
  for (const r of report.values()) {
    if (!r.lines.length) continue;
    if (!multiLine && !r.material) continue;
    if (!r.pr && !multiLine) continue;
    const t = `${input.sourceTitle}${r.pr ? ` — ${r.pr.title}` : ""}`.slice(0, 200);
    add({
      action: "create",
      collection: "events",
      data: { title: t, kind: "گزارش", ...projRefData(r.pr), ...(r.date ? { eventDate: r.date } : {}), material: r.material, summary: r.lines.join("\n").slice(0, 4000) },
      summary: `ثبت گزارش در خط زمانی${r.pr ? ` «${r.pr.title}»` : " (سطح شرکت)"} — ${r.lines.length} سطر`,
      evidence: { quote: r.lines[0].slice(0, 300), line: r.firstLine },
      state: "گزارش‌شده",
      ambiguities: r.date ? [] : ["تاریخ گزارش در متن نیامده؛ تاریخ رویداد خالی می‌ماند (تاریخ ثبت جایگزین نمی‌شود)."],
      title: t,
      pr: r.pr,
    });
  }

  // یادداشت یک‌خطی بدون دسته: به‌صورت یادداشت ثبت می‌شود تا چیزی گم نشود
  if (!proposals.length && input.text.trim()) {
    const one = strip(input.text).split(/\r?\n/)[0].slice(0, 200);
    const pr = findProject(input.text) ? { id: findProject(input.text)!.id, title: findProject(input.text)!.title } : defaultProject;
    add({ action: "create", collection: "events", data: { title: one, kind: "یادداشت", ...projRefData(pr), summary: input.text.slice(0, 4000) }, summary: `یادداشت: ${one}`, evidence: { quote: one, line: 1 }, state: "گزارش‌شده", ambiguities: ["اقدام، تصمیم یا موعدی تشخیص داده نشد؛ به‌صورت یادداشت ثبت می‌شود."], title: one, pr });
  }
  if (skipped) warnings.push(`${skipped} سطر به هیچ دسته‌ای نخورد و فقط در متن منبع و گزارش خط زمانی می‌ماند.`);
  if (classified === 0 && proposals.length) warnings.push("هیچ اقدام، تصمیم یا موعد مشخصی تشخیص داده نشد.");

  // پیشنهادهایی که به پروژه جدیدِ ردشده وابسته‌اند در صفحه بازبینی کنار آن نمایش داده می‌شوند
  return {
    sourceText: input.text,
    sourceKind: input.sourceKind,
    sourceTitle: input.sourceTitle,
    sha256: input.sha256,
    documentDate,
    proposals,
    warnings,
    previousImportId,
  };
}

/** اعتبارسنجی ساختار پیشنهادها (پیش از ارسال برای ثبت) */
export function validateProposals(list: unknown): list is Proposal[] {
  if (!Array.isArray(list)) return false;
  return list.every(
    (p: any) =>
      p &&
      typeof p.key === "string" &&
      (p.action === "create" || p.action === "update") &&
      typeof p.collection === "string" &&
      p.data &&
      typeof p.data === "object" &&
      typeof p.summary === "string" &&
      Array.isArray(p.ambiguities) &&
      typeof p.dedupeKey === "string",
  );
}
