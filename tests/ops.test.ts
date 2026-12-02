import { test } from "node:test";
import assert from "node:assert/strict";
import { applyOp, emptyDB, OpError } from "../lib/server/ops";
import { seedDemo } from "../lib/server/seed";
import { financeSummary, invoiceBalance, progress } from "../lib/calc";
import type { DB, Op } from "../lib/types";

const NOW = "2026-10-25T10:00:00.000Z";
function fresh() { return emptyDB(); }
function run(db: DB, op: Op) { return applyOp(db, op, NOW); }
function mk(db: DB, collection: any, data: any) { return run(db, { type: "create", collection, data }).records![0].record; }
function err(fn: () => unknown, re?: RegExp) {
  try { fn(); } catch (e) { assert.ok(e instanceof OpError, String(e)); if (re) assert.match((e as Error).message, re); return e as OpError; }
  assert.fail("expected error");
}

test("seed builds consistent demo data and keeps it out of real totals", () => {
  const db = fresh();
  seedDemo(db);
  assert.equal(db.settings.mode, "real");
  assert.ok(db.data.projects.every((p) => p.demo));
  const real = financeSummary(db, (r) => !r.demo);
  assert.deepEqual(real.received, {});
  const demo = financeSummary(db, (r) => r.demo);
  assert.equal(demo.received.IRR, 300_000_000);
  assert.equal(demo.receivable.IRR, 150_000_000);
  assert.equal(demo.overdue.IRR, 150_000_000);
  assert.equal(demo.advances.IRR, 50_000_000);
  assert.equal(demo.expenses.IRR, 170_000_000); // 120 + 50 converted
  assert.equal(demo.openCommitments.IRR, 80_000_000); // converted one not double counted
  assert.equal(demo.netCash.IRR, 200_000_000);
  const p = db.data.projects.find((x) => x.title.includes("فرضی"))!;
  assert.deepEqual(progress(db, p), { mode: "percent", percent: 20, accepted: 1, total: 3 });
});

test("1: client → project keeps link and is not duplicated", () => {
  const db = fresh();
  const c = mk(db, "clients", { name: "الف" });
  run(db, { type: "clientToProject", id: c.id, baseVersion: 1, data: {} });
  const c2 = db.data.clients[0];
  assert.equal(db.data.projects[0].clientId, c.id);
  assert.equal(c2.projectId, db.data.projects[0].id);
  err(() => run(db, { type: "clientToProject", id: c.id, baseVersion: c2.version, data: {} }), /قبلاً/);
  err(() => mk(db, "clients", { name: " الف " }), /همین نام/);
});

test("2: draft task without owner/due is saved without inventing values", () => {
  const db = fresh();
  const p = mk(db, "projects", { title: "پ" });
  const t = mk(db, "tasks", { projectId: p.id, title: "کار" });
  assert.equal(t.owner, undefined);
  assert.equal(t.due, undefined);
});

test("3: stage gate blocks without prerequisites, allows exception with reason", () => {
  const db = fresh();
  const p = mk(db, "projects", { title: "پ" });
  err(() => run(db, { type: "advanceStage", id: p.id, baseVersion: 1, to: "discovery", checks: [] }), /شرط عبور/);
  err(() => run(db, { type: "advanceStage", id: p.id, baseVersion: 1, to: "execution", checks: [] }), /مرحله بعدی/);
  run(db, { type: "advanceStage", id: p.id, baseVersion: 1, to: "discovery", checks: [], exception: { reason: "دستور مدیر", approver: "مدیر طرح" } });
  assert.equal(db.data.projects[0].stage, "discovery");
  assert.equal(db.data.projects[0].stageHistory[0].exception.approver, "مدیر طرح");
});

test("4: re-entering meeting items does not duplicate tasks/decisions", () => {
  const db = fresh();
  const p = mk(db, "projects", { title: "پ" });
  const m = mk(db, "meetings", { projectId: p.id, subject: "ج" });
  const items = [{ key: "x", kind: "task" as const, text: "کار ۱" }, { key: "y", kind: "decision" as const, text: "تصمیم ۱" }];
  run(db, { type: "meetingItems", id: m.id, baseVersion: 1, items });
  run(db, { type: "meetingItems", id: m.id, baseVersion: 2, items });
  assert.equal(db.data.tasks.length, 1);
  assert.equal(db.data.decisions.length, 1);
});

