// مرحله ۲ — یک مرجع برای هر واقعیت
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyOp, emptyDB, OpError } from "../lib/server/ops";
import { nextAction, nextOutput, waitingOn } from "../lib/calc";
import type { DB, Op } from "../lib/types";

const NOW = "2026-12-02T10:00:00.000Z";
const run = (db: DB, op: Op) => applyOp(db, op, NOW);
const mk = (db: DB, collection: any, data: any) => run(db, { type: "create", collection, data }).records![0].record;
const get = (db: DB, c: keyof DB["data"], id: string) => db.data[c].find((r) => r.id === id)!;
function err(fn: () => unknown, re?: RegExp) {
  try {
    fn();
  } catch (e) {
    assert.ok(e instanceof OpError, String(e));
    if (re) assert.match((e as Error).message, re);
    return;
  }
  assert.fail("expected error");
}

test("T2.1: next action is the earliest open task; typed text only when there is none", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ", nextAction: "متن دستی", nextActionDue: "2026-12-05" });
  assert.deepEqual(nextAction(db, p), { text: "متن دستی", due: "2026-12-05", source: "manual" });
  mk(db, "tasks", { projectId: p.id, title: "بدون موعد" });
  const late = mk(db, "tasks", { projectId: p.id, title: "دیرتر", due: "2026-12-20" });
  const soon = mk(db, "tasks", { projectId: p.id, title: "زودتر", due: "2026-12-10" });
  assert.equal(nextAction(db, p).taskId, soon.id, "dated tasks come before undated ones, earliest first");
  run(db, { type: "update", collection: "tasks", id: soon.id, baseVersion: 1, patch: { status: "انجام‌شده" } });
  assert.equal(nextAction(db, p).taskId, late.id, "closed tasks are skipped");
  assert.equal(get(db, "projects", p.id).nextAction, "متن دستی", "the typed value stays in the data");
});

test("T2.1: next output is the nearest deliverable not yet accepted", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ", nextOutput: "دستی" });
  assert.equal(nextOutput(db, p).source, "manual");
  const a = mk(db, "deliverables", { projectId: p.id, title: "الف", due: "2026-12-30" });
  const b = mk(db, "deliverables", { projectId: p.id, title: "ب", due: "2026-12-15" });
  assert.equal(nextOutput(db, p).deliverableId, b.id);
  run(db, { type: "update", collection: "deliverables", id: b.id, baseVersion: 1, patch: { acceptance: "پذیرفته‌شده توسط مشتری", acceptedBy: "رابط" } });
  assert.equal(nextOutput(db, p).deliverableId, a.id);
});

test("T2.2: waiting on is read from client-side tasks, deliverables awaiting acceptance and blockers", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ", waitingOn: "طرف سوم" });
  assert.equal(waitingOn(db, p).who, "هیچ‌کس", "the old typed value is not used");
  mk(db, "tasks", { projectId: p.id, title: "کار تیم" });
  assert.equal(waitingOn(db, p).who, "تیم");
  const d = mk(db, "deliverables", { projectId: p.id, title: "خروجی", acceptance: "در انتظار پذیرش" });
  const w = waitingOn(db, p);
  assert.equal(w.who, "مشتری");
  assert.equal(w.customer[0].rec.id, d.id);
  mk(db, "tasks", { projectId: p.id, title: "ارسال داده", side: "مشتری" });
  assert.equal(waitingOn(db, p).customer.length, 2);
});

