// مرحله ۴ — فیلتر فرد روی همه کارت‌های اتاق فرمان
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyOp, emptyDB } from "../lib/server/ops";
import { computeAlerts } from "../lib/alerts";
import type { DB, Op } from "../lib/types";

const TODAY = "2026-12-02";
const run = (db: DB, op: Op) => applyOp(db, op, `${TODAY}T10:00:00.000Z`);
const mk = (db: DB, collection: any, data: any) => run(db, { type: "create", collection, data }).records![0].record;
const ids = (xs: { rec: { id: string } }[]) => xs.map((x) => x.rec.id).sort();

function setup() {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ", manager: "مدیر" });
  const apAli = mk(db, "approvals", { projectId: p.id, subject: "برای علی", approver: "علی", requester: "رضا" });
  const apNone = mk(db, "approvals", { projectId: p.id, subject: "بدون تأییدکننده" });
  const decAli = mk(db, "decisions", { projectId: p.id, subject: "تصمیم علی", decider: "علی" });
  const ch = mk(db, "changes", { projectId: p.id, description: "تغییر" });
  const tAli = mk(db, "tasks", { projectId: p.id, title: "کار علی", owner: "علی", due: "2026-11-30" });
  const tRev = mk(db, "tasks", { projectId: p.id, title: "بازبینی با علی", owner: "رضا", reviewer: "علی", due: "2026-11-29" });
  const tNone = mk(db, "tasks", { projectId: p.id, title: "بی‌مسئول", due: "2026-11-28" });
  const inv = mk(db, "invoices", { projectId: p.id, number: "۱", amount: 10, status: "صادرشده", due: "2026-10-01" });
  return { db, p, apAli, apNone, decAli, ch, tAli, tRev, tNone, inv };
}

test("no person filter: every card shows everything, as before", () => {
  const { db } = setup();
  const a = computeAlerts(db, false, {}, TODAY);
  assert.equal(a.decisions.length, 4);
  assert.equal(a.overdue.length, 3);
  assert.equal(a.receivables.length, 1);
});

test("'needs my decision' shows only items where the person is the approver or decider", () => {
  const { db, apAli, decAli } = setup();
  const a = computeAlerts(db, false, { owner: "علی" }, TODAY);
  assert.deepEqual(ids(a.decisions), [apAli.id, decAli.id].sort());
  assert.equal(computeAlerts(db, false, { owner: "رضا" }, TODAY).decisions.length, 0, "the requester does not see it as theirs to decide");
});

test("items with no named person go to the project manager, on every card", () => {
  const { db, apNone, ch, tNone, inv } = setup();
  const a = computeAlerts(db, false, { owner: "مدیر" }, TODAY);
  assert.deepEqual(ids(a.decisions), [apNone.id, ch.id].sort());
  assert.deepEqual(ids(a.overdue), [tNone.id]);
  assert.deepEqual(ids(a.receivables), [inv.id], "money follows the project manager");
});

test("tasks count for their owner and their reviewer", () => {
  const { db, tAli, tRev } = setup();
  const a = computeAlerts(db, false, { owner: "علی" }, TODAY);
  assert.deepEqual(ids(a.overdue), [tAli.id, tRev.id].sort());
  assert.deepEqual(ids(computeAlerts(db, false, { owner: "رضا" }, TODAY).overdue), [tRev.id]);
  assert.equal(computeAlerts(db, false, { owner: "علی" }, TODAY).receivables.length, 0);
});
