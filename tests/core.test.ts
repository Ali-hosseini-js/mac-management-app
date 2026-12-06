// قواعد کسب‌وکار پایه (منتقل‌شده از آزمون‌های نسخه ۱ به مدل ۲)
/* eslint-disable @typescript-eslint/no-explicit-any */
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyOp, emptyDB, OpError } from "../lib/server/ops";
import { seedDemo } from "../lib/server/seed";
import { financeSummary } from "../lib/calc";
import { commandCenter, recs } from "../lib/analytics";
import type { DB, Op } from "../lib/types";

const NOW = "2026-12-05T10:00:00.000Z";
function fresh() {
  const db = emptyDB();
  db.settings.userName = "مدیرعامل";
  return db;
}
const run = (db: DB, op: Op, now = NOW) => applyOp(db, op, now);
const mk = (db: DB, collection: any, data: any) => run(db, { type: "create", collection, data }).records!.find((r) => r.collection === collection)!.record;
const latest = (db: DB, c: keyof DB["data"], id: string) => db.data[c].find((r) => r.id === id)!;

test("C1: IDs are never reused (archive, void and demo do not free a number)", () => {
  const db = fresh();
  const a = mk(db, "actions", { title: "الف" });
  run(db, { type: "archive", collection: "actions", id: a.id, baseVersion: 1, reason: "اشتباه" });
  const b = mk(db, "actions", { title: "ب" });
  assert.equal(a.id, "AC-0001");
  assert.equal(b.id, "AC-0002");
  db.settings.mode = "demo";
  assert.equal(mk(db, "actions", { title: "ج" }).id, "AC-D001");
});

test("C2: archive needs a reason and freezes the record; unarchive restores it with history", () => {
  const db = fresh();
  const a = mk(db, "actions", { title: "الف" });
  assert.throws(() => run(db, { type: "archive", collection: "actions", id: a.id, baseVersion: 1, reason: " " }), /دلیل/);
  run(db, { type: "archive", collection: "actions", id: a.id, baseVersion: 1, reason: "تکراری" });
  assert.throws(() => run(db, { type: "update", collection: "actions", id: a.id, baseVersion: 2, patch: { title: "x" } }), /بایگانی/);
  run(db, { type: "unarchive", collection: "actions", id: a.id, baseVersion: 2 });
  assert.equal(latest(db, "actions", a.id).archived, false);
  assert.deepEqual(db.audit.filter((e) => e.recordId === a.id).map((e) => e.op), ["create", "archive", "unarchive"]);
});

test("C3: final financial records cannot be archived, only voided with a reason", () => {
  const db = fresh();
  const r = mk(db, "receipts", { title: "واریز", amount: 100 });
  assert.throws(() => run(db, { type: "archive", collection: "receipts", id: r.id, baseVersion: 1, reason: "x" }), /ابطال/);
  assert.throws(() => run(db, { type: "void", collection: "receipts", id: r.id, baseVersion: 1, reason: "" }), /دلیل/);
  run(db, { type: "void", collection: "receipts", id: r.id, baseVersion: 1, reason: "اشتباه" });
  assert.equal(latest(db, "receipts", r.id).status, "ابطال‌شده");
  assert.throws(() => run(db, { type: "update", collection: "receipts", id: r.id, baseVersion: 2, patch: { title: "y" } }), /ابطال‌شده/);
});

test("C4: every change writes history with who, when and before/after", () => {
  const db = fresh();
  const a = mk(db, "actions", { title: "الف", owner: "سارا" });
  run(db, { type: "update", collection: "actions", id: a.id, baseVersion: 1, patch: { owner: "رضا" } });
  const ev = db.audit.at(-1)!;
  assert.equal(ev.by, "مدیرعامل");
  assert.equal(ev.at, NOW);
  assert.deepEqual(ev.changes!.find((c) => c.field === "owner"), { field: "owner", before: "سارا", after: "رضا" });
});

test("C5: a stale version is rejected as a conflict", () => {
  const db = fresh();
  const a = mk(db, "actions", { title: "الف" });
  run(db, { type: "update", collection: "actions", id: a.id, baseVersion: 1, patch: { title: "ب" } });
  try {
    run(db, { type: "update", collection: "actions", id: a.id, baseVersion: 1, patch: { title: "ج" } });
    assert.fail();
  } catch (e) {
    assert.ok(e instanceof OpError && e.code === "conflict");
  }
});

