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
