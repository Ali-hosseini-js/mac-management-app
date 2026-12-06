// آزمون روی دیسک در پوشه موقت جداگانه: ماندگاری پس از اجرای مجدد، مهاجرت خودکار، پشتیبان/بازیابی، پوشه‌ها و خواندن فایل
/* eslint-disable @typescript-eslint/no-explicit-any */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { v1Fixture } from "./fixtures/v1";

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "snp-store-"));
process.env.VETBI_DATA_DIR = path.join(TMP, "data");

const load = async () => {
  const store = await import("../lib/server/store");
  const paths = await import("../lib/server/paths");
  return { ...store, ...paths };
};

test("S1: first run seeds demo only; real records persist after restart", async () => {
  const s = await load();
  const db = await s.loadDB();
  assert.equal(db.schemaVersion, 2);
  assert.ok(Object.values(db.data).flat().every((r) => r.demo), "داده اولیه فقط نمایشی");
  const r = await s.execute("op-1", { type: "create", collection: "actions", data: { title: "اقدام واقعی" } });
  assert.ok(r.ok);
  // تکرار همان شناسه عملیات رکورد تکراری نمی‌سازد
  const again = await s.execute("op-1", { type: "create", collection: "actions", data: { title: "اقدام واقعی" } });
  assert.equal(again.replayed, true);
  s.resetMemory(); // شبیه بستن و باز کردن برنامه
  const db2 = await s.loadDB();
  assert.equal(db2.data.actions.filter((a) => a.title === "اقدام واقعی").length, 1);
  assert.ok(fs.existsSync(s.DB_FILE));
});

test("S2: a failed operation writes nothing (atomic)", async () => {
  const s = await load();
  const before = fs.readFileSync(s.DB_FILE, "utf8");
  const res = await s.execute("op-bad", { type: "commitImport", batch: { title: "x", sourceKind: "متن چسبانده", sourceText: "x", sha256: crypto.createHash("sha256").update("x").digest("hex") }, proposals: [{ key: "k", action: "update", collection: "actions", targetId: "AC-9999", data: {}, changes: [{ field: "status", old: "باز", new: "گزارش انجام" }], summary: "s", evidence: { quote: "q" }, state: "گزارش‌شده", ambiguities: [], selected: true, dedupeKey: "d", approve: true }] });
  assert.equal(res.ok, false);
  assert.equal(res.code, "conflict");
  assert.equal(fs.readFileSync(s.DB_FILE, "utf8"), before);
});

test("S3: backup and restore round trip keeps every record, ID and history entry; previous state is kept", async () => {
  const s = await load();
  const db = await s.loadDB();
  const exported = JSON.parse(JSON.stringify({ ...s.publicDB(db), audit: db.audit }));
  await s.execute("op-2", { type: "create", collection: "actions", data: { title: "پس از پشتیبان" } });
  const res = await s.restoreDB(exported);
  assert.ok(res.ok);
  const after = await s.loadDB();
  assert.equal(after.data.actions.some((a) => a.title === "پس از پشتیبان"), false);
  for (const c of Object.keys(exported.data)) assert.deepEqual(after.data[c as "actions"].map((r) => r.id), exported.data[c].map((r: any) => r.id));
  assert.ok(after.audit.length >= exported.audit.length);
  assert.ok(fs.existsSync(path.join(s.BACKUP_DIR, res.backup!)), "وضعیت قبلی نگه داشته شد");
  assert.equal((await s.restoreDB({ schemaVersion: 9, data: {} })).ok, false);
});

test("S4: restoring a v1 backup migrates it with a pre-migration backup and a report", async () => {
  const s = await load();
  const res = await s.restoreDB(v1Fixture());
  assert.ok(res.ok, res.error ?? "");
  assert.equal(res.migrated, true);
  const db = await s.loadDB();
  assert.equal(db.schemaVersion, 2);
  assert.ok(db.data.actions.find((a) => a.id === "TK-0001"));
  const files = fs.readdirSync(s.BACKUP_DIR);
  assert.ok(files.some((f) => f.startsWith("pre-migration-v1-")));
  const report = files.find((f) => f.startsWith("migration-report-"))!;
  assert.match(fs.readFileSync(path.join(s.BACKUP_DIR, report), "utf8"), /نتیجه: موفق/);
  assert.equal(db.migrations!.at(-1)!.from, 1);
});

test("S5: a v1 db.json on disk is migrated automatically on first start", async () => {
  const s = await load();
  fs.writeFileSync(s.DB_FILE, JSON.stringify(v1Fixture()));
  s.resetMemory();
  const db = await s.loadDB();
  assert.equal(db.schemaVersion, 2);
  assert.equal(JSON.parse(fs.readFileSync(s.DB_FILE, "utf8")).schemaVersion, 2);
  assert.equal(db.data.organizations.length, 2);
});

