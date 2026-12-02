import { test } from "node:test";
import assert from "node:assert/strict";
import { isoToJalali, jalaliToIso, parseJalaliInput, jalaliMonthLength } from "../lib/jalali.ts";

test("matches Intl persian calendar for every day 1990–2060", () => {
  const fmt = new Intl.DateTimeFormat("en-US-u-ca-persian", { year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC" });
  for (let t = Date.UTC(1990, 0, 1); t < Date.UTC(2060, 0, 1); t += 86400000) {
    const iso = new Date(t).toISOString().slice(0, 10);
    const parts = Object.fromEntries(fmt.formatToParts(new Date(t)).map((p) => [p.type, p.value]));
    const j = isoToJalali(iso);
    assert.deepEqual([j.jy, j.jm, j.jd], [parseInt(parts.year), +parts.month, +parts.day], iso);
    assert.equal(jalaliToIso(j.jy, j.jm, j.jd), iso);
  }
});

test("known dates", () => {
  assert.deepEqual(isoToJalali("2026-10-25"), { jy: 1405, jm: 8, jd: 3 });
  assert.equal(parseJalaliInput("۱۴۰۵/۰۸/۰۳"), "2026-10-25");
  assert.equal(parseJalaliInput("1405/12/30"), jalaliMonthLength(1405, 12) === 30 ? jalaliToIso(1405, 12, 30) : null);
  assert.equal(parseJalaliInput("1405/13/01"), null);
});
