import { isoToJalali, JALALI_MONTHS } from "./jalali";

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

export function faDigits(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  return String(v).replace(/\d/g, (d) => FA_DIGITS[+d]);
}

/** ارقام فارسی/عربی را به لاتین برمی‌گرداند و جداکننده‌ها را حذف می‌کند */
export function toLatinDigits(v: string): string {
  return v
    .replace(/[۰-۹]/g, (c) => String(FA_DIGITS.indexOf(c)))
    .replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)));
}

export function fmtInt(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return faDigits(Math.trunc(n).toLocaleString("en-US")).replace(/,/g, "٬");
}

export function fmtDate(iso: string | null | undefined, opts: { long?: boolean } = {}): string {
  if (!iso) return "";
  const j = isoToJalali(iso);
  if (opts.long) return `${faDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]} ${faDigits(j.jy)}`;
  return faDigits(`${j.jy}/${String(j.jm).padStart(2, "0")}/${String(j.jd).padStart(2, "0")}`);
}

/** زمان کامل (ISO با منطقه زمانی) → «۱۴۰۵/۰۸/۰۳ ساعت ۱۴:۳۰» به وقت محلی */
export function fmtDateTime(isoTs: string | null | undefined): string {
  if (!isoTs) return "";
  const d = new Date(isoTs);
  const local = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return `${fmtDate(local)} ساعت ${faDigits(String(d.getHours()).padStart(2, "0"))}:${faDigits(String(d.getMinutes()).padStart(2, "0"))}`;
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${fmtInt(n)} بایت`;
  if (n < 1024 * 1024) return `${faDigits((n / 1024).toFixed(1))} کیلوبایت`;
  if (n < 1024 * 1024 * 1024) return `${faDigits((n / 1024 / 1024).toFixed(1))} مگابایت`;
  return `${faDigits((n / 1024 / 1024 / 1024).toFixed(2))} گیگابایت`;
}

/* ---------------- پول ----------------
 * پایه ذخیره‌سازی: عدد صحیح در کوچک‌ترین واحد.
 *   IRR → ریال ، USD/EUR → سنت
 * هیچ محاسبه‌ای با اعشار انجام نمی‌شود و ارزهای متفاوت با هم جمع نمی‌شوند.
 */
export type Currency = "IRR" | "USD" | "EUR";
export type IrrUnit = "toman" | "rial";

export const CURRENCIES: { value: Currency; label: string }[] = [
  { value: "IRR", label: "ریال ایران" },
  { value: "USD", label: "دلار آمریکا" },
  { value: "EUR", label: "یورو" },
];

export function unitLabel(cur: Currency, irrUnit: IrrUnit): string {
  if (cur === "IRR") return irrUnit === "toman" ? "تومان" : "ریال";
  return cur === "USD" ? "دلار" : "یورو";
}

/** ضریب تبدیل از واحد نمایشی به واحد ذخیره */
export function unitFactor(cur: Currency, irrUnit: IrrUnit): number {
  if (cur === "IRR") return irrUnit === "toman" ? 10 : 1;
  return 100;
}

export function fmtMoney(
  stored: number | null | undefined,
  cur: Currency = "IRR",
  irrUnit: IrrUnit = "toman",
  withUnit = true,
): string {
  if (stored === null || stored === undefined || stored === ("" as unknown)) return "تعیین‌نشده";
  const f = unitFactor(cur, irrUnit);
  const neg = stored < 0;
  const abs = Math.abs(stored);
  const whole = Math.trunc(abs / f);
  const rest = abs - whole * f;
  let s = fmtInt(whole);
  if (rest !== 0) {
    const digits = f === 100 ? 2 : 1;
    s += "٫" + faDigits(String(rest).padStart(digits, "0"));
  }
  if (neg) s = "−" + s;
  return withUnit ? `${s} ${unitLabel(cur, irrUnit)}` : s;
}

/**
 * متن ورودی کاربر (در واحد نمایشی) → عدد صحیح ذخیره.
 * بدون استفاده از اعشار شناور: رشته را به دو بخش صحیح/اعشار می‌شکند.
 */
export function parseMoneyInput(text: string, cur: Currency, irrUnit: IrrUnit): number | null {
  const t = toLatinDigits(text).replace(/[,٬\s]/g, "").replace("٫", ".").replace("/", ".");
  if (t === "") return null;
  const m = t.match(/^(-?)(\d+)(?:\.(\d+))?$/);
  if (!m) return NaN;
  const f = unitFactor(cur, irrUnit);
  const fracDigits = f === 1 ? 0 : f === 10 ? 1 : 2;
  const frac = (m[3] || "").slice(0, fracDigits).padEnd(fracDigits, "0");
  if ((m[3] || "").length > fracDigits && /[1-9]/.test((m[3] || "").slice(fracDigits))) return NaN;
  const v = Number(m[2]) * f + (fracDigits ? Number(frac) : 0);
  if (!Number.isSafeInteger(v)) return NaN;
  return m[1] ? -v : v;
}

/** نمایش مقدار ذخیره‌شده در فیلد ورودی (لاتین، بدون جداکننده) */
export function moneyToInput(stored: number | null | undefined, cur: Currency, irrUnit: IrrUnit): string {
  if (stored === null || stored === undefined) return "";
  const f = unitFactor(cur, irrUnit);
  const whole = Math.trunc(Math.abs(stored) / f);
  const rest = Math.abs(stored) - whole * f;
  const sign = stored < 0 ? "-" : "";
  if (!rest) return sign + String(whole);
  return `${sign}${whole}.${String(rest).padStart(f === 100 ? 2 : 1, "0")}`;
}

/** جمع گروه‌بندی‌شده بر اساس ارز */
export type MoneyByCur = Partial<Record<Currency, number>>;

export function addMoney(acc: MoneyByCur, amount: number | null | undefined, cur: Currency | undefined) {
  if (amount === null || amount === undefined) return acc;
  const c = cur || "IRR";
  acc[c] = (acc[c] || 0) + amount;
  return acc;
}

export function fmtMoneyMulti(m: MoneyByCur, irrUnit: IrrUnit): string {
  const keys = Object.keys(m) as Currency[];
  if (!keys.length) return fmtMoney(0, "IRR", irrUnit);
  return keys.map((k) => fmtMoney(m[k]!, k, irrUnit)).join(" + ");
}