test("S6: folder links are read-only and refuse traversal, symlink escapes, home, root and the data folder", async () => {
  const f = await import("../lib/server/folders");
  const root = path.join(TMP, "projects");
  fs.mkdirSync(path.join(root, "sub"), { recursive: true });
  fs.writeFileSync(path.join(root, "report.md"), "# گزارش\n- اقدام: تست");
  fs.writeFileSync(path.join(root, "sub", "notes.txt"), "یادداشت");
  fs.writeFileSync(path.join(root, "app.sh"), "echo hi");
  fs.writeFileSync(path.join(TMP, "secret.md"), "محرمانه");
  fs.symlinkSync(path.join(TMP, "secret.md"), path.join(root, "link.md"));
  await assert.rejects(f.validateFolderPath(os.homedir()), /خانه/);
  await assert.rejects(f.validateFolderPath("/"), /دیسک/);
  await assert.rejects(f.validateFolderPath(process.env.VETBI_DATA_DIR!), /SNP/);
  await assert.rejects(f.validateFolderPath(path.join(TMP, "nope")), /وجود ندارد/);
  await assert.rejects(f.validateFolderPath("relative/path"), /کامل/);
  const real = await f.validateFolderPath(root);
  const folder: any = { id: "f1", label: "p", path: real, addedAt: "", files: {} };
  for (const bad of ["../secret.md", "/etc/passwd", "sub/../../secret.md", "link.md", "app.sh", "missing.md"]) {
    await assert.rejects(f.safeFolderFile(folder, bad), Error, bad);
  }
  assert.ok((await f.safeFolderFile(folder, "sub/notes.txt")).endsWith("notes.txt"));
  const mtimeBefore = fs.statSync(path.join(root, "report.md")).mtimeMs;
  const s1 = await f.scanFolder(folder);
  assert.deepEqual(s1.added.sort(), ["report.md", path.join("sub", "notes.txt")].sort(), "فقط قالب‌های مجاز، بدون پیوند نمادین");
  folder.files = s1.files;
  const s2 = await f.scanFolder(folder);
  assert.equal(s2.hashed, 0, "پویش افزایشی: فایل بدون تغییر دوباره خوانده نمی‌شود");
  assert.equal(s2.unchanged, 2);
  fs.writeFileSync(path.join(root, "sub", "notes.txt"), "یادداشت تازه‌تر");
  folder.files = s2.files;
  const s3 = await f.scanFolder(folder);
  assert.deepEqual(s3.changed, [path.join("sub", "notes.txt")]);
  fs.unlinkSync(path.join(root, "report.md"));
  folder.files = s3.files;
  const s4 = await f.scanFolder(folder);
  assert.deepEqual(s4.removed, ["report.md"]);
  assert.ok(mtimeBefore > 0);
});

test("S7: file readers — Markdown, DOCX, Telegram JSON, PDF fallback, type and size limits", async () => {
  const r = await import("../lib/server/readers");
  const md = r.readImportFile("x.md", Buffer.from("﻿# عنوان\n- اقدام: تست"));
  assert.ok(md.ok);
  assert.ok(md.text.startsWith("# عنوان"));
  // DOCX واقعی با zip سیستم
  const dir = fs.mkdtempSync(path.join(TMP, "docx-"));
  fs.mkdirSync(path.join(dir, "word"));
  fs.writeFileSync(path.join(dir, "[Content_Types].xml"), "<Types/>");
  fs.writeFileSync(path.join(dir, "word", "document.xml"), '<w:document><w:body><w:p><w:r><w:t>پروژه: آلفا</w:t></w:r></w:p><w:p><w:r><w:t>رضا باید گزارش را بفرستد &amp; پیگیری کند</w:t></w:r></w:p></w:body></w:document>');
  const docx = path.join(TMP, "t.docx");
  execFileSync("/usr/bin/zip", ["-q", "-r", docx, "[Content_Types].xml", "word"], { cwd: dir });
  const d = r.readImportFile("t.docx", fs.readFileSync(docx));
  assert.ok(d.ok, d.error ?? "");
  assert.deepEqual(d.text.split("\n"), ["پروژه: آلفا", "رضا باید گزارش را بفرستد & پیگیری کند"]);
  // تلگرام: تاریخ هر پیام نگه داشته می‌شود
  const tg = r.readImportFile("result.json", Buffer.from(JSON.stringify({ name: "تیم", type: "private_group", messages: [{ id: 1, type: "message", date: "2026-12-01T10:00:00", from: "سارا", text: ["گزارش ", { type: "bold", text: "انجام شد" }] }, { id: 2, type: "service", date: "2026-12-01T11:00:00", text: "" }] })));
  assert.ok(tg.ok);
  assert.equal(tg.kind, "خروجی تلگرام");
  assert.deepEqual(tg.lines, [{ text: "گزارش انجام شد", date: "2026-12-01", author: "سارا" }]);
  assert.match(tg.warnings[0], /نادیده/);
  const pdf = r.readImportFile("a.pdf", Buffer.from("%PDF-1.4\n1 0 obj<<>>stream\nxx\nendstream"));
  assert.ok(pdf.ok);
  assert.equal(pdf.text, "");
  assert.match(pdf.warnings[0], /قابل استخراج نیست/);
  assert.equal(r.readImportFile("a.exe", Buffer.from("x")).ok, false);
  assert.equal(r.readImportFile("a.md", Buffer.alloc(r.IMPORT_MAX_BYTES + 1)).ok, false);
  assert.equal(r.readImportFile("bad.json", Buffer.from('{"a":1}')).ok, false);
});

test("S8: concurrent first requests migrate exactly once", async () => {
  const s = await load();
  fs.writeFileSync(s.DB_FILE, JSON.stringify(v1Fixture()));
  const before = fs.readdirSync(s.BACKUP_DIR).filter((f) => f.startsWith("pre-migration-v1-")).length;
  s.resetMemory();
  const dbs = await Promise.all([s.loadDB(), s.loadDB(), s.loadDB(), s.loadDB()]);
  assert.ok(dbs.every((d) => d === dbs[0]));
  const after = fs.readdirSync(s.BACKUP_DIR).filter((f) => f.startsWith("pre-migration-v1-")).length;
  assert.equal(after - before, 1);
});
