# SNP 2 Management App — Features & Fields Guide

This guide lists every record type (form) in SNP 2 and the fields in each one, so you know **what you must fill in**, **what is required only in some cases**, and **what is optional but useful**.

Field names are shown exactly as they appear in the app (in Persian), with an English explanation next to them. For the daily routine (Command Center, quick capture, review screen) see the [CEO guide](CEO-GUIDE-FA.md). The SNP 1.x version of this guide is archived in [legacy/MANAGER-GUIDE-v1.md](legacy/MANAGER-GUIDE-v1.md).

---

## What changed from SNP 1

- **Enter once, then review.** Most records no longer need a form at all. Type one sentence (or drop a file) into **ثبت سریع** (quick capture: button, `N` or `⌘K`); SNP proposes the records and you confirm them on the review screen.
- **Project is no longer required.** In SNP 1 almost every form needed a project. In SNP 2 only a **milestone** must belong to a project; everything else can be company-level and linked later.
- **25 forms → 12 everyday record types.** Problems, requirements, fit-with-core, demos and tests are no longer forms; existing ones were kept as read-only "technical records". Tasks and support tickets are now **Actions**; meetings are **Events**; approvals and change requests are **Decisions**; documents are **Sources**; the team list is **People**.
- **Health and next action are calculated**, not typed. Project health, progress, "waiting on", stale projects and the next action come from the records themselves.

---

## How to read this guide

| Mark | Meaning |
|---|---|
| ✅ **Required** | The app will not save the record without it. |
| ⚠️ **Conditional** | Required only in a specific situation (explained in the row). |
| ⭐ **Recommended** | Not required, but the Command Center, My Day, alerts or reports depend on it. |
| — | Optional. Fill it if you have the information. |

General rules:

- **Empty is fine.** If you don't know a value, leave it empty. The app shows it as «تعیین‌نشده» / «نامعلوم». It never guesses dates, owners, amounts or statuses.
- **Nothing is deleted.** Records are **archived** (بایگانی) with a reason, and final finance records are **voided** (ابطال) with a reason. Every change is kept in the history with before/after values.
- **Archived records can't be edited.** Use «خروج از بایگانی» first.
- **Dates** use the Persian (Jalali) calendar.
- **Person fields** (مسئول، تصمیم‌گیر، تأییدکننده…) are free text with suggestions from the People list (**تیم و ارتباطات → افراد**). Add your team there so names stay consistent.
- **Real vs demo data** (switch at the bottom of the menu): demo records are never linked to or counted with real ones.
- **Imports never create** finance records, and never mark anything approved, accepted or done. Those always need your click.

---

## Step 1 — Settings (do this first)

Menu: **تنظیمات** (bottom of the menu) → tab **عمومی**

| Field | English | Status | Notes |
|---|---|---|---|
| نام شما | Your name | ✅ Required | Saved in the history of every change you make. |
| نمایش مبالغ ریالی | How Rial amounts are shown | — | تومان or ریال. Amounts are always stored in Rial; display only. |
| سیاست مصوب | Self-approval policy | — | Off by default. When on, the requester may also be the final approver for sensitive decisions. |
| روزهای رکود | Days until a project is "stale" | — | Default 14. An active project with no meaningful change for this long is flagged. |

Other Settings tabs:

- **انواع پروژه و مراحل** — project types and their stages (lifecycles) and stage gates; editable.
- **داده، پشتیبان و مهاجرت** — data location, daily backup, full zip backup, restore, v1 → v2 migration.
- **هوش مصنوعی و حریم داده** — external AI is off; nothing is sent outside this Mac.
- **سوابق تغییرات** — full change log.
- **قابلیت‌ها و محدودیت‌ها** — what is built, limited, or not built yet.

**Team members** are no longer a Settings list: add each person under **تیم و ارتباطات → افراد** and tick «عضو تیم شرکت».

---

## Main menu → where each record lives

