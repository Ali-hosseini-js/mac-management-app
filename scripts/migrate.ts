// ابزار خط فرمان مهاجرت SNP 1 → 2
//   npm run migrate:dry                 پیش‌نمایش (بدون نوشتن) روی داده فعلی
//   npm run migrate:dry -- <file.json>  پیش‌نمایش روی یک فایل پشتیبان نسخه ۱
//   npm run migrate                     مهاجرت واقعی (اول نسخه پشتیبان ساخته می‌شود)
//   npm run migrate:rollback -- <pre-migration-v1-….json>   بازگشت به داده نسخه ۱
// برنامه SNP 2 هنگام اولین اجرا خودش مهاجرت را با همین قواعد انجام می‌دهد؛ این ابزار برای کنترل دستی است.
import fs from "node:fs";
import path from "node:path";
import { migrateV1toV2, reportToText } from "../lib/server/migrate";
import { BACKUP_DIR, DB_FILE } from "../lib/server/paths";

const [cmd, arg] = process.argv.slice(2);
const stamp = () => new Date().toISOString().replace(/[:.]/g, "-");

function readJson(file: string) {
  if (!fs.existsSync(file)) throw new Error(`فایل پیدا نشد: ${file}`);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function atomicWrite(file: string, data: unknown) {
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1), "utf8");
  fs.renameSync(tmp, file);
}

try {
  if (cmd === "dry-run") {
    const file = arg ? path.resolve(arg) : DB_FILE;
    const raw = readJson(file);
    if (raw.schemaVersion !== 1) {
      console.log(`فایل ${file} نسخه ${raw.schemaVersion} است؛ مهاجرتی لازم نیست.`);
      process.exit(0);
    }
    const { report } = migrateV1toV2(raw);
    console.log(reportToText(report));
    console.log(`\n(پیش‌نمایش؛ چیزی نوشته نشد: ${file})`);
    process.exit(report.ok ? 0 : 2);
  } else if (cmd === "apply") {
    const raw = readJson(DB_FILE);
    if (raw.schemaVersion !== 1) {
      console.log(`داده فعلی نسخه ${raw.schemaVersion} است؛ مهاجرتی لازم نیست.`);
      process.exit(0);
    }
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const s = stamp();
    const backupFile = `pre-migration-v1-${s}.json`;
    const reportFile = `migration-report-${s}.txt`;
    fs.copyFileSync(DB_FILE, path.join(BACKUP_DIR, backupFile));
    const { db, report } = migrateV1toV2(raw);
    fs.writeFileSync(path.join(BACKUP_DIR, reportFile), reportToText(report) + "\n\n" + JSON.stringify(report, null, 1), "utf8");
    console.log(reportToText(report));
    if (!report.ok) {
      console.error(`\nکنترل تطبیق رد شد؛ داده دست‌نخورده ماند. گزارش: ${path.join(BACKUP_DIR, reportFile)}`);
      process.exit(2);
    }
    db.migrations = [...(db.migrations || []), { from: 1, to: 2, at: report.at, backupFile, reportFile }];
    atomicWrite(DB_FILE, db);
    console.log(`\nمهاجرت انجام شد. نسخه قبلی: ${path.join(BACKUP_DIR, backupFile)}`);
  } else if (cmd === "rollback") {
    if (!arg) throw new Error("مسیر فایل pre-migration-v1-….json را بدهید.");
    const file = path.isAbsolute(arg) ? arg : fs.existsSync(arg) ? path.resolve(arg) : path.join(BACKUP_DIR, arg);
    const raw = readJson(file);
    if (raw.schemaVersion !== 1 || !raw.data) throw new Error("این فایل پشتیبان نسخه ۱ نیست.");
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const keep = path.join(BACKUP_DIR, `before-rollback-v2-${stamp()}.json`);
    if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, keep);
    atomicWrite(DB_FILE, raw);
    console.log(`بازگشت انجام شد: داده نسخه ۱ از ${file} برگردانده شد.`);
    console.log(`داده نسخه ۲ (شامل هر ثبت پس از مهاجرت) در ${keep} نگه داشته شد.`);
    console.log("توجه: SNP 2 در اجرای بعدی دوباره مهاجرت می‌کند؛ برای ماندن در نسخه ۱، برنامه نسخه ۱.۱ را اجرا کنید.");
  } else {
    console.log("استفاده: tsx scripts/migrate.ts dry-run [file] | apply | rollback <file>");
    process.exit(1);
  }
} catch (e) {
  console.error("خطا:", (e as Error).message);
  process.exit(1);
}
