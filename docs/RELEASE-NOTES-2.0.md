# SNP 2.0 — Release notes

SNP (Sananik Pendar) 2.0 turns the VetBI/SNP 1.x project-delivery tracker into a company-wide CEO operating system: enter information once, review proposed changes, see trustworthy company-wide status, run the day, and produce reports — all from persistent local records.

Build: `dist/SNP-2.0.0.dmg` (universal, Apple Silicon + Intel, ad-hoc signed). Branch: `snp-2.0`.

## Implemented and tested

- **8 primary views** + separate Settings, Persian RTL, Jalali dates, global search with Arabic/Persian letter normalisation, empty and error states, responsive down to phone width.
- **Command Center**: today's priorities, changes since last review (grouped by project), overdue, next 7 days, waiting on whom (with duration and its rule), decisions required (one-click approve), blockers, stale projects, financial deadlines, meetings, team-reported completions awaiting confirmation, actions without owner. All derived; no dashboard form.
- **Strategy**: objectives with linked projects, accepted milestones, open actions, outcome and evidence, gaps (no project, no active project, no open action, past target date, achieved without evidence), unaligned active projects. No scores.
- **Portfolio**: arbitrary types (commercial, institutional, research, internal, other) with configurable lifecycles; subprojects/workstreams; list with stage, status, latest material event, next action, owner, deadline, waiting party, attention items, supported progress; project page with overview/timeline, actions & milestones, decisions & risks, finance (only when applicable), sources & history.
- **My Day**: founder vs delegated vs unknown-owner; overdue, today, reported-done, upcoming, waiting, blocked, unscheduled; month calendar; one-click completion and rescheduling; title-only add.
- **People & Relationships**: contacts and team, organisations/opportunities, meetings and events; workload and overdue commitments derived from records only.
- **Finance**: per-currency overview (promised, billing plan, invoiced, received, receivable, overdue, advances, budget, commitments, expenses, paid, net cash) with rules; deadlines; open invoices; all registers with void/correction history and allocations.
- **Inbox**: one-line notes, pasted text, MD/TXT/DOCX/Telegram JSON-HTML, batch drag-drop, read-only linked folders with incremental hashing and last-sync status, ChatGPT handoff prompt, import history.
- **Single-entry workflow**: local structured extraction (project incl. new ones, action, owner, due date, waiting party, decision, reported approval, milestone, risk, blocker, event, financial reference) with evidence quote, ambiguities, duplicate detection, conflict detection; review screen with edit, select, approve selected/all, reject; atomic commit; all views refresh.
- **Trust rules**: reported ≠ proposed ≠ confirmed/approved/accepted; imports never approve, accept, complete, block or create finance; capture date is never used as event date; missing source values never blank existing ones; conflicts keep existing state by default; full audit trail of each proposal and the founder's decision.
- **Intelligence**: daily, weekly, monthly, project status, strategic alignment, decisions, risks, commitments, finance, external report; date/project/audience filters; confidentiality redaction with a visible list; Markdown, CSV and PDF export; never sent automatically.
- **Migration**: all 25 legacy forms + settings mapped field by field; IDs preserved; unmapped fields retained per record; derived contacts and follow-ups only from recorded values; 9 reconciliation checks; automatic on first start with backup and report; CLI dry-run/apply/rollback.
- **Reliability & security**: atomic writes, idempotent operations, optimistic concurrency, single migration under concurrent load, daily/zip backups, restore of v1 or v2 files, localhost-only server with Host/Origin/header checks, file type/size validation, folder path-traversal and symlink protection.

## Partially implemented

- **PDF import**: simple text PDFs only; scanned or Persian-font-encoded PDFs produce a clear warning (paste a summary instead). No OCR.
- **Telegram / ChatGPT**: export/import and handoff only; no live connection (none is authorised and tested).
- **Folder sync**: manual «همگام‌سازی» button; no background watcher.
- **Extraction coverage**: rule-based; explicit labels («اقدام:», «انجام شد:», «تصمیم پیشنهادی:», «مسئول:», «موعد:») and common phrasings are recognised; unusual phrasing falls back to the per-project timeline report event so nothing is lost, but may need manual follow-up.
- **External AI extraction**: setting and privacy rules exist (off by default, confidential never sent); no provider is connected.

## Deferred

- Multi-user access/roles (out of scope: founder is the only user).
- Email/calendar/accounting/banking connectors; automatic messaging or report sending (intentionally not built).
- Notarised build (needs an Apple Developer ID).

## Discrepancies found during the audit

1. **Reference documents**: only the VetBI Manager Guide (`MANAGER-GUIDE.md`, now `docs/legacy/MANAGER-GUIDE-v1.md`) exists in the repository. The "Persian Master Blank Template" was not supplied and was not found; the mapping is based on the code's 25-form schema, which matches the guide's 25 forms.
2. **Live data**: `~/Documents/VetBI-Data/db.json` contained 48 records, **all flagged demo**, 0 real records, 62 audit events, no stored files. Migration was dry-run on a baseline copy and verified; the live file itself has **not** been migrated yet (it migrates automatically the first time SNP 2 starts, after taking its own backup).
3. The guide states "Project is required for almost everything" and documents 13 project tabs; v2 makes projects optional for most records and uses 5 tabs.
4. The v1 Settings "capabilities" page listed "extraction assistant" as not active; v2 implements local extraction (no external AI).
5. The data folder is still named `VetBI-Data` and the bundle id `ir.sananik.vetbi`, to keep upgrades in place; the visible product name is SNP.
6. The v1 demo seed used client names that could be read as real organisations; the v2 seed uses clearly fictional names marked «(فرضی)».

## Upgrade and rollback

- Upgrade: install `SNP-2.0.0.dmg` over SNP 1.x. On first start the app saves `backups/pre-migration-v1-<time>.json`, migrates, verifies, and writes `backups/migration-report-<time>.txt`. If any check fails, nothing is changed and the app reports the error.
- Rollback: quit SNP 2, run `npm run migrate:rollback -- <pre-migration-v1-file>` (keeps the v2 file as `before-rollback-v2-<time>.json`), then reinstall SNP 1.1.1. A manual copy of the pre-migration file over `db.json` is equivalent. Data entered after migration remains in the kept v2 file.
- A baseline backup taken before any development work: `backups/pre-snp2-baseline-20261206-221808.json` (sha256 `e8575471…1dac`).

## Test results

49/49 automated tests pass; typecheck and production build clean; DMG built and its production server smoke-tested; browser end-to-end walkthrough of every acceptance test against a copy of the live data. Details, measurements and the defects fixed during testing: [TEST-RESULTS.md](TEST-RESULTS.md).