test("T1.3: a meeting saved with its rows creates tasks and decisions once", () => {
  const db = fresh();
  const p = mk(db, "projects", { title: "پ" });
  const items = [
    { key: "a", kind: "task" as const, text: "ارسال نمونه داده", side: "مشتری", owner: "رابط", due: "2026-12-10" },
    { key: "b", kind: "task" as const, text: "  " },
    { key: "c", kind: "decision" as const, text: "شروع فاز دوم" },
  ];
  const res = run(db, { type: "create", collection: "meetings", data: { projectId: p.id, subject: "جلسه", date: "2026-12-02" }, items });
  const m = db.data.meetings[0];
  assert.equal(db.data.tasks.length, 1, "empty rows are skipped");
  assert.equal(db.data.tasks[0].side, "مشتری");
  assert.equal(db.data.tasks[0].meetingId, m.id);
  assert.equal(db.data.decisions[0].status, "پیشنهاد");
  assert.equal(db.data.decisions[0].date, "2026-12-02");
  assert.equal(m.items.length, 2);
  assert.ok(m.items.every((i: any) => i.createdRef));
  assert.ok(res.records!.some((r) => r.collection === "tasks") && res.records!.some((r) => r.collection === "decisions"));
  // ذخیره دوباره همان ردیف‌ها از پنجره صورت‌جلسه، تکراری نمی‌سازد
  run(db, { type: "meetingItems", id: m.id, baseVersion: m.version, items: m.items });
  assert.equal(db.data.tasks.length, 1);
  assert.equal(db.data.decisions.length, 1);
  err(() => run(db, { type: "create", collection: "tasks", data: { projectId: p.id, title: "x" }, items: [] }), /صورت‌جلسه/);
});

test("5: revising an approved decision keeps the old version", () => {
  const db = fresh();
  const p = mk(db, "projects", { title: "پ" });
  const d = mk(db, "decisions", { projectId: p.id, subject: "س", decision: "الف", status: "مصوب" });
  err(() => run(db, { type: "update", collection: "decisions", id: d.id, baseVersion: 1, patch: { decision: "ب" } }), /اصلاح تصمیم/);
  run(db, { type: "reviseDecision", id: d.id, baseVersion: 1, data: { decision: "ب" }, reason: "دلیل" });
  assert.equal(db.data.decisions[0].status, "جایگزین‌شده");
  assert.equal(db.data.decisions[1].status, "مصوب");
  assert.equal(db.data.decisions[1].supersedes, d.id);
});

test("6: change cannot be approved without approved decision", () => {
  const db = fresh();
  const p = mk(db, "projects", { title: "پ" });
  const c = mk(db, "changes", { projectId: p.id, description: "ت" });
  err(() => run(db, { type: "update", collection: "changes", id: c.id, baseVersion: 1, patch: { status: "مصوب" } }), /تصمیم/);
});

test("7: baseline due is kept; changing it needs a reason", () => {
  const db = fresh();
  const p = mk(db, "projects", { title: "پ" });
  const t = mk(db, "tasks", { projectId: p.id, title: "ک", due: "2026-11-01" });
  assert.equal(t.dueBaseline, "2026-11-01");
  run(db, { type: "update", collection: "tasks", id: t.id, baseVersion: 1, patch: { due: "2026-11-10" } });
  assert.equal(db.data.tasks[0].dueBaseline, "2026-11-01");
  err(() => run(db, { type: "update", collection: "tasks", id: t.id, baseVersion: 2, patch: { dueBaseline: "2026-11-10" } }), /دلیل/);
});

test("8: team-done ≠ customer-accepted; acceptance needs authorised person", () => {
  const db = fresh();
  const p = mk(db, "projects", { title: "پ" });
  const d = mk(db, "deliverables", { projectId: p.id, title: "خ", teamStatus: "انجام‌شده توسط تیم" });
  assert.equal(d.acceptance, "پذیرفته‌نشده");
  err(() => run(db, { type: "update", collection: "deliverables", id: d.id, baseVersion: 1, patch: { acceptance: "پذیرفته‌شده توسط مشتری" } }), /پذیرنده/);
});

