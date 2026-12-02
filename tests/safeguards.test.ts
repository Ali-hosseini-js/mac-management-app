// T0.2 — تثبیت حفاظت‌های داده پیش از ساده‌سازی: شناسه، بایگانی، تاریخچه، پشتیبان و بازیابی.
// این آزمون‌ها پس از هر مرحله دوباره اجرا می‌شوند.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { applyOp, emptyDB, OpError } from "../lib/server/ops";
import type { DB, Op } from "../lib/types";

const NOW = "2026-12-02T10:00:00.000Z";
const run = (db: DB, op: Op) => applyOp(db, op, NOW);
const mk = (db: DB, collection: any, data: any) => run(db, { type: "create", collection, data }).records![0].record;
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

test("IDs are never reused: archive, void and demo records do not free a number", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ" });
  const t1 = mk(db, "tasks", { projectId: p.id, title: "۱" });
  run(db, { type: "archive", collection: "tasks", id: t1.id, baseVersion: 1, reason: "تکراری" });
  const t2 = mk(db, "tasks", { projectId: p.id, title: "۲" });
  assert.notEqual(t2.id, t1.id);
  assert.equal(t1.id, "TK-0001");
  assert.equal(t2.id, "TK-0002");

  const e1 = mk(db, "expenses", { projectId: p.id, title: "ه", amount: 10 });
  run(db, { type: "void", collection: "expenses", id: e1.id, baseVersion: 1, reason: "اشتباه" });
  const e2 = mk(db, "expenses", { projectId: p.id, title: "ه۲", amount: 10 });
  assert.notEqual(e2.id, e1.id);

  // شمارنده نمایشی جداست و شناسه واقعی را مصرف نمی‌کند
  db.settings.mode = "demo";
  const dp = mk(db, "projects", { title: "نمایشی" });
  assert.match(dp.id, /^PR-D/);
  db.settings.mode = "real";
  const p2 = mk(db, "projects", { title: "پ۲" });
  assert.equal(p2.id, "PR-0002");

  const all = Object.values(db.data).flat().map((r) => r.id);
  assert.equal(new Set(all).size, all.length, "every ID is unique");
});

test("archive needs a reason, freezes the record, and unarchive restores it with history", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ" });
  const t = mk(db, "tasks", { projectId: p.id, title: "ک" });
  err(() => run(db, { type: "archive", collection: "tasks", id: t.id, baseVersion: 1, reason: " " }), /دلیل/);
  run(db, { type: "archive", collection: "tasks", id: t.id, baseVersion: 1, reason: "خارج از دامنه" });
  const archived = db.data.tasks[0];
  assert.equal(archived.archived, true);
  assert.equal(archived.archivedReason, "خارج از دامنه");
  err(() => run(db, { type: "update", collection: "tasks", id: t.id, baseVersion: 2, patch: { title: "x" } }), /بایگانی/);
  run(db, { type: "unarchive", collection: "tasks", id: t.id, baseVersion: 2 });
  assert.equal(db.data.tasks[0].archived, false);
  assert.equal(db.data.tasks[0].title, "ک", "content survives archive and unarchive");
  assert.equal(db.data.tasks.length, 1, "nothing was deleted");
  const ops = db.audit.filter((e) => e.recordId === t.id).map((e) => e.op);
  assert.deepEqual(ops, ["create", "archive", "unarchive"]);
});

test("financial records that are final cannot be archived, only voided with a reason", () => {
  const db = emptyDB();
  const p = mk(db, "projects", { title: "پ" });
  const r = mk(db, "receipts", { projectId: p.id, title: "دریافت", amount: 100 });
  err(() => run(db, { type: "archive", collection: "receipts", id: r.id, baseVersion: 1, reason: "x" }), /ابطال/);
  err(() => run(db, { type: "void", collection: "receipts", id: r.id, baseVersion: 1, reason: "" }), /دلیل/);
  run(db, { type: "void", collection: "receipts", id: r.id, baseVersion: 1, reason: "ثبت اشتباه" });
  assert.equal(db.data.receipts[0].status, "ابطال‌شده");
  assert.equal(db.data.receipts[0].amount, 100, "the voided amount stays on record");
  err(() => run(db, { type: "update", collection: "receipts", id: r.id, baseVersion: 2, patch: { title: "y" } }), /ابطال/);
});

