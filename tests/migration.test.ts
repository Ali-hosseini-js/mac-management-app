import { test } from "node:test";
import assert from "node:assert/strict";
import { migrateV1toV2, MAPPINGS, reportToText } from "../lib/server/migrate";
import { applyOp } from "../lib/server/ops";
import { financeSummary, progress } from "../lib/calc";
import { ENTITIES as V1 } from "../lib/legacy/schemaV1";
import { v1Fixture } from "./fixtures/v1";

const NOW = "2026-10-10T08:00:00.000Z";

test("M1: all 25 legacy forms are mapped, and every check passes", () => {
  assert.equal(MAPPINGS.length, 25);
  assert.deepEqual(MAPPINGS.map((m) => m.form), Array.from({ length: 25 }, (_, i) => `F${String(i + 1).padStart(2, "0")}`));
  assert.deepEqual(new Set(MAPPINGS.map((m) => m.from)), new Set(Object.keys(V1)));
  const { report } = migrateV1toV2(v1Fixture(), NOW);
  for (const c of report.checks) assert.ok(c.ok, `${c.name}: ${c.detail}`);
  assert.ok(report.ok);
  assert.match(reportToText(report), /موفق/);
});

test("M2: IDs are kept, nothing is deleted, input is not mutated", () => {
  const v1 = v1Fixture();
  const snapshot = JSON.stringify(v1);
  const { db } = migrateV1toV2(v1, NOW);
  assert.equal(JSON.stringify(v1), snapshot);
  assert.equal(db.schemaVersion, 2);
  const ids = new Set(Object.values(db.data).flat().map((r) => r.id));
  for (const list of Object.values(v1.data) as { id: string }[][]) for (const r of list) assert.ok(ids.has(r.id), r.id);
  assert.ok(db.data.actions.find((a) => a.id === "TK-0001"));
  assert.ok(db.data.actions.find((a) => a.id === "ST-0001"));
  assert.ok(db.data.organizations.find((o) => o.id === "CL-0001"));
  assert.ok(db.data.sources.find((s) => s.id === "DOC-0001"));
  assert.equal(db.data.projects.find((p) => p.id === "PR-D001")!.demo, true);
});

test("M3: field mapping — statuses, links and legacy fields preserved", () => {
  const { db } = migrateV1toV2(v1Fixture(), NOW);
  const get = (c: keyof typeof db.data, id: string) => db.data[c].find((r) => r.id === id)!;
  // پروژه: تجاری، سازمان، مسئول؛ «منتظر مشتری» → «منتظر دیگران»؛ سلامت دستی در سوابق
  const p = get("projects", "PR-0001");
  assert.equal(p.type, "تجاری");
  assert.equal(p.organizationId, "CL-0001");
  assert.equal(p.owner, "سارا");
  assert.equal(p.status, "منتظر دیگران");
  assert.equal(p.stage, "execution");
  assert.equal(p.legacy!.fields.healthTime, "خوب");
  assert.equal(p.legacy!.fields.status, "منتظر مشتری");
  // کار طرف مشتری → منتظر سازمان پروژه
  const t2 = get("actions", "TK-0002");
  assert.equal(t2.status, "منتظر دیگران");
  assert.equal(t2.waitingOn, "شرکت آزمون یک");
  assert.equal(t2.eventId, "MT-0001");
  assert.equal(get("actions", "TK-0004").status, "گزارش انجام");
  assert.equal(get("actions", "TK-0001").legacy!.fields.delayReason, "تأخیر داده");
  assert.equal(get("actions", "TK-0001").milestoneId, "DL-0002");
  // تیکت → اقدام پشتیبانی
  const st = get("actions", "ST-0001");
  assert.equal(st.kind, "پشتیبانی");
  assert.equal(st.priority, "بالا");
  assert.equal(st.due, "2026-10-03");
  assert.equal(st.legacy!.fields.clockStop, "منتظر لاگ");
  // خروجی: «انجام‌شده توسط تیم» ≠ پذیرفته‌شده
  assert.equal(get("milestones", "DL-0001").status, "پذیرفته‌شده");
  assert.equal(get("milestones", "DL-0002").status, "گزارش تکمیل");
  // تصمیم‌ها: نسخه‌بندی، تأیید و تغییر دامنه
  assert.equal(get("decisions", "DC-0001").status, "جایگزین‌شده");
  assert.equal(get("decisions", "DC-0001").supersededBy, "DC-0002");
  assert.equal(get("decisions", "DC-0001").eventId, "MT-0001");
  assert.equal(get("decisions", "AP-0001").kind, "تأیید");
  assert.equal(get("decisions", "AP-0001").status, "مصوب");
  assert.equal(get("decisions", "AP-0001").decider, "مدیر");
  assert.equal(get("decisions", "CR-0001").kind, "تغییر دامنه");
  assert.match(get("decisions", "CR-0001").impact, /زمان: دو هفته/);
  // مانع: کارهای متوقف → اقدام‌های متوقف
  assert.deepEqual(get("risks", "RK-0001").blockedActions, ["TK-0003"]);
  assert.equal(get("risks", "RK-0001").restoreStatus["TK-0003"], "باز");
  // سوابق فنی
  assert.equal(get("references", "PB-0001").kind, "مسئله");
  assert.equal(get("references", "PB-0001").title, "گزارش‌ها دیر آماده می‌شوند");
  assert.equal(get("references", "TS-0001").milestoneId, "DL-0001");
  // مالی
  assert.equal(get("billing", "BS-0002").milestoneId, "DL-0002");
  assert.equal(get("invoices", "IN-0001").organizationId, "CL-0001");
  assert.equal(get("expenses", "EX-0001").legacy!.fields.isPresale, true);
  assert.deepEqual(get("sources", "DOC-0001").versions[0].stored, "PR-0001/DOC-0001/v1-c.pdf");
  // تنظیمات
  assert.equal(db.settings.lastReviewAt, "2026-09-30T10:00:00.000Z");
  assert.equal(db.settings.userName, "مدیر");
});

