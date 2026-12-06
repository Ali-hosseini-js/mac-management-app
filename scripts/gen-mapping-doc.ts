// تولید سند نگاشت فیلدبه‌فیلد از همان جدولی که مهاجرت اجرا می‌کند (docs/MIGRATION-MAPPING.md)
//   npx tsx scripts/gen-mapping-doc.ts [مسیر پشتیبان نسخه ۱ برای شمارش پیش‌نمایش]
import fs from "node:fs";
import path from "node:path";
import { MAPPINGS, migrateV1toV2 } from "../lib/server/migrate";
import { ENTITIES as V1 } from "../lib/legacy/schemaV1";
import { ENTITIES as V2 } from "../lib/schema";

/** فیلدهایی که با تبدیل (تابع set) یا ساخت رکورد مشتق مصرف می‌شوند؛ مقدار اصلی هم در legacy می‌ماند */
const TRANSFORMED: Record<string, Record<string, string>> = {
  clients: {
    nextAction: "← «اقدام پیگیری» مشتق (عنوان)",
    nextActionDue: "← «اقدام پیگیری» مشتق (موعد و موعد مبنا)",
    contactName: "← «فرد» مرتبط با سازمان",
    contactRole: "← نقش همان «فرد»",
    contactPhone: "← تلفن همان «فرد»",
    contactEmail: "← ایمیل همان «فرد»",
    decisionMaker: "← «فرد» با نقش «تصمیم‌گیر»",
    problemOwner: "← «فرد» با نقش «صاحب مسئله»",
  },
  projects: { status: "← `status` با نگاشت (منتظر مشتری ← منتظر دیگران؛ منتظر تیم ← فعال)", nextAction: "← «اقدام» مشتق اگر کار باز نبود", nextActionDue: "← موعد همان اقدام" },
  problems: { description: "← `title` (سطر اول) و `body` (کامل)" },
  deliverables: { acceptance: "← `status` (پذیرفته‌شده/ردشده/در انتظار پذیرش)", teamStatus: "← `status` (گزارش تکمیل/در حال انجام)" },
  tasks: { status: "← `status` با نگاشت (در بررسی ← گزارش انجام)", side: "← «مشتری» یعنی `status`=منتظر دیگران و `waitingOn`=سازمان پروژه" },
  approvals: { status: "← `status` (تأیید ← مصوب، درخواست‌شده ← در انتظار تصمیم)", type: "← `approvalType`" },
  changes: { status: "← `status` (پیشنهادی ← پیشنهاد، در انتظار تأیید ← در انتظار تصمیم)", description: "← `subject` (سطر اول) و `decision`", impactScope: "← `impact`", impactTime: "← `impact`", impactCost: "← `impact`", impactSecurity: "← `impact`", decisionId: "← `approvedByDecision`" },
  tickets: { status: "← `status` (حل‌شده/بسته ← انجام‌شده، منتظر مشتری ← منتظر دیگران)", severity: "← `priority` (بحرانی/بالا ← بالا)" },
};

const out: string[] = [];
out.push("# نگاشت فیلدبه‌فیلد مهاجرت SNP 1 → SNP 2", "");
out.push("این سند خودکار از `lib/server/migrate.ts` (جدول `MAPPINGS`) ساخته شده است؛ همان جدولی که مهاجرت واقعی اجرا می‌کند.", "");
out.push("قواعد کلی:", "");
out.push("- شناسه‌ها تغییر نمی‌کنند (مثلاً TK-0001 در «اقدام‌ها» همان TK-0001 است). رکورد جدید پیشوند تازه می‌گیرد (AC-، OR-، …).");
out.push("- هیچ رکوردی حذف نمی‌شود. فیلدی که جای مستقیم ندارد، در `legacy.fields` همان رکورد نگه داشته و در صفحه رکورد زیر «سوابق نسخه ۱» نمایش داده می‌شود.");
out.push("- فیلدهای سیستمی (id، demo، version، زمان‌ها، سازنده، بایگانی، ابطال، dedupeKey، projectId، currency) بدون تغییر منتقل می‌شوند.");
out.push("- سوابق تغییرات کامل حفظ می‌شود؛ نام مجموعه در رویدادها به‌روز و نام قدیم در `legacyCollection` نگه داشته می‌شود.", "");