| Menu item (key) | What you see / create there |
|---|---|
| ۱ اتاق فرمان (Command Center) | No forms. Today's priorities, overdue, decisions needed, waiting on, blockers, stale projects, finance due dates, meetings, changes since last review. |
| ۲ اهداف و استراتژی (Strategy) | Objectives |
| ۳ طرح‌ها و پروژه‌ها (Portfolio) | Projects; each project has its own page |
| ۴ برنامه روزانه من (My Day) | Actions: today, overdue, upcoming, waiting, unscheduled, calendar; tabs «اقدام‌های من»، «واگذارشده»، «بدون مسئول»، «همه» |
| ۵ تیم و ارتباطات (People) | People, Organizations & opportunities, Meetings, All events |
| ۶ مالی و قراردادها (Finance) | Summary by currency + 9 registers («دفترها»): contracts, billing plan, invoices, receipts, commitments, expenses, payments, budget, renewals |
| ۷ مرکز دریافت اطلاعات (Inbox) | Sources: text & notes, files, local folders, ChatGPT & Telegram, import history |
| ۸ هوش مدیریتی و گزارش‌ها (Intelligence) | Reports (no forms) |
| تنظیمات | Settings |

The **«+ جدید»** menu (top bar) creates: action, project, objective, event, decision, milestone, risk/blocker, organization, person, expense, invoice, receipt.

**Project page tabs:** نمای کلی (Overview) · اقدام‌ها و نقاط عطف (Actions & milestones) · تصمیم‌ها و ریسک‌ها (Decisions & risks) · مالی (Finance — marked «موضوعیت ندارد» when not applicable) · منابع و تاریخچه (Sources & history)

---

# Part A — Strategy & Projects

## 1. Objectives — اهداف و اولویت‌ها

Menu: **اهداف و استراتژی** → new objective. Projects and milestones link to objectives later.

| Field | English | Status | Notes / options |
|---|---|---|---|
| عنوان هدف | Objective title | ✅ Required | |
| نوع | Type | — | هدف شرکت · اولویت · نتیجه کلیدی |
| وضعیت | Status | ⭐ Recommended | فعال · محقق‌شده · کنار گذاشته · متوقف |
| اولویت | Priority | — | بالا · متوسط · پایین · تعیین‌نشده |
| زیرمجموعه هدف | Parent objective | — | Can't be its own parent. |
| مسئول | Owner | — | |
| افق زمانی | Time horizon | — | e.g. «پایان ۱۴۰۵» |
| تاریخ هدف | Target date | — | |
| نتیجه مورد انتظار | Expected outcome | — | |
| شاهد تحقق | Evidence of achievement | — | Real evidence only; no made-up scores. |
| توضیح | Description | — | |

## 2. Projects — طرح‌ها و پروژه‌ها

Menu: **طرح‌ها و پروژه‌ها** → new project, or «+ جدید». Only the title is needed; client, contract and revenue are not.

| Field | English | Status | Notes / options |
|---|---|---|---|
| عنوان | Title | ✅ Required | |
| نوع | Type | ⭐ Recommended | تجاری · نهادی و انجمنی · پژوهشی · داخلی شرکت · سایر (editable in Settings). **Decides the stages**; stage can't be set until the type is set. |
| سطح | Level | — | طرح · پروژه · زیرپروژه · جریان کاری |
| زیرمجموعه | Parent project | — | For sub-projects and workstreams. Can't create a loop. |
| وضعیت | Status | ⭐ Recommended | فعال · منتظر دیگران · متوقف · مختومه · لغوشده |
| مسئول | Owner | ⭐ Recommended | |
| اهداف مرتبط | Linked objectives | ⭐ Recommended | Feeds the Strategy view and its gap list. |
| سازمان طرف همکاری | Partner organization | — | |
| **Section: جزئیات (Details)** | | | |
| تاریخ شروع | Start date | — | |
| تاریخ هدف | Target date | — | |
| خلاصه و چرایی | Summary and why | — | |
| پوشه فنی محلی (فقط پیوند) | Local technical folder (link only) | — | Technical documents stay in that folder; SNP only keeps the link. |
| محرمانه | Confidential | — | When ticked, the project and all its records are removed from external reports. |
| **Section: سنجش پیشرفت (Progress)** | | | |
| وزن نقاط عطف مصوب است | Milestone weights approved | — | If off, progress shows "X of Y accepted" instead of %. |
| روش تعیین وزن | How weights were set | — | |