test("T2.3: blocking writes the blocker, links it, and unblocking restores the previous status", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ" });
  const t = mk(db, "tasks", { projectId: p.id, title: "ک", status: "در حال انجام", owner: "علی" });
  err(() => run(db, { type: "update", collection: "tasks", id: t.id, baseVersion: 1, patch: { status: "مسدود" } }), /مسدود کردن/);
  err(() => run(db, { type: "blockTask", id: t.id, baseVersion: 1, data: { reason: " " } }), /دلیل/);
  run(db, { type: "blockTask", id: t.id, baseVersion: 1, data: { reason: "منتظر مجوز داده", due: "2026-12-09" } });
  const k = db.data.risks[0];
  assert.equal(get(db, "tasks", t.id).status, "مسدود");
  assert.equal(k.kind, "مانع");
  assert.equal(k.owner, "علی", "blocker owner defaults to the task owner");
  assert.deepEqual(k.blockedTasks, [t.id]);
  assert.equal(k.due, "2026-12-09");
  assert.equal(db.audit.at(-1)!.reason, "منتظر مجوز داده");

  // مانع دوم: با رفع اولی، کار هنوز مسدود می‌ماند
  const k2 = mk(db, "risks", { projectId: p.id, kind: "مانع", description: "منتظر سرور", blockedTasks: [t.id] });
  run(db, { type: "resolveBlocker", id: k.id, baseVersion: k.version, unblock: true, note: "مجوز رسید" });
  assert.equal(get(db, "risks", k.id).status, "بسته");
  assert.equal(get(db, "tasks", t.id).status, "مسدود", "still blocked by the second blocker");
  run(db, { type: "resolveBlocker", id: k2.id, baseVersion: k2.version, unblock: true });
  assert.equal(get(db, "tasks", t.id).status, "آماده اجرا", "no recorded previous status → ready to run");

  const t2 = mk(db, "tasks", { projectId: p.id, title: "ک۲", status: "در بررسی" });
  run(db, { type: "blockTask", id: t2.id, baseVersion: 1, data: { reason: "x" } });
  const k3 = db.data.risks.at(-1)!;
  run(db, { type: "resolveBlocker", id: k3.id, baseVersion: k3.version, unblock: true });
  assert.equal(get(db, "tasks", t2.id).status, "در بررسی", "returns to the status before blocking");
  err(() => run(db, { type: "resolveBlocker", id: k3.id, baseVersion: get(db, "risks", k3.id).version, unblock: true }), /قبلاً/);
});

test("T2.4: approving a change writes the approved decision and links it, with the self-approval rule", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ" });
  const c = mk(db, "changes", { projectId: p.id, description: "افزودن گزارش", requester: "علی" });
  err(() => run(db, { type: "approveChange", id: c.id, baseVersion: 1, data: { decider: "علی" } }), /درخواست‌کننده/);
  run(db, { type: "approveChange", id: c.id, baseVersion: 1, data: { decider: "مدیر", date: "2026-12-02", newBaseline: "v2" } });
  const ch = get(db, "changes", c.id);
  const d = get(db, "decisions", ch.decisionId);
  assert.equal(ch.status, "مصوب");
  assert.equal(ch.newBaseline, "v2");
  assert.equal(d.status, "مصوب");
  assert.equal(d.decider, "مدیر");
  assert.equal(d.decision, "افزودن گزارش", "decision text defaults to the change description");
  assert.equal(d.projectId, p.id);
  err(() => run(db, { type: "approveChange", id: c.id, baseVersion: ch.version, data: { decider: "مدیر" } }), /پیشنهادی/);
  db.settings.selfApprovalPolicy = true;
  const c2 = mk(db, "changes", { projectId: p.id, description: "ب", requester: "علی" });
  run(db, { type: "approveChange", id: c2.id, baseVersion: 1, data: { decider: "علی" } });
  assert.equal(get(db, "changes", c2.id).status, "مصوب");
});

test("T2.5: new tasks and deliverables take the project's current stage", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ" });
  assert.equal(mk(db, "tasks", { projectId: p.id, title: "ک" }).stage, "فرصت و معرفی");
  run(db, { type: "advanceStage", id: p.id, baseVersion: 1, to: "discovery", checks: [], exception: { reason: "دستور", approver: "مدیر" } });
  assert.equal(mk(db, "deliverables", { projectId: p.id, title: "خ" }).stage, "شناخت و طراحی");
  assert.equal(mk(db, "tasks", { projectId: p.id, title: "ک", stage: "اجرا" }).stage, "اجرا", "an explicit stage is kept");
});
