// تشخیص تاریخ در متن فارسی/انگلیسی. خروجی همیشه ISO میلادی است و هر برداشت غیرصریح، ابهام ثبت می‌کند.
import { jalaliToIso, isoToJalali, addDaysIso } from "../jalali";
import { normalizeFa } from "../text";

export interface FoundDate {
  iso: string;
  raw: string;
  /** صریح (سال، ماه و روز آمده) یا برداشت‌شده */
  explicit: boolean;
  note?: string;
}

const FA_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "ابان", "اذر", "دی", "بهمن", "اسفند"];
const EN_MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function validIso(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null;
  return dt.toISOString().slice(0, 10);
}

function jal(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31 || (m > 6 && d > 30)) return null;
  try {
    return jalaliToIso(y, m, d);
  } catch {
    return null;
  }
}

/**
 * همه تاریخ‌های متن را پیدا می‌کند.
 * ref: تاریخ مبنا برای تاریخ‌های بدون سال یا نسبی (تاریخ سند؛ اگر نبود، تاریخ ثبت با ذکر ابهام).
 */
export function findDates(text: string, ref: string, refIsCapture: boolean): FoundDate[] {
  const t = normalizeFa(text);
  const out: FoundDate[] = [];
  const seen = new Set<string>();
  const push = (f: FoundDate | null) => {
    if (!f || seen.has(f.raw)) return;
    seen.add(f.raw);
    out.push(f);
  };
  const refNote = refIsCapture ? "تاریخ سند معلوم نبود؛ نسبت به تاریخ ثبت محاسبه شد" : "نسبت به تاریخ سند محاسبه شد";

  // ۱۴۰۵/۰۹/۲۰ یا 2026-12-10
  for (const m of t.matchAll(/(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/g)) {
    const [y, mo, d] = [+m[1], +m[2], +m[3]];
    const iso = y >= 1300 && y <= 1499 ? jal(y, mo, d) : y >= 1900 && y <= 2200 ? validIso(y, mo, d) : null;
    if (iso) push({ iso, raw: m[0], explicit: true });
  }
  // ۲۰/۰۹/۱۴۰۵
  for (const m of t.matchAll(/(?<!\d)(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})(?!\d)/g)) {
    const [d, mo, y] = [+m[1], +m[2], +m[3]];
    const iso = y >= 1300 && y <= 1499 ? jal(y, mo, d) : null;
    if (iso) push({ iso, raw: m[0], explicit: true });
  }
  // ۲۰ آذر (۱۴۰۵)
  const faRe = new RegExp(`(\\d{1,2})\\s*(?:ام|م)?\\s+(${FA_MONTHS.join("|")})(?:\\s*(?:ماه)?\\s*(\\d{4}))?`, "g");
  for (const m of t.matchAll(faRe)) {
    const d = +m[1];
    const mo = FA_MONTHS.indexOf(m[2]) + 1;
    if (m[3]) {
      const iso = jal(+m[3], mo, d);
      if (iso) push({ iso, raw: m[0], explicit: true });
    } else {
      const ry = isoToJalali(ref).jy;
      // نزدیک‌ترین وقوع آن روز و ماه نسبت به تاریخ مبنا (حداکثر ۶ ماه عقب)
      let iso = jal(ry, mo, d);
      if (iso && iso < addDaysIso(ref, -183)) iso = jal(ry + 1, mo, d);
      else if (iso && iso > addDaysIso(ref, 183)) iso = jal(ry - 1, mo, d);
      if (iso) push({ iso, raw: m[0], explicit: false, note: `سال ذکر نشده؛ نزدیک‌ترین «${m[1]} ${m[2]}» به تاریخ ${refIsCapture ? "ثبت" : "سند"} در نظر گرفته شد` });
    }
  }
  // 10 December 2026 / Dec 10, 2026 / December 10
  for (const m of t.matchAll(/(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:,?\s+(\d{4}))?/g)) {
    const mo = EN_MONTHS.indexOf(m[2]) + 1;
    const y = m[3] ? +m[3] : +ref.slice(0, 4);
    const iso = validIso(y, mo, +m[1]);
    if (iso) push({ iso, raw: m[0], explicit: !!m[3], note: m[3] ? undefined : "سال ذکر نشده؛ سال تاریخ مبنا در نظر گرفته شد" });
  }
  for (const m of t.matchAll(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?/g)) {
    const mo = EN_MONTHS.indexOf(m[1]) + 1;
    const y = m[3] ? +m[3] : +ref.slice(0, 4);
    const iso = validIso(y, mo, +m[2]);
    if (iso) push({ iso, raw: m[0], explicit: !!m[3], note: m[3] ? undefined : "سال ذکر نشده؛ سال تاریخ مبنا در نظر گرفته شد" });
  }
  // نسبی
  const rel: [RegExp, number, string][] = [
    [/(?:^|[^\p{L}])(امروز|today)(?:$|[^\p{L}])/u, 0, "امروز"],
    [/(?:^|[^\p{L}])(فردا|tomorrow)(?:$|[^\p{L}])/u, 1, "فردا"],
    [/(?:^|[^\p{L}])(پس فردا|پسفردا)(?:$|[^\p{L}])/u, 2, "پس‌فردا"],
    [/(?:^|[^\p{L}])(دیروز|yesterday)(?:$|[^\p{L}])/u, -1, "دیروز"],
  ];
  for (const [re, n, label] of rel) {
    const m = t.match(re);
    if (m) push({ iso: addDaysIso(ref, n), raw: m[1], explicit: false, note: `«${label}» — ${refNote}` });
  }
  return out;
}

/** تاریخ سند از سطرهای سرآیند (مثل «تاریخ: ...» یا «date: ...») */
export function findDocumentDate(text: string, capture: string): string | undefined {
  const head = text.split(/\r?\n/).slice(0, 12);
  for (const line of head) {
    const n = normalizeFa(line);
    if (/^(?:[#>*\-\s]*)(?:تاریخ(?: گزارش| سند| جلسه)?|date|report date)\s*[:：]/.test(n)) {
      const d = findDates(line, capture, true).find((x) => x.explicit);
      if (d) return d.iso;
    }
  }
  return undefined;
}