Health, progress, next action and "waiting on" are **calculated** from actions, milestones, decisions and risks — they are not fields.

**Project stage** (مرحله) is not in this form. Use the **«مرحله»** button on the project page.

- Commercial projects (تجاری) keep the SNP 1 stages and gates:

| Stage | Exit conditions (gate) |
|---|---|
| فرصت و معرفی (Opportunity) | Follow-up owner set · conversation goal set |
| شناخت و طراحی (Discovery & design) | Problems, priorities and constraints confirmed by client · execution cost approved (separate decision) · data permission granted (separate decision) |
| اجرا (Execution) | Work packages tested · accepted by client |
| استقرار، آزمون و آموزش (Deployment & training) | Handover minutes recorded · accepted by authorized client person |
| پشتیبانی و توسعه (Support) | Each new development agreement recorded |
| اختتام / توقف (Closure) | — |

- Other types have their own stages with no gates (e.g. پژوهشی: تعریف مسئله → طراحی → اجرا → تحلیل → انتشار و انتقال → اختتام / توقف).
- In a gated lifecycle you can move only to the **next** stage (or straight to closure).
- ⚠️ Moving on **without** meeting the gate requires a **reason** and the **name of the person authorizing it** («مجوزدهنده»).
- ⚠️ Setting the stage for the first time requires the **basis** for it («مبنای تعیین مرحله فعلی»).
- If you change a project's type and the current stage doesn't exist in the new lifecycle, the stage becomes «نامعلوم».

**Sub-projects:** on the project page, «زیرپروژه» under «زیرپروژه‌ها و جریان‌های کاری».

---

# Part B — Work

## 3. Actions — اقدام‌ها و پیگیری‌ها

Menu: **برنامه روزانه من**, project tab **اقدام‌ها و نقاط عطف**, or quick capture. Replaces SNP 1 Tasks and Support tickets. One action shows in the project page, My Day and Command Center at once (one record, not three).

| Field | English | Status | Notes / options |
|---|---|---|---|
| عنوان اقدام | Action title | ✅ Required | Project is optional (company-level actions are fine). |
| وضعیت | Status | ⭐ Recommended | باز · در حال انجام · منتظر دیگران · مسدود · گزارش انجام · انجام‌شده · لغوشده |
| مسئول | Owner | ⭐ Recommended | Empty owner is flagged «مسئول نامعلوم»; My Day splits «من» from «واگذارشده». |
| موعد | Due date | ⭐ Recommended | Drives "Overdue" and "Today". |
| برنامه‌ریزی برای روز | Planned for (day) | — | The day you intend to work on it — different from the due date. |
| منتظر چه کسی | Waiting on | ⭐ Recommended | Feeds "Waiting on whom" in Command Center. |
| منتظر از تاریخ | Waiting since | — | Filled automatically with today when status becomes «منتظر دیگران». |
| نوع | Kind | — | اقدام · پیگیری · پشتیبانی · تمدید · یادآوری |
| اولویت | Priority | — | بالا · متوسط · پایین · تعیین‌نشده |
| **Section: جزئیات (Details)** | | | |
| نقطه عطف مرتبط | Related milestone | — | |
| سازمان مرتبط | Related organization | — | |
| موعد مبنا | Baseline due date | — | 🔒 After first save, changes only with a written reason. Set automatically the first time you schedule a due date. |
| وابسته به اقدام‌های | Depends on actions | — | |
| شرح | Description | — | |
| شاهد انجام | Evidence of completion | — | |