test("C6: commercial stage gates block without prerequisites; exception needs reason and approver; other lifecycles move freely", () => {
  const db = fresh();
  const p = mk(db, "projects", { title: "تجاری", type: "تجاری" });
  assert.throws(() => run(db, { type: "setStage", id: p.id, baseVersion: 1, to: "discovery", checks: [] }), /مبنا/);
  run(db, { type: "setStage", id: p.id, baseVersion: 1, to: "opportunity", checks: [], exception: { reason: "شروع", approver: "" } });
  assert.throws(() => run(db, { type: "setStage", id: p.id, baseVersion: 2, to: "discovery", checks: [] }), /شرط عبور/);
  assert.throws(() => run(db, { type: "setStage", id: p.id, baseVersion: 2, to: "execution", checks: [] }), /مرحله بعدی/);
  run(db, { type: "setStage", id: p.id, baseVersion: 2, to: "discovery", checks: ["صاحب پیگیری مشخص است", "هدف گفت‌وگو مشخص است"] });
  run(db, { type: "setStage", id: p.id, baseVersion: 3, to: "execution", checks: [], exception: { reason: "فوریت", approver: "مدیرعامل" } });
  const h = latest(db, "projects", p.id).stageHistory;
  assert.equal(h.length, 3);
  assert.equal(h[2].missing.length, 5);
  // چرخه داخلی: بدون دروازه، هر مرحله
  const q = mk(db, "projects", { title: "داخلی", type: "داخلی شرکت" });
  run(db, { type: "setStage", id: q.id, baseVersion: 1, to: "running", checks: [], exception: { reason: "اکنون در اجراست", approver: "" } });
  run(db, { type: "setStage", id: q.id, baseVersion: 2, to: "idea", checks: [] });
  assert.equal(latest(db, "projects", q.id).stage, "idea");
  // بدون نوع، مرحله معنا ندارد
  const r = mk(db, "projects", { title: "بی‌نوع" });
  assert.throws(() => run(db, { type: "setStage", id: r.id, baseVersion: 1, to: "start", checks: [] }), /نوع/);
});

test("C7: changing project type clears an inapplicable stage instead of guessing", () => {
  const db = fresh();
  const p = mk(db, "projects", { title: "x", type: "تجاری" });
  run(db, { type: "setStage", id: p.id, baseVersion: 1, to: "execution", checks: [], exception: { reason: "r", approver: "" } });
  run(db, { type: "update", collection: "projects", id: p.id, baseVersion: 2, patch: { type: "پژوهشی" } });
  const q = latest(db, "projects", p.id);
  assert.equal(q.stage, undefined);
  assert.equal(q.stageHistory.at(-1).from, "execution");
});

test("C8: baseline due is kept; changing the baseline needs a reason; rescheduling keeps it", () => {
  const db = fresh();
  const a = mk(db, "actions", { title: "الف", due: "2026-12-10" });
  assert.equal(a.dueBaseline, "2026-12-10");
  run(db, { type: "rescheduleAction", id: a.id, baseVersion: 1, due: "2026-12-20" });
  assert.equal(latest(db, "actions", a.id).dueBaseline, "2026-12-10");
  assert.throws(() => run(db, { type: "update", collection: "actions", id: a.id, baseVersion: 2, patch: { dueBaseline: "2026-12-01" } }), /دلیل/);
  run(db, { type: "update", collection: "actions", id: a.id, baseVersion: 2, patch: { dueBaseline: "2026-12-01" }, reason: "توافق جدید" });
});

test("C9: blocking writes a blocker and unblocking restores the previous status", () => {
  const db = fresh();
  const a = mk(db, "actions", { title: "استقرار", status: "در حال انجام" });
  assert.throws(() => run(db, { type: "update", collection: "actions", id: a.id, baseVersion: 1, patch: { status: "مسدود" } }), /مسدود کردن/);
  run(db, { type: "blockAction", id: a.id, baseVersion: 1, data: { reason: "دسترسی نیست" } });
  const k = db.data.risks[0];
  assert.deepEqual(k.blockedActions, [a.id]);
  assert.throws(() => run(db, { type: "completeAction", id: a.id, baseVersion: 2 }), /مانع/);
  run(db, { type: "resolveBlocker", id: k.id, baseVersion: k.version, unblock: true });
  assert.equal(latest(db, "actions", a.id).status, "در حال انجام");
});

test("C10: revising an approved decision keeps the old version; superseded cannot be revived", () => {
  const db = fresh();
  const d = mk(db, "decisions", { subject: "ابزار", decision: "الف" });
  run(db, { type: "decide", id: d.id, baseVersion: 1, status: "مصوب" });
  const app = latest(db, "decisions", d.id);
  assert.equal(app.decider, "مدیرعامل");
  assert.throws(() => run(db, { type: "update", collection: "decisions", id: d.id, baseVersion: app.version, patch: { decision: "ب" } }), /اصلاح تصمیم/);
  run(db, { type: "reviseDecision", id: d.id, baseVersion: app.version, data: { decision: "ب" }, reason: "شرایط تغییر کرد" });
  const old = latest(db, "decisions", d.id);
  const nu = db.data.decisions.find((x) => x.supersedes === d.id)!;
  assert.equal(old.status, "جایگزین‌شده");
  assert.equal(nu.status, "مصوب");
  assert.throws(() => run(db, { type: "update", collection: "decisions", id: d.id, baseVersion: old.version, patch: { status: "مصوب" } }), /جایگزین/);
  assert.throws(() => run(db, { type: "archive", collection: "decisions", id: nu.id, baseVersion: nu.version, reason: "x" }), /مصوب/);
});

