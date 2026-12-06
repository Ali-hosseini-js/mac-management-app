# Test results — SNP 2.0 (2026-12-06)

## Automated (`npm test`) — 49 / 49 passed, 0 failed

Run: `npm test` (Node 22.18, `tsx --test tests/*.test.ts`, ≈0.25 s). Also clean: `npm run typecheck`, `npm run build` (Next.js 16.4.6 production build), `npm run package:mac` (universal DMG incl. its built-in production smoke test).

| Suite | Tests | Covers |
|---|---|---|
| `tests/acceptance.test.ts` | 15 | Spec §12 acceptance tests at engine level (A1–A15) |
| `tests/core.test.ts` | 16 | Business rules ported from the v1 suites to the v2 model (C1–C16) |
| `tests/migration.test.ts` | 8 | v1→v2 migration, field mapping, reconciliation, failure handling (M1–M8) |
| `tests/store.test.ts` | 8 | On-disk persistence, atomicity, backup/restore, auto-migration, folder safety, file readers, concurrent first load (S1–S8) |
| `tests/jalali.test.ts` | 2 | Jalali conversion against `Intl` for every day 1990–2060 |

Full list with names: see the output in the release notes appendix or re-run `npm test`.

## Spec §12 acceptance tests — mapping and evidence

| # | Acceptance test | Automated | Browser / HTTP E2E (copy of live data + fictional records) | Result |
|---|---|---|---|---|
| 1 | Project without client/contract; company-level action | A1, C14 | Quick capture created a company/project action; portfolio shows projects with no client | Pass |
| 2 | Mixed report: two projects, deadline, team-reported completion, proposed decision; preview, confirm, correct links, no false approvals | A2, A12, A14 | Inbox paste → review (screenshot 03) → commit; data check: completion = «گزارش انجام», all imported decisions «پیشنهاد», per-project timeline events dated with the document date | Pass (found and fixed 2 defects, see release notes) |
| 3 | Re-import same file → no duplicate events/actions | A3 | Re-pasted the same report: banner «همین محتوا قبلاً وارد شده», all prior items «تکراری» and unchecked (screenshot 04) | Pass |
| 4 | Conflicting information preserved until founder resolves | A4, A4b, A14 | Conflicting milestone date shown old→new, unchecked by default, existing date unchanged after commit | Pass |
| 5 | Return after two days: changes since review, waiting, next actions, overdue | A5 | Command Center «تغییرات از آخرین بازبینی» grouped by project, «منتظر چه کسی» with days, priorities, overdue (screenshot 01) | Pass |
| 6 | One action in project, My Day, Command Center without re-entry | A6 | Same AC record visible in project facts, My Day «امروز», Command Center priorities | Pass |
| 7 | Unknown dates/owners stay unknown; no unsupported progress | A7, C7 | Portfolio shows «نامعلوم»; progress «۰ از ۲ پذیرفته‌شده» without approved weights | Pass |
| 8 | Invoice/receipt, commitment/payment, currency separation, correction history | A8, M5, C3 | Finance view: toman and dollar columns separate; invoiced ≠ received ≠ receivable (screenshot 08) | Pass |
| 9 | Private source isolation, redacted external report, backup/restore, migration reconciliation | A9, S3, S4, M1–M8 | External report excluded the confidential project and internal names, listed redactions (screenshot 11); migration report «موفق» on the real file | Pass |
| 10 | Persian RTL, Jalali dates, search, empty/error states, persistence after restart | A10, S1, jalali | RTL/Jalali throughout; empty-state onboarding; server stopped → «آخرین تغییر ذخیره نشد» (screenshot 12); restart → identical counts/rev/audit | Pass |
| 11 | Note capture < 30 s; executive review < 5 min — measured | — | See measurements below | Pass (see caveats) |

## Measurements (measured, not estimated, unless stated)

Environment: MacBook running `next dev` (development build, slower than the packaged app), built-in browser pane at 1400×900.

| Measure | Result | Method |
|---|---|---|
| Quick capture: open → review screen shown | ≤ 113 ms | In-page `performance.now()` marks; includes automated typing of a 66-character sentence and local extraction |
| Commit round trip (click «تأیید و ثبت» → saved toast) | 33 ms | Same instrumentation |
| End-to-end capture of one routine note | 11.1 s measured including the automation's pauses for screenshots/inspection; interaction count: open (1 key or click) + type sentence + Enter + 1 click | Human typing time for a 66-character Persian sentence is not measured by automation; at ~3 characters/s it is ≈22 s, so ≈25 s total is an **estimate** |
| Command Center ready with data (executive review screen) | 112 ms after navigation; `/api/db` 12 ms; 12 sections rendered | Navigation/Resource Timing API |
| Executive review content | One screen (+ optional project drill-down); every metric links to its section and shows its rule | Manual walkthrough of the seeded dataset; reading time is human-dependent and **not measured** |
| Re-scan of linked folder with no changes | 0 files re-hashed (2 scanned) | `/api/folders` scan result |

## Defects found by these tests and fixed in this release

1. Concurrent first requests both ran the migration (duplicate backups) and collided on the temp file name (HTTP 500). Fixed: single in-flight load + unique temp names; regression test S8.
2. A proposed decision that matched an existing pending decision was silently dropped. Fixed: it becomes a reviewable update (or a conflict); test A14.
3. The import sanitiser forced `status` onto decision updates that didn't touch status (downgrading «در انتظار تصمیم»). Fixed; test A14.
4. Re-importing a line that had created a decision proposed a spurious «reported approval» event. Fixed; test A3.
5. Folder file status did not update in the UI after import (server was correct). Fixed: import returns settings.
6. Proposal summaries showed Gregorian dates; titles kept date phrases and inline «پروژه X:» prefixes. Fixed; tests A14, A15.
7. Two-column layouts collapsed to one column; rows overlapped at phone width. Fixed (CSS); verified at 375 px with no horizontal scroll.

## Not covered by automated tests

- macOS app window behaviour (Electron IPC: folder picker, direct PDF save) — built and packaged, not driven by automation.
- PDF text extraction on real-world PDFs (only the fallback path is tested).
- Very large datasets (tested with tens of records, not thousands).