Status meanings: **«گزارش انجام»** = the team reported it done but you haven't confirmed it, so it still counts as open. Confirm with «تأیید انجام».

**Actions on an action:**

- **«انجام شد»** / **«تأیید انجام»** — close it (one click; the circle next to the action does the same).
- **«زمان‌بندی»** — reschedule; quick buttons «امروز»، «+۱»، «یک هفته بعد».
- **«مسدود کردن»** — ⚠️ the only way to set status «مسدود». Needs a **reason**; creates a Blocker record (with owner and due date) linked to the action. An action with an open blocker can't be closed until the blocker is resolved.

## 4. Milestones — نقاط عطف و خروجی‌ها

Project tab: **اقدام‌ها و نقاط عطف** → «نقطه عطف». Replaces SNP 1 Deliverables. Milestones are the basis of project progress. "Reported complete" ≠ "Accepted".

| Field | English | Status | Notes / options |
|---|---|---|---|
| پروژه | Project | ✅ Required | The only record type that must belong to a project. |
| عنوان | Title | ✅ Required | |
| وضعیت | Status | ⭐ Recommended | برنامه‌ریزی · در حال انجام · گزارش تکمیل · در انتظار پذیرش · پذیرفته‌شده · ردشده · لغوشده |
| موعد | Due date | ⭐ Recommended | |
| مسئول | Owner | — | |
| پذیرنده | Accepted by | ⚠️ Conditional | **Required when status = پذیرفته‌شده.** |
| تاریخ پذیرش | Acceptance date | — | Filled with today if left empty. |
| شاهد پذیرش | Acceptance evidence | — | |
| **Section: جزئیات (Details)** | | | |
| وزن مصوب | Approved weight | — | Leave empty if weights are not approved. |
| هدف مرتبط | Related objective | — | |
| موعد مبنا | Baseline due date | — | 🔒 Change later only with a reason. |
| شرح | Description | — | |