test("M4: derived contacts and follow-up actions are created only from recorded values", () => {
  const { db, report } = migrateV1toV2(v1Fixture(), NOW);
  const names = db.data.contacts.map((c) => c.name).sort();
  assert.deepEqual(names, ["آقای رابط", "خانم تصمیم", "رضا", "سارا"].sort());
  assert.equal(db.data.contacts.find((c) => c.name === "سارا")!.role, "تحلیلگر");
  assert.equal(db.data.contacts.find((c) => c.name === "آقای رابط")!.organizationId, "CL-0001");
  // CL-0001 به پروژه‌ای با کار باز تبدیل شده بود: اقدام بعدی آن تکرار نمی‌شود
  const follow = db.data.actions.filter((a) => a.origin);
  assert.deepEqual(follow.map((a) => a.title).sort(), ["تماس پیگیری", "جلسه آغاز"].sort());
  const call = follow.find((a) => a.title === "تماس پیگیری")!;
  assert.equal(call.organizationId, "CL-0002");
  assert.equal(call.due, "2026-10-15");
  assert.equal(call.projectId, undefined);
  assert.ok(report.created.some((c) => c.collection === "contacts"));
  // شناسه‌های تازه با پیشوند جدید ساخته می‌شوند و با شناسه قدیمی برخورد ندارند
  assert.ok(follow.every((a) => a.id.startsWith("AC-")));
});

test("M5: finance reconciles per currency and progress uses only accepted milestones", () => {
  const v1 = v1Fixture();
  const { db } = migrateV1toV2(v1, NOW);
  const before = financeSummary(v1, (r) => !r.demo, "2026-10-10");
  const after = financeSummary(db, (r) => !r.demo, "2026-10-10");
  assert.deepEqual(after, before);
  assert.equal(after.agreed.IRR, 900_000_000);
  assert.equal(after.receivable.IRR, 250_000_000);
  assert.equal(after.advances.IRR, 50_000_000);
  assert.equal(after.openCommitments.IRR, 30_000_000);
  assert.equal(after.invoiced.USD, undefined); // ابطال‌شده شمرده نمی‌شود
  const prog = progress(db, db.data.projects.find((p) => p.id === "PR-0001")!);
  assert.equal(prog.mode, "percent");
  assert.equal(prog.percent, 50);
});

test("M6: migrated data keeps working with v2 rules (locks, versioning, counters)", () => {
  const { db } = migrateV1toV2(v1Fixture(), NOW);
  // شمارنده ادامه دارد: پروژه بعدی PR-0003
  const r = applyOp(db, { type: "create", collection: "projects", data: { title: "پروژه جدید" } }, NOW);
  assert.equal(r.records![0].record.id, "PR-0003");
  // صورتحساب صادرشده هنوز قفل است
  const inv = db.data.invoices.find((i) => i.id === "IN-0001")!;
  assert.throws(() => applyOp(db, { type: "update", collection: "invoices", id: inv.id, baseVersion: inv.version, patch: { amount: 1 } }, NOW), /صادرشده/);
  // تصمیم مصوب فقط با اصلاح نسخه جدید می‌گیرد
  const d = db.data.decisions.find((x) => x.id === "DC-0002")!;
  assert.throws(() => applyOp(db, { type: "update", collection: "decisions", id: d.id, baseVersion: d.version, patch: { decision: "دیگر" } }, NOW), /اصلاح تصمیم/);
  // رفع مانع مهاجرت‌شده، اقدام را به وضعیت قبلی برمی‌گرداند
  const k = db.data.risks.find((x) => x.id === "RK-0001")!;
  applyOp(db, { type: "resolveBlocker", id: k.id, baseVersion: k.version, unblock: true }, NOW);
  assert.equal(db.data.actions.find((a) => a.id === "TK-0003")!.status, "باز");
});

test("M7: audit history is preserved with renamed collections", () => {
  const { db } = migrateV1toV2(v1Fixture(), NOW);
  assert.equal(db.audit.length, 4);
  const a1 = db.audit.find((e) => e.id === "a1")!;
  assert.equal(a1.collection, "actions");
  assert.equal((a1 as unknown as { legacyCollection: string }).legacyCollection, "tasks");
  assert.equal(db.audit.at(-1)!.op, "migrate");
});

test("M8: a broken v1 file stops migration instead of writing partial data", () => {
  const v1 = v1Fixture();
  v1.data.tasks[0].deliverableId = "DL-9999"; // ارجاع شکسته
  const { report } = migrateV1toV2(v1, NOW);
  assert.equal(report.ok, false);
  assert.ok(report.checks.find((c) => c.name.includes("ارجاع") && !c.ok));
  assert.throws(() => migrateV1toV2({ schemaVersion: 2 }), /نسخه ۱/);
});
