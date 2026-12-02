// مرحله ۵ — منو، صفحه پروژه و فرم‌ها
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { COLLECTIONS, ENTITIES } from "../lib/schema";
import { formLayout, MAX_OPEN_FIELDS } from "../lib/formLayout";

test("T5.3: no form opens with more than 8 fields, and no field is lost", () => {
  for (const ent of Object.values(ENTITIES)) {
    const fields = ent.fields.filter((f) => !f.hideInForm);
    const { main, groups } = formLayout(fields);
    assert.ok(main.length <= MAX_OPEN_FIELDS, `${ent.key}: ${main.length} fields open`);
    assert.ok(main.length > 0, `${ent.key}: nothing open`);
    const all = [...main, ...groups.flatMap((g) => g.fields)].map((f) => f.key).sort();
    assert.deepEqual(all, fields.map((f) => f.key).sort(), `${ent.key}: every field is still in the form exactly once`);
    for (const g of groups) for (const f of g.fields) assert.ok(!f.required, `${ent.key}.${f.key} is required but collapsed`);
  }
});

test("T5.3: the task form opens with its key fields", () => {
  const { main } = formLayout(ENTITIES.tasks.fields.filter((f) => !f.hideInForm));
  assert.deepEqual(
    main.map((f) => f.key),
    ["title", "status", "owner", "side", "due"],
  );
});

test("T5.2: every record type is reachable from the project page", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "app", "projects", "[id]", "page.tsx"), "utf8");
  // پروژه خود صفحه است و مجموعه از سربرگ پروژه پیوند دارد
  // کارها از طریق نمای کار (TaskViews) نمایش داده می‌شوند
  const reachable = (c: string) => new RegExp(`["']${c}["']`).test(src) || (c === "tasks" && /<TaskViews projectId=/.test(src));
  const missing = COLLECTIONS.filter((c) => c !== "projects" && !reachable(c));
  assert.deepEqual(missing, []);
  const tabs = src.match(/const TABS[\s\S]*?\];/)![0].match(/key: "/g)!.length;
  assert.equal(tabs, 6);
});

test("T5.1: the sidebar has 7 main items and 2 in the footer", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "components", "AppShell.tsx"), "utf8");
  const main = src.match(/export const NAV = \[[\s\S]*?\];/)![0].match(/href: "/g)!.length;
  const foot = src.match(/export const NAV_FOOT = \[[\s\S]*?\];/)![0].match(/href: "/g)!.length;
  assert.equal(main, 7);
  assert.equal(foot, 2);
});