**Actions:** «ارسال برای پذیرش» (send for acceptance) and **«ثبت پذیرش»** (record acceptance — asks for the acceptor's name). When a milestone is accepted, any linked billing step automatically becomes «آماده بررسی مطالبه» (ready to review for invoicing). **No invoice is issued automatically.**

Progress = accepted milestones only. A percentage is shown only when weights are approved; otherwise "2 of 5 accepted" or «نامعلوم».

---

# Part C — People, Events & Governance

## 5. People — افراد

Menu: **تیم و ارتباطات → افراد**. Nobody else needs to log in to SNP.

| Field | English | Status | Notes |
|---|---|---|---|
| نام | Name | ✅ Required | Must be unique. |
| عضو تیم شرکت | Company team member | ⭐ Recommended | Tick for your team; workload is calculated for them from recorded actions. |
| نقش | Role | — | |
| سازمان | Organization | — | |
| تلفن · ایمیل · تلگرام | Phone · Email · Telegram | — | |
| نام‌های دیگر (با ویرگول) | Other names (comma separated) | ⭐ Recommended | Helps SNP recognise the person in imported notes and chats. |
| یادداشت | Notes | — | |

## 6. Organizations & Opportunities — سازمان‌ها و فرصت‌ها

Menu: **تیم و ارتباطات → سازمان‌ها و فرصت‌ها**. Replaces SNP 1 Clients. Clients, partners, associations, suppliers and investors.

| Field | English | Status | Notes / options |
|---|---|---|---|
| نام | Name | ✅ Required | Must be unique. |
| نوع رابطه | Relationship type | ⭐ Recommended | مشتری · شریک · نهاد / انجمن · تأمین‌کننده · سرمایه‌گذار · سایر |
| مرحله رابطه / فرصت | Relationship / opportunity stage | ⭐ Recommended | شناسایی · معرفی اولیه · گفت‌وگوی شناخت · پیشنهاد همکاری · مذاکره · تبدیل به پروژه · رابطه جاری · عدم ادامه |
| مسئول پیگیری | Follow-up owner | ⭐ Recommended | |
| حوزه | Industry / field | — | |
| نام حقوقی | Legal name | — | |
| هدف رابطه | Goal of the relationship | — | |
| **Section: جزئیات (Details)** | | | |
| محدودیت محرمانگی | Confidentiality limits | — | |
| دلیل ادامه / عدم ادامه | Reason to continue / stop | — | |
| یادداشت | Notes | — | |

The "next action" of SNP 1 is now an **Action** linked to the organization.

**Action:** **«ساخت پروژه»** creates a commercial project linked to this organization (once per organization), moves its open follow-up actions into the project, and sets the stage to «تبدیل به پروژه».

## 7. Events & Meetings — رویدادها و جلسات

Menu: **تیم و ارتباطات → جلسات / همه رویدادها**. Replaces SNP 1 Meetings. Important events appear on the project timeline. The event date is when it happened, not when you recorded it.

| Field | English | Status | Notes / options |
|---|---|---|---|
| عنوان | Title | ✅ Required | |
| نوع | Kind | ⭐ Recommended | جلسه · گزارش · رویداد · تماس · یادداشت · پیام |
| تاریخ رویداد | Event date | ⭐ Recommended | Leave empty if unknown. |
| رویداد مهم | Important event (on project timeline) | — | Checkbox. |
| سازمان | Organization | — | |
| شرکت‌کنندگان | Participants | — | |
| گزارش‌دهنده | Reported by | — | |
| خلاصه | Summary | — | |
| **Section: جزئیات جلسه (Meeting details)** | | | |
| یافته‌ها | Findings | — | |
| پیشنهادها (مطرح‌شده، نه توافق‌شده) | Proposals (raised, not agreed) | — | |
| ابهام‌ها | Open questions | — | |

## 8. Decisions & Approvals — تصمیم‌ها و تأییدها

Project tab **تصمیم‌ها و ریسک‌ها**; pending decisions also appear in **اتاق فرمان**. Replaces SNP 1 Decisions, Approvals and Change requests (choose the kind).

| Field | English | Status | Notes / options |
|---|---|---|---|
| موضوع | Subject | ✅ Required | |
| نوع | Kind | ⭐ Recommended | تصمیم (decision) · تأیید (approval) · تغییر دامنه (scope change) |
| وضعیت | Status | ⭐ Recommended | پیشنهاد · در انتظار تصمیم · مصوب · رد · نیازمند اصلاح · پس‌گرفته‌شده · جایگزین‌شده · لغوشده |
| متن تصمیم / درخواست | Decision / request text | ⭐ Recommended | |
| تصمیم تا تاریخ | Decide by | ⭐ Recommended | Drives "Decisions needed" in Command Center. |
| تصمیم‌گیر | Decision maker | — | Filled with your name on approval if empty. |
| درخواست‌کننده | Requester | ⚠️ Conditional | For **تأیید** and **تغییر دامنه**, requester and approver must be different people (unless the self-approval policy is on in Settings). |
| تاریخ تصمیم | Decision date | — | Filled with today on approval if empty. |
| **Section: جزئیات (Details)** | | | |
| گزینه‌ها | Options considered | — | |
| دلیل | Reason | — | |
| حدود اختیار | Scope of authority | — | |
| رکوردهای متأثر | Affected records | — | Record IDs, e.g. `MS-0003`. |
| اثر بر دامنه، زمان، هزینه | Impact on scope, time, cost | — | For scope changes. |
| جلسه / رویداد | Meeting / event | — | |
| منبع | Source | — | |

A proposed decision stays «پیشنهاد» until you approve it. **Actions:** **«تصویب»** (approve) and **«رد / نیازمند اصلاح»** (reject, needs revision, or withdrawn).

🔒 An approved («مصوب») decision can't be edited or archived. Use **«اصلاح تصمیم (نسخه جدید)»** with a reason — it creates a new version and keeps the old one as «جایگزین‌شده». A superseded decision can't become valid again.

## 9. Risks & Blockers — ریسک‌ها و موانع

Project tab **تصمیم‌ها و ریسک‌ها**. Risk = may happen. Blocker = has happened and stopped work.

| Field | English | Status | Notes / options |
|---|---|---|---|
| شرح | Description | ✅ Required | Project is optional. |
| نوع | Type | ⭐ Recommended | ریسک · مانع |
| وضعیت | Status | ⭐ Recommended | باز · در حال رسیدگی · بسته |
| مالک | Owner | ⭐ Recommended | |
| موعد رسیدگی | Resolution due date | ⭐ Recommended | |
| احتمال (۱ تا ۵) | Probability (1–5) | — | or تعیین‌نشده |
| اثر (۱ تا ۵) | Impact (1–5) | — | or تعیین‌نشده |
| پاسخ / اقدام بعدی | Response / next step | — | |
| اقدام‌های متوقف | Blocked actions | — | |
| زمان آغاز | Start date | — | |

Blockers are usually created from an action with «مسدود کردن». **Action:** **«رفع مانع»** (resolve blocker) closes it and can return the blocked actions to their previous status.

---

# Part D — Finance

Menu: **مالی و قراردادها → دفترها** (or project tab **مالی**).

Finance rules to know:

- Amounts are whole numbers. Currencies: **IRR, USD, EUR** — different currencies are never added together.
- Promised ≠ invoiced ≠ received. The Finance page shows each separately, per currency, with the rule behind each number.
- Final finance records are **not edited, deleted or archived** — use **«ابطال» (Void)** with a reason, then enter a corrected record. Voiding can't be undone.
- A finance record can't be moved from one project to another — void it and re-enter it.
- Imports never create finance records; amounts found in notes are recorded as events only.
- Project is optional for all finance records (company-level is fine).

## 10. Contracts & Agreements — قراردادها و توافق‌ها

Only **signed** income contracts count toward "agreed amount".

| Field | English | Status | Notes / options |
|---|---|---|---|
| عنوان | Title | ✅ Required | |
| طرف قرارداد | Counterparty | ⭐ Recommended | An organization. |
| وضعیت | Status | ⭐ Recommended | پیش‌نویس · در بررسی · امضاشده · منقضی · لغوشده |
| جهت | Direction | ⭐ Recommended | درآمدی (فروش) · هزینه‌ای (خرید) |
| ارز | Currency | ⭐ Recommended | |
| مبلغ پایه | Base amount | ⭐ Recommended | Agreed = base − discount − deductions. |
| تخفیف | Discount | — | |
| کسورات | Deductions | — | |
| تاریخ امضا | Signing date | — | |
| تاریخ پایان / تمدید | End / renewal date | — | |
| **Section: جزئیات (Details)** | | | |
| نسخه سند | Document version | — | |
| دامنه و خروجی‌ها | Scope and outputs | — | |
| تعهدات طرفین | Obligations of the parties | — | |
| یادداشت | Notes | — | |

## 11. Billing Plan — برنامه مطالبه

Installments / milestones you plan to invoice.

| Field | English | Status | Notes / options |
|---|---|---|---|
| عنوان مرحله | Step title | ✅ Required | |
| قرارداد | Contract | — | |
| ارز | Currency | ⭐ Recommended | |
| مبلغ وعده‌شده | Promised amount | ⭐ Recommended | |
| سررسید | Due date | ⭐ Recommended | Shown in finance due dates. |
| نقطه عطف شرط | Linked milestone | — | When this milestone is accepted, status changes automatically to «آماده بررسی مطالبه». |
| شرط قراردادی | Contractual condition | — | |
| وضعیت | Status | — | در انتظار شرط · آماده بررسی مطالبه · صورتحساب شده · لغوشده |

## 12. Invoices — صورتحساب‌ها

Invoice balance = final amount (with adjustments) − receipts allocated to it.

| Field | English | Status | Notes / options |
|---|---|---|---|
| شماره صورتحساب | Invoice number | ✅ Required | Must be unique. |
| طرف حساب | Counterparty | ⭐ Recommended | |
| ارز | Currency | ⭐ Recommended | |
| مبلغ | Amount | ✅ Required | |
| تعدیلات (+/−) | Adjustments | — | |
| تاریخ صدور | Issue date | — | |
| سررسید | Due date | ⭐ Recommended | Used for overdue amounts. |
| وضعیت | Status | ⭐ Recommended | پیش‌نویس · تأییدشده · صادرشده · ارسال‌شده (ابطال‌شده only via Void) |
| از برنامه مطالبه | From billing step | — | |
| مرجع حسابداری | Accounting reference | — | |

🔒 Once «صادرشده» or «ارسال‌شده», number and amount are locked and the invoice can't go back to draft. To correct it: Void + issue a corrective invoice. An invoice with allocated receipts can't be voided until those allocations are removed.

## 13. Receipts (money in) — دریافت‌ها

| Field | English | Status | Notes |
|---|---|---|---|
| شرح | Description | ✅ Required | |
| ارز | Currency | ⭐ Recommended | Can't change once allocated. |
| مبلغ | Amount | ✅ Required | Must be greater than zero. Locked after saving. |
| تاریخ | Date | ⭐ Recommended | |
| حساب | Account | — | |
| مدرک | Evidence | — | |

**After saving:** open the receipt and use **«تخصیص به صورتحساب‌ها»** to allocate it to one or more **issued** invoices in the same currency. Unallocated money is shown as prepayment («پیش‌دریافت»).

## 14. Budget — بودجه

Company or project budget.

| Field | English | Status | Notes |
|---|---|---|---|
| دسته | Category | ✅ Required | |
| ارز | Currency | — | |
| مبلغ مصوب | Approved amount | ⭐ Recommended | |
| دوره | Period | — | |
| نسخه | Version | — | |

## 15. Cost Commitments — تعهدات هزینه

Approved costs not yet paid.

| Field | English | Status | Notes |
|---|---|---|---|
| شرح | Description | ✅ Required | |
| ارز | Currency | ⭐ Recommended | |
| مبلغ | Amount | ✅ Required | |
| موعد | Due date | ⭐ Recommended | Shown in finance due dates. |
| دسته | Category | — | |
| مرجع | Reference | — | |
| تأییدکننده | Approved by | — | |

Status (باز · تبدیل‌شده به هزینه · ابطال‌شده) is set by the app. Only an open commitment can be edited or voided.

**Action:** **«تبدیل به هزینه»** (Convert to expense) — the amount is then counted once, not twice.

## 16. Expenses — هزینه‌ها

| Field | English | Status | Notes / options |
|---|---|---|---|
| شرح | Description | ✅ Required | |
| ارز | Currency | ⭐ Recommended | |
| مبلغ | Amount | ✅ Required | Locked once status is تأییدشده. |
| تاریخ | Date | ⭐ Recommended | |
| وضعیت | Status | — | ثبت‌شده · تأییدشده (ابطال‌شده only via Void) |
| دسته | Category | — | |
| ذی‌نفع | Payee | — | |
| مدرک | Evidence | ⭐ Recommended | |
| تأییدکننده | Approved by | ⚠️ Conditional | **Required when status = تأییدشده.** |

## 17. Payments (money out) — پرداخت‌ها

| Field | English | Status | Notes |
|---|---|---|---|
| شرح | Description | ✅ Required | |
| ارز | Currency | ⭐ Recommended | Can't change once allocated. |
| مبلغ | Amount | ✅ Required | Must be greater than zero. Locked after saving. |
| تاریخ | Date | ⭐ Recommended | |
| مدرک | Evidence | ✅ Required | |
| تأییدکننده | Approved by | ✅ Required | |
| حساب | Account | — | |

**After saving:** use **«تخصیص به هزینه / تعهد»** to allocate the payment to expenses or commitments.

## 18. Renewals — تمدیدها

Support contracts, hosting, services, licenses. Shown in Finance and in Command Center.

| Field | English | Status | Notes / options |
|---|---|---|---|
| عنوان | Title | ✅ Required | |
| نوع | Type | — | قرارداد پشتیبانی · هاست · سرویس · مجوز · سایر |
| موعد تصمیم | Decision due | ⭐ Recommended | |
| موعد پرداخت | Payment due | ⭐ Recommended | |
| ارز | Currency | — | |
| مبلغ | Amount | — | |
| وضعیت | Status | — | در انتظار تصمیم · تمدید شد · تمدید نمی‌شود |
| توضیح | Note | — | |

---

# Part E — Sources & Imports

## 19. Sources & Documents — منابع و اسناد

Menu: **مرکز دریافت اطلاعات** (or project tab **منابع و تاریخچه**). Replaces SNP 1 Documents. A source is the original evidence: a file, a note, pasted text, a Telegram export, a ChatGPT summary, a file from a linked local folder, or a link. Drop files anywhere in the app. Max 1 GB per file.

| Field | English | Status | Notes / options |
|---|---|---|---|
| عنوان | Title | ✅ Required | |
| نوع | Kind | — | فایل · یادداشت · متن چسبانده · خروجی تلگرام · خلاصه ChatGPT · فایل پوشه محلی · پیوند |
| سطح محرمانگی | Confidentiality level | ⭐ Recommended | عادی · داخلی · محرمانه |
| تاریخ سند | Document date | — | When the document was written — different from when it was recorded. |
| پیوند / مسیر | Link / path | — | |
| شرح | Description | — | |

**Importing** (Inbox tabs): «متن و یادداشت»، «فایل‌ها» (Markdown, TXT, DOCX, text PDF, Telegram JSON/HTML)، «پوشه‌های محلی» (read-only; SNP never changes, moves or deletes files)، «ChatGPT و تلگرام»، «سابقه ورودها». Every import goes through the review screen; importing the same file again creates no duplicates. Each import batch is kept in «سابقه ورودها» with the proposals and your decisions.

## 20. Technical records — سوابق فنی پیشرفته

SNP 1 Problems, Requirements & KPIs, Fit with core, Demos and Tests were migrated here, unchanged and with their original IDs. They are shown under the project's **منابع و تاریخچه** tab. New technical documentation should stay in the project's local technical folder.

---

## Quick reference — the minimum to fill

| Record | Must fill |
|---|---|
| Settings | Your name |
| Objective | Title |
| Project | Title |
| Action | Title |
| Milestone | Project + title (+ accepted-by when accepted) |
| Person | Name (unique) |
| Organization | Name (unique) |
| Event | Title |
| Decision | Subject (+ different requester/approver for approvals and scope changes) |
| Risk / Blocker | Description |
| Contract | Title |
| Billing step | Step title |
| Invoice | Number (unique) + amount |
| Receipt | Description + amount |
| Budget | Category |
| Commitment | Description + amount |
| Expense | Description + amount (+ approver when approved) |
| Payment | Description + amount + evidence + approver |
| Renewal | Title |
| Source | Title |

**To keep the Command Center useful**, please also fill wherever they appear: **owner**, **due date**, **waiting on**, **status**, and the project **type**.

## Actions that ask for a reason

| Action | Where | What you must enter |
|---|---|---|
| Archive (بایگانی) | Any record except final finance records and approved decisions | Reason |
| Void (ابطال) | Invoices, receipts, payments, expenses, commitments | Reason (can't be undone) |
| Change a baseline due date (موعد مبنا) | Actions, milestones | Reason |
| Block an action (مسدود کردن) | Actions | Reason (creates a blocker) |
| Move past an incomplete stage gate | Project page → «مرحله» | Reason + name of authorizing person |
| Set the stage for the first time | Project page → «مرحله» | Basis for the stage |
| Revise an approved decision (اصلاح تصمیم) | Decisions | Reason (a new version is created; old one is kept) |
| Accept a milestone (ثبت پذیرش) | Milestones | Name of the person accepting |
