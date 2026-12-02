// مرحله ۳ — وضعیت خودکار: پیشنهاد سلامت با منبع، و کارت مانع‌ها
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyOp, emptyDB } from "../lib/server/ops";
import { suggestHealth, suggestionReason } from "../lib/health";
import { computeAlerts } from "../lib/alerts";
import type { DB, Op } from "../lib/types";

const TODAY = "2026-12-02";
const NOW = `${TODAY}T10:00:00.000Z`;
const run = (db: DB, op: Op) => applyOp(db, op, NOW);
const mk = (db: DB, collection: any, data: any) => run(db, { type: "create", collection, data }).records![0].record;
const dim = (db: DB, p: any, key: string) => suggestHealth(db, db.data.projects.find((x) => x.id === p.id)!, TODAY).find((s) => s.key === key)!;

test("with nothing recorded every dimension is unknown, never guessed", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ" });
  for (const s of suggestHealth(db, p, TODAY)) {
    assert.equal(s.level, "نامعلوم", s.label);
    assert.ok(s.reason.length > 0);
    assert.deepEqual(s.sources, []);
  }
});

test("time: on schedule is good, one late task needs attention, late deliverable is critical", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ" });
  mk(db, "tasks", { projectId: p.id, title: "در موعد", due: "2026-12-10" });
  assert.equal(dim(db, p, "healthTime").level, "خوب");
  const late = mk(db, "tasks", { projectId: p.id, title: "دیر", due: "2026-11-28" });
  const t = dim(db, p, "healthTime");
  assert.equal(t.level, "نیازمند توجه");
  assert.deepEqual(t.sources, [{ collection: "tasks", id: late.id }], "the late task is named as the source");
  const d = mk(db, "deliverables", { projectId: p.id, title: "خ", due: "2026-11-30" });
  const t2 = dim(db, p, "healthTime");
  assert.equal(t2.level, "بحرانی");
  assert.ok(t2.sources.some((s) => s.id === d.id));
  // کار انجام‌شده دیگر شمرده نمی‌شود
  run(db, { type: "update", collection: "tasks", id: late.id, baseVersion: 1, patch: { status: "انجام‌شده" } });
  assert.ok(!dim(db, p, "healthTime").sources.some((s) => s.id === late.id));
});

test("time: a due date moved past its baseline needs attention", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ" });
  const t = mk(db, "tasks", { projectId: p.id, title: "ک", due: "2026-12-05" });
  run(db, { type: "update", collection: "tasks", id: t.id, baseVersion: 1, patch: { due: "2026-12-20" } });
  const s = dim(db, p, "healthTime");
  assert.equal(s.level, "نیازمند توجه");
  assert.match(s.reason, /مبنا/);
});

test("scope: pending change requests, and three of them is critical", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ" });
  mk(db, "deliverables", { projectId: p.id, title: "خ" });
  assert.equal(dim(db, p, "healthScope").level, "خوب");
  mk(db, "changes", { projectId: p.id, description: "۱" });
  assert.equal(dim(db, p, "healthScope").level, "نیازمند توجه");
  mk(db, "changes", { projectId: p.id, description: "۲" });
  mk(db, "changes", { projectId: p.id, description: "۳" });
  const s = dim(db, p, "healthScope");
  assert.equal(s.level, "بحرانی");
  assert.equal(s.sources.length, 3);
});

test("data: failed tests and open blockers", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ" });
  mk(db, "tests", { projectId: p.id, title: "آ", result: "موفق" });
  assert.equal(dim(db, p, "healthData").level, "خوب");
  const t = mk(db, "tasks", { projectId: p.id, title: "ک" });
  run(db, { type: "blockTask", id: t.id, baseVersion: 1, data: { reason: "مجوز" } });
  const s = dim(db, p, "healthData");
  assert.equal(s.level, "نیازمند توجه");
  assert.equal(s.sources[0].collection, "risks");
  mk(db, "tests", { projectId: p.id, title: "ب", result: "ناموفق" });
  mk(db, "tests", { projectId: p.id, title: "ج", result: "ناموفق" });
  assert.equal(dim(db, p, "healthData").level, "بحرانی");
});

test("finance: overdue invoice, long overdue is critical, spending over budget per currency", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ" });
  mk(db, "budgets", { projectId: p.id, category: "پیمانکار", amount: 100 });
  assert.equal(dim(db, p, "healthFinance").level, "خوب");
  mk(db, "expenses", { projectId: p.id, title: "ه", amount: 80 });
  mk(db, "commitments", { projectId: p.id, title: "ت", amount: 30 });
  const over = dim(db, p, "healthFinance");
  assert.equal(over.level, "نیازمند توجه");
  assert.match(over.reason, /بودجه/);
  mk(db, "expenses", { projectId: p.id, title: "دلاری", amount: 999, currency: "USD" });
  assert.match(dim(db, p, "healthFinance").reason, /\(ریال\)/, "currencies never mix");
  mk(db, "invoices", { projectId: p.id, number: "۱", amount: 50, status: "صادرشده", due: "2026-10-01" });
  assert.equal(dim(db, p, "healthFinance").level, "بحرانی");
});

test("suggestions are never saved on their own; accepting writes values, reason and history", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ" });
  mk(db, "tasks", { projectId: p.id, title: "دیر", due: "2026-11-28" });
  const before = db.audit.length;
  const sugg = suggestHealth(db, p, TODAY);
  assert.equal(db.audit.length, before, "computing a suggestion writes nothing");
  assert.equal(db.data.projects[0].healthTime, undefined);
  const patch: any = Object.fromEntries(sugg.map((s) => [s.key, s.level]));
  patch.healthReason = suggestionReason(sugg);
  run(db, { type: "update", collection: "projects", id: p.id, baseVersion: 1, patch, reason: "پذیرش پیشنهاد سلامت از داده ثبت‌شده" });
  const saved = db.data.projects[0];
  assert.equal(saved.healthTime, "نیازمند توجه");
  assert.match(saved.healthReason, /زمان: ۱ کار عقب‌افتاده/);
  assert.equal(db.audit.at(-1)!.reason, "پذیرش پیشنهاد سلامت از داده ثبت‌شده");
});

test("command room lists open blockers with owner, age and stopped tasks; resolved ones leave", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ" });
  const t = mk(db, "tasks", { projectId: p.id, title: "ک", owner: "علی" });
  run(db, { type: "blockTask", id: t.id, baseVersion: 1, data: { reason: "مجوز داده" } });
  const a = computeAlerts(db, false, {}, TODAY);
  assert.equal(a.blockers.length, 1);
  assert.match(a.blockers[0].note!, /علی/);
  assert.match(a.blockers[0].note!, new RegExp(t.id));
  assert.equal(computeAlerts(db, false, { owner: "رضا" }, TODAY).blockers.length, 0, "person filter applies");
  const k = db.data.risks[0];
  run(db, { type: "resolveBlocker", id: k.id, baseVersion: k.version, unblock: true });
  assert.equal(computeAlerts(db, false, {}, TODAY).blockers.length, 0);
});