test("C11: in sensitive approvals the requester cannot self-approve unless the policy allows", () => {
  const db = fresh();
  const d = mk(db, "decisions", { subject: "هزینه سرور", kind: "تأیید", requester: "مدیرعامل" });
  assert.throws(() => run(db, { type: "decide", id: d.id, baseVersion: 1, status: "مصوب" }), /درخواست‌کننده/);
  run(db, { type: "settings", patch: { selfApprovalPolicy: true } });
  run(db, { type: "decide", id: d.id, baseVersion: 1, status: "مصوب" });
});

test("C12: milestone acceptance needs an accepter and only flags billing for review", () => {
  const db = fresh();
  const p = mk(db, "projects", { title: "x" });
  const m = mk(db, "milestones", { title: "تحویل", projectId: p.id });
  const b = mk(db, "billing", { milestone: "قسط", projectId: p.id, milestoneId: m.id, amount: 10 });
  assert.throws(() => run(db, { type: "update", collection: "milestones", id: m.id, baseVersion: 1, patch: { status: "پذیرفته‌شده" } }), /پذیرنده/);
  run(db, { type: "acceptMilestone", id: m.id, baseVersion: 1, acceptedBy: "مشتری" });
  assert.equal(latest(db, "billing", b.id).status, "آماده بررسی مطالبه");
  assert.equal(db.data.invoices.length, 0, "صورتحساب خودکار صادر نمی‌شود");
});

test("C13: demo and real data never link and demo never enters real totals", () => {
  const db = fresh();
  seedDemo(db, NOW);
  assert.equal(db.settings.mode, "real");
  assert.ok(Object.values(db.data).flat().every((r) => r.demo));
  assert.deepEqual(financeSummary(db, (r) => !r.demo).received, {});
  assert.equal(recs(db, "projects").length, 0);
  const real = mk(db, "projects", { title: "واقعی" });
  const demoAction = db.data.actions[0];
  assert.throws(() => run(db, { type: "update", collection: "actions", id: demoAction.id, baseVersion: demoAction.version, patch: { projectId: real.id } }), /نمایشی/);
  db.settings.mode = "demo";
  const cc = commandCenter(db, NOW.slice(0, 10));
  assert.ok(cc.priorities.length > 0);
  assert.ok(cc.blockers.length === 1);
  assert.ok(cc.decisions.length >= 2);
  assert.equal(cc.stale.length, 0, "پروژه تازه‌ساخته راکد نیست");
  const later = commandCenter(db, "2027-01-10");
  assert.ok(later.stale.some((s) => s.p.title.includes("پژوهشی")), "پروژه بدون رویداد پس از مهلت راکد است");
});

test("C14: company-level action can later be linked to a project; finance records cannot move projects", () => {
  const db = fresh();
  const a = mk(db, "actions", { title: "الف" });
  const p = mk(db, "projects", { title: "پ" });
  run(db, { type: "update", collection: "actions", id: a.id, baseVersion: 1, patch: { projectId: p.id } });
  assert.equal(latest(db, "actions", a.id).projectId, p.id);
  const e = mk(db, "expenses", { title: "هزینه", amount: 5, projectId: p.id });
  const q = mk(db, "projects", { title: "ق" });
  assert.throws(() => run(db, { type: "update", collection: "expenses", id: e.id, baseVersion: 1, patch: { projectId: q.id } }), /جابه‌جا/);
});

test("C15: org to project links open follow-ups and is not duplicated; subproject cycles are refused", () => {
  const db = fresh();
  const o = mk(db, "organizations", { name: "سازمان" });
  assert.throws(() => mk(db, "organizations", { name: " سازمان " }), /قبلاً/);
  const f = mk(db, "actions", { title: "تماس", organizationId: o.id });
  run(db, { type: "orgToProject", id: o.id, baseVersion: 1, data: {} });
  const p = db.data.projects[0];
  assert.equal(latest(db, "actions", f.id).projectId, p.id);
  assert.throws(() => run(db, { type: "orgToProject", id: o.id, baseVersion: 2, data: {} }), /قبلاً/);
  const child = mk(db, "projects", { title: "زیر", parentId: p.id });
  assert.throws(() => run(db, { type: "update", collection: "projects", id: p.id, baseVersion: p.version, patch: { parentId: child.id } }), /زیرمجموعه/);
});

test("C16: settings validate lifecycles and stale days", () => {
  const db = fresh();
  assert.throws(() => run(db, { type: "settings", patch: { staleDays: 0 } }), /۳۶۵/);
  assert.throws(() => run(db, { type: "settings", patch: { lifecycles: { x: [] } as any } }), /مرحله/);
  run(db, { type: "settings", patch: { lifecycles: { ...db.settings.lifecycles, "صلاحیت": [{ key: "a", label: "تدوین", gate: [] }, { key: "b", label: "ارسال", gate: ["مدارک کامل"] }] } } });
  const p = mk(db, "projects", { title: "صلاحیت", type: "سایر" });
  run(db, { type: "update", collection: "projects", id: p.id, baseVersion: 1, patch: { type: "صلاحیت" } }).ok;
});