test("9–11: partial receipts, over-allocation, void and commitment conversion", () => {
  const db = fresh();
  const p = mk(db, "projects", { title: "پ" });
  const inv = mk(db, "invoices", { projectId: p.id, number: "1", amount: 1000, status: "صادرشده" });
  const r1 = mk(db, "receipts", { projectId: p.id, title: "ر۱", amount: 600 });
  const r2 = mk(db, "receipts", { projectId: p.id, title: "ر۲", amount: 600 });
  run(db, { type: "setAllocations", collection: "receipts", id: r1.id, baseVersion: 1, allocations: [{ targetId: inv.id, amount: 600 }] });
  err(() => run(db, { type: "setAllocations", collection: "receipts", id: r2.id, baseVersion: 1, allocations: [{ targetId: inv.id, amount: 500 }] }), /بیش از مانده/);
  run(db, { type: "setAllocations", collection: "receipts", id: r2.id, baseVersion: 1, allocations: [{ targetId: inv.id, amount: 400 }] });
  assert.equal(invoiceBalance(db, db.data.invoices[0]), 0);
  err(() => run(db, { type: "update", collection: "invoices", id: inv.id, baseVersion: 1, patch: { amount: 2000 } }), /ابطال/);
  err(() => run(db, { type: "void", collection: "invoices", id: inv.id, baseVersion: 1, reason: "x" }), /تخصیص/);
  run(db, { type: "void", collection: "receipts", id: r2.id, baseVersion: 2, reason: "اشتباه" });
  assert.equal(invoiceBalance(db, db.data.invoices[0]), 400);
  err(() => mk(db, "invoices", { projectId: p.id, number: "1", amount: 5 }), /قبلاً/);

  const cm = mk(db, "commitments", { projectId: p.id, title: "ت", amount: 300 });
  const py = mk(db, "payments", { projectId: p.id, title: "پ", amount: 100, evidence: "e", approvedBy: "a" });
  run(db, { type: "setAllocations", collection: "payments", id: py.id, baseVersion: 1, allocations: [{ targetId: cm.id, amount: 100 }] });
  run(db, { type: "convertCommitment", id: cm.id, baseVersion: 1, data: { approvedBy: "a" } });
  const s = financeSummary(db, () => true);
  assert.equal(s.openCommitments.IRR, undefined);
  assert.equal(s.expenses.IRR, 300);
  assert.equal(db.data.payments[0].allocations[0].targetId, db.data.expenses[0].id);
});

test("12: currencies never mix and demo/real never link", () => {
  const db = fresh();
  const p = mk(db, "projects", { title: "پ" });
  const inv = mk(db, "invoices", { projectId: p.id, number: "u1", amount: 1000, currency: "USD", status: "صادرشده" });
  const r = mk(db, "receipts", { projectId: p.id, title: "ر", amount: 1000 });
  err(() => run(db, { type: "setAllocations", collection: "receipts", id: r.id, baseVersion: 1, allocations: [{ targetId: inv.id, amount: 10 }] }), /ارز/);
  db.settings.mode = "demo";
  err(() => mk(db, "tasks", { projectId: p.id, title: "x" }), /نمایشی/);
});

test("16: stale version is rejected as a conflict", () => {
  const db = fresh();
  const p = mk(db, "projects", { title: "پ" });
  run(db, { type: "update", collection: "projects", id: p.id, baseVersion: 1, patch: { title: "ب" } });
  const e = err(() => run(db, { type: "update", collection: "projects", id: p.id, baseVersion: 1, patch: { title: "ج" } }));
  assert.equal(e.code, "conflict");
});

test("sensitive approval: requester cannot self-approve unless policy allows", () => {
  const db = fresh();
  const p = mk(db, "projects", { title: "پ" });
  const a = mk(db, "approvals", { projectId: p.id, subject: "س", type: "هزینه", requester: "علی" });
  err(() => run(db, { type: "update", collection: "approvals", id: a.id, baseVersion: 1, patch: { status: "تأیید", approver: "علی" } }), /حساس/);
  db.settings.selfApprovalPolicy = true;
  run(db, { type: "update", collection: "approvals", id: a.id, baseVersion: 1, patch: { status: "تأیید", approver: "علی" } });
});
