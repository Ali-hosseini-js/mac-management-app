# SNP 2 data model

Single local JSON store (`~/Documents/VetBI-Data/db.json`, `schemaVersion: 2`), written atomically (temp file + fsync + rename) behind a single write lock. Every record has a stable `id`, `version` (optimistic concurrency), `createdAt/By`, `updatedAt/By`, `archived` + reason, and `demo` (demo and real data never link). Every change writes an audit event with before/after values, reason and, for imports, the `importId`. Source of truth: `lib/schema.ts`, rules in `lib/server/ops.ts`.

## Entities (21 collections)

| Collection | Prefix (legacy) | Purpose | Required | Key links |
|---|---|---|---|---|
| objectives | OB | Company goals, priorities, key results; outcome + evidence (no scores) | title | parentId → objectives |
| projects | PR | Initiatives, projects, subprojects, workstreams of any type | title | parentId → projects; objectiveIds → objectives; organizationId → organizations |
| organizations | OR (CL) | Clients, partners, institutions, suppliers; relationship/opportunity stage | name | — |
| contacts | CN | Team members (`isTeam`) and external people; aliases for name matching | name | organizationId |
| actions | AC (TK, ST) | Every executive action, follow-up, support item; project optional | title | projectId?, milestoneId, organizationId, dependsOn, sourceIds, eventId |
| milestones | MS (DL) | Outputs/acceptance points; basis for progress | title, project | projectId, objectiveId |
| events | EV (MT) | Meetings, reports, calls, notes; `eventDate` ≠ capture date; `material` flag | title | projectId?, organizationId, sourceIds |
| decisions | DC (AP, CR) | Decisions, approvals, scope changes; versioned (supersedes/supersededBy) | subject | projectId?, eventId |
| risks | RK | Risks and blockers; blockers stop actions and restore them on resolution | description | blockedActions → actions |
| contracts, billing, budgets, commitments, expenses, invoices, receipts, payments, renewals | CT, BS, BG, CM, EX, IN, RC, PY, RN | Finance; integer minor units; currencies never summed together; void-not-delete | per form | allocations (receipt→invoice, payment→expense/commitment), milestoneId, organizationId |
| sources | SR (DOC) | Files (versioned, sha256), pasted text, notes, Telegram/ChatGPT exports, folder files; confidentiality | title | projectId? |
| imports | IM | Import batches: every proposal, its evidence, the founder's approve/reject decision and the resulting record id | system | sourceId |
| references | RF (PB, RQ, FG, DM, TS) | Archived advanced technical records from v1 (read-only in UI) | title | milestoneId |

## States that are deliberately separate

- **reported** (from a source) vs **proposed** vs **confirmed/approved/accepted** (only by the founder):
  - action `گزارش انجام` (team says done) → `انجام‌شده` only via founder "تأیید انجام";
  - milestone `گزارش تکمیل` / `در انتظار پذیرش` → `پذیرفته‌شده` only with an accepter name;
  - decision `پیشنهاد` / `در انتظار تصمیم` → `مصوب` only via founder decision; imports can never set it.
- **promised** (signed contract, billing plan) vs **invoiced** vs **received**; commitments vs expenses vs payments.

## Lifecycles

Configurable per project type in Settings (`settings.lifecycles`). Defaults: تجاری (v1 commercial stages with gates retained), نهادی و انجمنی, پژوهشی, داخلی شرکت, سایر. Gated lifecycles move one stage at a time with all checks or a documented exception (reason + approver). A project with no type has no stage ("نامعلوم"); changing type to one where the current stage doesn't exist clears the stage (recorded in stage history) instead of guessing.

## Analytics rules (`lib/analytics.ts`)

| Measure | Rule | Unknown handling |
|---|---|---|
| Overdue | open item with a recorded due date earlier than today (actions, milestones, decisions' needed-by, invoice balances, billing, commitments, renewals) | no due date → never overdue; listed as unscheduled |
| Waiting duration | today − `waitingSince` (set when status becomes "منتظر دیگران"), or the audit time a milestone entered "در انتظار پذیرش", or blocker `startedAt` | no start date → "نامعلوم" |
| Freshness | latest material event date or audit change to status/stage/due/acceptance/decision/waiting/blocked, or record creation | none → stale + "بدون رویداد…" |
| Progress | Σ approved weights of accepted milestones ÷ Σ approved weights, only if project `weightsApproved` and every milestone weighted; else "x از y پذیرفته‌شده"; no milestones → "نامعلوم" | never a percentage without approved weights |
| Finance | `financeSummary` per currency; only signed income contracts count as promised; void records excluded; converted commitments not double-counted | per currency; no mixing |
| Changes since review | audit events after `settings.lastReviewAt`, grouped by project, merged per record | — |
| Workload | count of open actions owned by / waiting on a contact | no ratings |

## Persistence and safety

- Writes: `opId` idempotency (retries never duplicate), version conflicts, atomic draft-then-write; failed operations write nothing.
- Startup: a v1 file is migrated once (single in-flight load), after saving `pre-migration-v1-<time>.json` and `migration-report-<time>.txt`; reconciliation failure aborts without writing.
- Daily automatic backup (30 kept), full zip backup, JSON restore (v1 files are migrated on restore).
- Server listens on 127.0.0.1 only; Host/Origin checks and a custom header block cross-site and DNS-rebinding writes.
- Uploads: blocked executable types, size limits (1 GB attachments, 20 MB imports), path-safe names; folder reads confined to registered roots via realpath, symlinks skipped.
