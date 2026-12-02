# SNP daily-task measurements (task T0.1)

Yardstick for the simplification plan. Each stage is accepted against these numbers.

- **Build measured:** SNP 1.0.0, before Stage 1 (2 Dec 2026 / ۱۱ آذر ۱۴۰۵).
- **Data:** demo records in a throwaway data folder, so no real data was touched.
- **Clicks** count every mouse click a person makes, including opening a dropdown and choosing an option. Typing and pressing Enter are not counted as clicks.
- **Fields shown** is the number of inputs visible when the form opens.
- **Typed entries** counts fields filled by typing.
- **Seconds** need a person with a stopwatch. That column is left for management to fill in on the real Mac.

## Baseline, before Stage 1

| # | Daily task | Clicks | Fields shown | Typed entries | Saves | Seconds |
|---|---|---|---|---|---|---|
| 1 | Log a follow-up task (title, owner, due date) from the command room | 8 (quick add, task, project dropdown ×2, title, owner, due, save) + 1 to close the panel that opens afterwards | 17 | 3 | 1 | — |
| 2 | Record a meeting with 3 actions and 1 decision | about 22: 6 to create the meeting, then in the record panel 4 per action row, 2 for the decision row, 1 to save the rows, 1 to close | 8, then 4 per row | 9 | 2 | — |
| 3 | Approve a proposed decision from the command room | 6 (open item, edit, status dropdown ×2, save, close); an approval request also needs the approver typed | 11 | 0–1 | 1 | — |
| 4 | Mark a task blocked, with its reason | about 18 across 2 records (task status, then a separate risk/blocker record linked to the task) | 16 + 10 | 1 | 2 | — |
| 5 | Approve a scope change | about 20 across 2–3 records (approved decision, then change request status and link) | 11 + 11 | 2 | 2–3 | — |
| 6 | Weekly status update of one project | about 18 (open project, edit, next action, due, waiting-on, 4 health values, reason, save) | 21 | 4 | 1 | — |
| 7 | See my own open work | 2 for tasks (person filter); about 10 more to check approvals, tickets and risks on other pages | — | 0 | 0 | — |

How each row was measured:
- **Task 1** was walked through in the running app. The form showed 17 inputs, no project was pre-selected, and after saving, the new task opened in a side panel that had to be closed.
- **Tasks 2–7** were counted from the screens and form definitions. Stage 1 doesn't change tasks 4–7.

## After Stage 1

Measured in the running app after Stage 1 (same throwaway data folder).

| # | Daily task | Clicks before → after | Fields shown before → after | Saves before → after | Panels to close |
|---|---|---|---|---|---|
| 1 | Log a follow-up task (title, owner, due date) | 8 + 1 → **3**: quick add, task, save. Owner and due are reached with Tab. +2 the first time, to pick the project. | 17 → **4** | 1 → 1 | 1 → **0** |
| 2 | Record a meeting with 3 actions and 1 decision | about 22 → **5** without owners and dates (quick add, meeting, +action, +decision, save), **11** with an owner and date on each action | 8 then 4 per row → **3** plus the rows | 2 → **1** | 1 → **0** |
| 3 | Approve a proposed decision or approval request | 6 → **2** (approve, confirm) | 11 → **2–3** | 1 → 1 | 1 → **0** |
| 4–7 | Blocker, scope change, weekly update, my work | unchanged (Stages 2–4) | | | |

How it was checked:
- **Task 1:** the new task was stored with the same values and defaults as one made with the full form (owner, due date, baseline due date, status, side). The project is pre-filled from the last one used, the cursor starts on the title, and a confirmation with an "Open" button appears instead of a side panel.
- **Task 2:** one save created the meeting, 3 linked tasks, 1 proposed decision and 6 history entries. Opening the meeting afterwards shows the rows linked to the records they created.
- **Task 3:** approving moved the decision to "approved" with the decider and date, and it left the "needs my decision" list. "Return for changes" and "reject" can't be confirmed until a note is written.
- **Seconds** are still for a person to time on the real Mac.

## After Stage 2

Measured in the running app after Stage 2, using fresh demo data in a throwaway folder.

| # | Daily task | Clicks before → after | Records written by hand before → after | Typed entries before → after |
|---|---|---|---|---|
| 4 | Mark a task blocked, with its reason | about 18 → **3** (open task, block, confirm) | 2 → **1 action** (blocker and task status written together and linked) | 1 → 1 |
| 4b | Clear the blocker | 2 separate edits → **3 clicks** (open blocker, resolve, confirm); the task goes back to its previous status | 2 → **1 action** | 0 |
| 5 | Approve a scope change | about 20 → **2** from the command room (approve, confirm) | 2–3 → **1 action** (approved decision created and linked) | 2 → 0 (decision text pre-filled from the request) |
| 6 | Weekly status update of one project | about 18 → about 12 | — | 4 → **1–2**: next action, next output and waiting-on are no longer typed; health is still manual until Stage 3 |