test("every kind of change writes a history entry with who, when and before/after", () => {
  const db = emptyDB();
  db.settings.userName = "مدیر";
  const before = () => db.audit.length;
  const check = (n: number, op: string, field?: string) => {
    const added = db.audit.slice(n);
    assert.ok(added.length >= 1, `${op} wrote no history`);
    for (const e of added) {
      assert.equal(e.by, "مدیر");
      assert.equal(e.at, NOW);
      assert.ok(e.summary);
    }
    const ev = added.find((e) => e.op === op);
    assert.ok(ev, `no ${op} event`);
    if (field) assert.ok(ev!.changes?.some((c) => c.field === field), `${op} lost the before/after of ${field}`);
  };

  let n = before();
  const c = mk(db, "clients", { name: "مجموعه", goal: "هدف" });
  check(n, "create", "name");

  n = before();
  run(db, { type: "update", collection: "clients", id: c.id, baseVersion: 1, patch: { owner: "علی" } });
  check(n, "update", "owner");
  const upd = db.audit.at(-1)!.changes!.find((x) => x.field === "owner")!;
  assert.equal(upd.before, null);
  assert.equal(upd.after, "علی");

  n = before();
  run(db, { type: "clientToProject", id: c.id, baseVersion: 2, data: {} });
  check(n, "create", "clientId");
  const p = db.data.projects[0];

  n = before();
  run(db, { type: "advanceStage", id: p.id, baseVersion: p.version, to: "discovery", checks: [], exception: { reason: "دستور", approver: "مدیر" } });
  check(n, "stage", "stage");

  const t = mk(db, "tasks", { projectId: p.id, title: "ک", due: "2026-12-10" });
  n = before();
  run(db, { type: "update", collection: "tasks", id: t.id, baseVersion: 1, patch: { dueBaseline: "2026-12-20" }, reason: "تغییر دامنه" });
  check(n, "update", "dueBaseline");
  assert.equal(db.audit.at(-1)!.reason, "تغییر دامنه");

  const m = mk(db, "meetings", { projectId: p.id, subject: "جلسه" });
  n = before();
  run(db, { type: "meetingItems", id: m.id, baseVersion: 1, items: [{ key: "a", kind: "decision", text: "تصمیم" }] });
  check(n, "update", "items");

  const d = db.data.decisions[0];
  n = before();
  run(db, { type: "update", collection: "decisions", id: d.id, baseVersion: 1, patch: { status: "مصوب" } });
  check(n, "update", "status");
  n = before();
  run(db, { type: "reviseDecision", id: d.id, baseVersion: 2, data: { decision: "نسخه ۲" }, reason: "اصلاح" });
  check(n, "update", "status");

  const cm = mk(db, "commitments", { projectId: p.id, title: "تعهد", amount: 50 });
  n = before();
  run(db, { type: "convertCommitment", id: cm.id, baseVersion: 1, data: { approvedBy: "مدیر" } });
  check(n, "update", "status");

  const inv = mk(db, "invoices", { projectId: p.id, number: "۱", amount: 100, status: "صادرشده" });
  const rc = mk(db, "receipts", { projectId: p.id, title: "دریافت", amount: 100 });
  n = before();
  run(db, { type: "setAllocations", collection: "receipts", id: rc.id, baseVersion: 1, allocations: [{ targetId: inv.id, amount: 60 }] });
  check(n, "update", "allocations");

  n = before();
  run(db, { type: "void", collection: "receipts", id: rc.id, baseVersion: 2, reason: "اشتباه" });
  check(n, "void", "status");

  n = before();
  run(db, { type: "settings", patch: { people: ["علی"] } });
  check(n, "settings", "people");
});

test("backup and restore round trip keeps every record, ID and history entry", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "snp-test-"));
  process.env.VETBI_DATA_DIR = dir;
  const store = await import("../lib/server/store");
  try {
    const ok = (r: { ok: boolean; error?: string }) => assert.ok(r.ok, r.error || "operation failed");
    ok(await store.execute("op-1", { type: "create", collection: "projects", data: { title: "پروژه" } }));
    const db0 = await store.loadDB();
    const pid = db0.data.projects.find((p) => !p.demo)!.id;
    ok(await store.execute("op-2", { type: "create", collection: "tasks", data: { projectId: pid, title: "کار ۱" } }));

    // تلاش مجدد با همان شناسه عملیات، رکورد تکراری نمی‌سازد
    const again = await store.execute("op-2", { type: "create", collection: "tasks", data: { projectId: pid, title: "کار ۱" } });
    assert.equal(again.replayed, true);
    assert.equal((await store.loadDB()).data.tasks.filter((t) => !t.demo).length, 1);

    // همان چیزی که دکمه «خروجی JSON» می‌دهد
    const snap = JSON.parse(JSON.stringify({ ...store.publicDB(await store.loadDB()), audit: (await store.loadDB()).audit }));

    ok(await store.execute("op-3", { type: "create", collection: "tasks", data: { projectId: pid, title: "کار ۲" } }));
    assert.equal((await store.loadDB()).data.tasks.filter((t) => !t.demo).length, 2);

    const res = await store.restoreDB(snap);
    ok(res);
    const after = await store.loadDB();
    assert.deepEqual(after.data, snap.data, "every record and ID is back exactly");
    assert.deepEqual(after.counters, snap.counters, "ID counters are restored, so numbers are not reused");
    assert.deepEqual(after.audit.slice(0, snap.audit.length), snap.audit, "history is kept in full");
    assert.equal(after.audit.at(-1)!.op, "restore", "the restore itself is recorded");
    assert.ok(fs.existsSync(path.join(dir, "backups", res.backup!)), "the state before restore was saved");

    // روی دیسک هم همان است
    const disk = JSON.parse(fs.readFileSync(path.join(dir, "db.json"), "utf8"));
    assert.deepEqual(disk.data, snap.data);

    const bad = await store.restoreDB({ schemaVersion: 2, data: {} });
    assert.equal(bad.ok, false);
    assert.deepEqual((await store.loadDB()).data, snap.data, "a bad file changes nothing");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
