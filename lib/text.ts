// یکسان‌سازی متن فارسی برای جست‌وجو و تطبیق نام‌ها (ی/ک عربی، نیم‌فاصله، اعراب، ارقام).
const AR_FA: Record<string, string> = { "ي": "ی", "ى": "ی", "ك": "ک", "ۀ": "ه", "ة": "ه", "أ": "ا", "إ": "ا", "آ": "ا", "ؤ": "و" };

export function normalizeFa(s: string | undefined | null): string {
  if (!s) return "";
  return String(s)
    .replace(/[يىكۀةأإآؤ]/g, (c) => AR_FA[c] || c)
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[‌‍‎‏]/g, " ")
    .replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)))
    .replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)))
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** آیا needle به‌صورت واژه کامل (نه بخشی از واژه دیگر) در hay آمده است؟ هر دو باید نرمال شده باشند. */
export function containsWord(hay: string, needle: string): boolean {
  if (!needle || needle.length < 2) return false;
  let i = hay.indexOf(needle);
  while (i >= 0) {
    const before = i === 0 ? " " : hay[i - 1];
    const after = i + needle.length >= hay.length ? " " : hay[i + needle.length];
    if (!/[\p{L}\p{N}]/u.test(before) && !/[\p{L}\p{N}]/u.test(after)) return true;
    i = hay.indexOf(needle, i + 1);
  }
  return false;
}