What changed underneath:
- **Project edit form:** 21 → **16** fields. Next action and next output are hidden while there are open tasks or deliverables to read them from. Waiting-on is no longer typed at all.
- **One value everywhere:** the project page, the project panel, the projects list and table, reports, CSV exports and the command room all show the same next action. It is the earliest open task.
- **Old typed values are kept.** Every typed next action, next output and waiting-on value stays in the data and its history. It is still used when a project has no open tasks or deliverables.
- **No unexplained blocked tasks.** A task can only become blocked through "مسدود کردن", which needs a reason, so every blocked task has a linked blocker. The demo seed now blocks its example task the same way.

## After Stage 3

Measured in the running app after Stage 3, using fresh demo data in a throwaway folder.

| # | Daily task | Before → after |
|---|---|---|
| 6 | Weekly status update of one project | about 12 clicks and 1–2 typed entries → **3 clicks, nothing typed**: open Projects, open the project, "پذیرش همه پیشنهادها". The written reason is filled in from the data. |
| — | Read a project's status | 8 typed answers had to be kept up to date → **nothing typed**. "وضعیت امروز" is built from tasks, blockers, decisions waiting, the last approved decision, accepted deliverables and money. |
| — | See every open blocker | not shown anywhere → **1 click**: the "مانع‌های باز" card on the command room, with owner, age and stopped tasks; also in notifications |

How it was checked:
- **Health suggestions** for the demo project named their sources. Time was "critical" from 1 late deliverable and 2 late tasks. Scope needed attention from 1 pending change request. Data needed attention from 2 open blockers. Finance needed attention from 1 overdue invoice. The saved values had said "good" for scope and finance.
- **One click on "پذیرش همه پیشنهادها"** saved all four values and the reason, with a history entry: "پذیرش پیشنهاد سلامت از داده ثبت‌شده". Suggestions are never saved until someone accepts them.
- **The health rules and thresholds** live in one place (`lib/health.ts`, `HEALTH_RULES`) so management can adjust them. 8 new tests cover each dimension, including "unknown when nothing is recorded" and "currencies never mix".

## After Stage 4

Measured in the running app after Stage 4, using fresh demo data in a throwaway folder.

| # | Daily task | Before → after |
|---|---|---|
| 7 | See my own open work | 2 clicks for tasks only, plus about 10 more across other pages → **1 click** ("کارهای من" in the sidebar). Shows tasks by overdue, today, this week, later and undated; decisions waiting on me; my blockers and risks; reviews and tickets; and the projects I manage. |
| 7b | Close one of my tasks | open task, edit, status dropdown ×2, save, close = 6 → **1** ("انجام شد" on the row) |
| — | "What needs me today?" (manager) | open each project → **0 extra clicks**: the "پروژه‌های فعال" table on the command room. One row per active project with stage, saved health, the data's health when it differs, next action, open blockers, decisions waiting and overdue money, with the most urgent first. |
| — | Command-room cards | 10 → **7**: today merged into overdue, overdue money merged with upcoming, and project health moved into the overview table |

How it was checked:
- **Person filter, now on every card.** With the filter on a customer contact, all 7 cards showed only that person's items. Before, it applied only to tasks and projects.
- **Who an item belongs to:**
  - Approvals go to their approver, and decisions to their decider.
  - Tasks go to their owner and their reviewer.
  - Blockers, risks and tickets go to their owner.
  - Anything with no named person goes to the project manager. Money and pending change requests also go to the project manager.

  4 new tests cover these rules.
- **"کارهای من" for the demo project manager** showed their project row, the 2 decisions that fall to them (an approval with no approver named, and a pending change) and their own risk.
- **"انجام شد" on the page** closed the task in one click, and the counts updated straight away.

## After Stage 5

Measured in the running app after Stage 5, using fresh demo data in a throwaway folder.

| | Before → after |
|---|---|
| Sidebar | 11 items (10 + "کارهای من") → **7 main items** plus a footer with Reports and Settings |
| Project page | 13 tabs → **6**. Every one of the 25 record types is still reachable from it. |
| Fields shown when a form opens | up to 21 → **at most 8** on every form. For example: project 16 → 5, contract 20 → 4, task 16 → 5, client 18 → 7. The rest sit in collapsed groups that show how many fields they hold and how many are filled in. |

Where things moved:
- **"مجموعه‌ها و فرصت‌ها"** is now a tab of "پروژه‌ها و فرصت‌ها". The old `/clients` address redirects there.
- **Risks and blockers** moved from the meetings page to "کارها و موانع".
- **Renewals** moved into "مالی و تمدیدها".
- **Support tickets** are on the project page under "اسناد، پشتیبانی و تاریخچه", and in "کارهای من" for each ticket owner. They can still be added with quick add and found with search. The old `/support` page still opens; it just isn't in the sidebar.
- **Project tabs:**
  - خلاصه
  - کار و خروجی: deliverables, tasks, risks and blockers
  - شناخت و طراحی: discovery steps, problems, requirements, fit, demos, tests
  - جلسات و تصمیم‌ها: meetings, decisions, approvals, changes
  - قرارداد و مالی: contracts and the 8 money lists, including renewals
  - اسناد، پشتیبانی و تاریخچه
- **Saved tabs:** a project tab someone had open before is mapped to the new tab that now holds it.

How it was checked: 4 new tests confirm the following, and all 43 tests pass:
- No form opens with more than 8 fields.
- No field is lost from any form.
- No required field is ever collapsed.
- The project page reaches all record types.
- The sidebar has 7 main and 2 footer items.