for (const m of MAPPINGS) {
  const v1 = (V1 as Record<string, { label: string; fields: { key: string; label: string }[] }>)[m.from];
  const v2 = V2[m.to];
  out.push(`## ${m.form} — ${v1.label} (\`${m.from}\`) ← ${v2.label} (\`${m.to}\`)`, "", m.note, "");
  out.push("| فیلد نسخه ۱ | برچسب | مقصد در نسخه ۲ |", "| --- | --- | --- |");
  for (const f of v1.fields) {
    const to = m.fields[f.key];
    const label = to ? v2.fields.find((x) => x.key === to)?.label || to : "";
    const tr = TRANSFORMED[m.from]?.[f.key];
    out.push(`| \`${f.key}\` | ${f.label} | ${to ? `\`${to}\` (${label})` : tr ? `${tr}؛ مقدار اصلی در \`legacy.fields\`` : "در `legacy.fields` حفظ می‌شود"} |`);
  }
  if (m.passthrough?.length) out.push(`| ${m.passthrough.map((x) => `\`${x}\``).join("، ")} | ساختاری | بدون تغییر منتقل می‌شود |`);
  if (m.set) out.push("", "مقادیر تبدیلی/ثابت این فرم در تابع `set` همین جدول تعریف شده‌اند (مثلاً نوع، وضعیت نگاشت‌شده، سازمان از پروژه).");
  out.push("");
}

out.push("## رکوردهای مشتق (فقط از مقادیر ثبت‌شده، بدون حدس)", "");
out.push("- «افراد»: هر نام در `settings.people` (عضو تیم) و رابط/تصمیم‌گیر/صاحب مسئله هر مجموعه (F01)، بدون تکرار.");
out.push("- «اقدام پیگیری»: «اقدام بعدی» هر مجموعه (F01) و «اقدام بعدی» دستی پروژه (F02) فقط اگر پروژه کار باز نداشت؛ با موعد و مسئول همان رکورد و فیلد `origin`.", "");
out.push("## کنترل‌های تطبیق (هر مهاجرت؛ اگر یکی رد شود چیزی نوشته نمی‌شود)", "");
out.push("1. همه رکوردهای نسخه ۱ دقیقاً یک بار در مجموعه مقصد، با همان شناسه", "2. نبود شناسه تکراری", "3. سلامت همه ارجاع‌ها (سازمان، نقطه عطف، وابستگی، اقدام متوقف، تخصیص و …)", "4. برابری همه جمع‌های مالی به تفکیک ارز، جدا برای داده واقعی و نمایشی", "5. حفظ تصمیم‌ها/تأییدهای مصوب", "6. حفظ شواهد پذیرش (با پذیرنده)", "7. حفظ قفل صورتحساب‌های صادرشده/ابطال‌شده", "8. حفظ نسخه‌های فایل و مسیرها", "9. حفظ همه رویدادهای سوابق", "");

const sample = process.argv[2];
if (sample && fs.existsSync(sample)) {
  const { report } = migrateV1toV2(JSON.parse(fs.readFileSync(sample, "utf8")));
  out.push("## شمارش پیش‌نمایش روی داده فعلی (بدون محتوا)", "", `منبع: نسخه پشتیبان پایه پیش از تغییرات (${path.basename(sample)}) — نتیجه: ${report.ok ? "موفق" : "ناموفق"}`, "");
  out.push("| فرم | از | به | ورودی | خروجی | واقعی | نمایشی |", "| --- | --- | --- | --- | --- | --- | --- |");
  for (const c of report.counts) out.push(`| ${c.form} | ${c.from} | ${c.to} | ${c.in} | ${c.out} | ${c.real} | ${c.demo} |`);
  out.push("", "رکوردهای مشتق: " + (report.created.map((c) => `${c.collection} ${c.count} (${c.reason})`).join("؛ ") || "هیچ"), "");
  for (const c of report.checks) out.push(`- ${c.ok ? "✔" : "✘"} ${c.name} — ${c.detail}`);
  out.push("");
}

fs.writeFileSync(path.join("docs", "MIGRATION-MAPPING.md"), out.join("\n"));
console.log("docs/MIGRATION-MAPPING.md نوشته شد");
