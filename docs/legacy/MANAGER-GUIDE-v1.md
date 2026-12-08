> **نسخه ۱ (بایگانی).** این راهنما فرم‌های SNP 1.x را توضیح می‌دهد. برای SNP 2 به [راهنمای قابلیت‌ها و فیلدها](../MANAGER-GUIDE.md) و [راهنمای مدیرعامل](../CEO-GUIDE-FA.md) مراجعه کنید.

# SNP Management App — Features & Fields Guide

This guide lists every feature (form) in the SNP app and the fields in each one, so you know **what you must fill in**, **what is required only in some cases**, and **what is optional but important**.

Field names are shown exactly as they appear in the app (in Persian), with an English explanation next to them.

---

## How to read this guide

| Mark | Meaning |
|---|---|
| ✅ **Required** | The app will not save the form without it. |
| ⚠️ **Conditional** | Required only in a specific situation (explained in the row). |
| ⭐ **Recommended** | Not required, but the dashboard, alerts or reports depend on it. Please fill it. |
| — | Optional. Fill it if you have the information. |

General rules:

- **Empty is fine.** If you don't know a value, leave it empty. The app shows it as «تعیین‌نشده» (not set). It never guesses dates, owners, amounts or statuses.
- **Project is required for almost everything.** Every form except *Clients* and *Projects* has a **پروژه** (Project) dropdown at the top, and it is ✅ required. If you open the form from inside a project page, it's filled automatically.
- **Nothing is deleted.** Records are **archived** (بایگانی) with a reason, and finance records are **voided** (ابطال) with a reason. History of every change is kept.
- **Dates** use the Persian (Jalali) calendar.
- **Person fields** (e.g. مسئول, تأییدکننده) are picked from the team list in Settings — see step 1 below.

---

## Step 1 — Settings (do this first)

Menu: **تنظیمات، کاربران و سوابق** → tab **عمومی و افراد**

| Field | English | Status | Notes |
|---|---|---|---|
| نام شما | Your name | ✅ Required | Saved in the history of every change you make. |
| نمایش مبالغ ریالی | How Rial amounts are shown | — | Display preference only. |
| اعضای تیم | Team members | ⭐ Recommended | Add each person as "Name — Role" (e.g. «سارا — تحلیلگر»). These names appear in every Owner / Approver / Reviewer dropdown. |

Other Settings tabs: **داده، پشتیبان و بازیابی** (backup & restore), **سوابق تغییرات** (change log), **قابلیت‌ها و محدودیت‌ها** (what the app can and cannot do yet).

---

## Recommended order of work

1. **Clients / Opportunities** → record the organization and the next follow-up.
2. **Convert to Project** (button «تبدیل به پروژه» on the client card), or create a project directly.
3. Inside the project: **Problems → Requirements → Fit with core → Demo**.
4. **Deliverables and Tasks** (the roadmap).
5. **Meetings → Decisions → Approvals** as they happen.
6. **Contract → Billing plan → Invoices → Receipts**, plus **Budget / Commitments / Expenses / Payments**.
7. **Tests**, then **Support tickets and Renewals** after delivery.
8. **Documents** at any time (drag files from Finder onto the app).

---

## Main menu → where each form lives

| Menu item (in app) | Forms inside |
|---|---|
| اتاق فرمان من (My dashboard) | No forms — shows overdue tasks, today's tasks, finance alerts, missing info |
| مجموعه‌ها و فرصت‌ها | Clients / Opportunities |
| پروژه‌ها | Projects (each project has its own page with tabs) |
| کارها و پیگیری‌ها | Tasks (all projects) |
| جلسات، تصمیم‌ها و تأییدها | Meetings, Decisions, Approvals, Change requests, Risks |
| امور مالی پروژه‌ها | Contracts, Billing plan, Invoices, Receipts, Budget, Commitments, Expenses, Payments |
| اسناد و دانش اجرایی | Documents |
| پشتیبانی و تمدیدها | Support tickets, Renewals |
| گزارش‌ها | Reports (no forms) |
| تنظیمات، کاربران و سوابق | Settings |

**Project page tabs:** خلاصه (Summary) · شناخت و مسائل (Discovery & problems) · نیازمندی‌ها (Requirements) · تطبیق با هسته (Fit with core) · دمو (Demo) · رودمپ و کارها (Roadmap: deliverables & tasks) · جلسات و تصمیم‌ها (Meetings, decisions, approvals) · داده و آزمون (Tests) · قرارداد و تغییرات (Contract, changes, risks) · مالی (Finance) · اسناد (Documents) · پشتیبانی (Support) · تاریخچه (History)

---

# Part A — Clients & Projects

## 1. Clients / Opportunities — مجموعه‌ها و فرصت‌ها

Menu: **مجموعه‌ها و فرصت‌ها** → «مجموعه جدید». Only the name is required. Names must be unique.

| Field | English | Status | Notes / options |
|---|---|---|---|
| نام مجموعه | Organization name | ✅ Required | Must not duplicate an existing client. |
| صنعت | Industry | — | دامپزشکی · تولید دارو و واکسن · زنجیره تولید گوشت مرغ · سایر |
| نام حقوقی طرف توافق | Legal name of the contracting party | — | |
| مرحله مذاکره | Negotiation stage | ⭐ Recommended | شناسایی · معرفی اولیه · گفت‌وگوی شناخت · پیشنهاد همکاری · مذاکره · تبدیل به پروژه · عدم ادامه |
| مسئول پیگیری | Follow-up owner | ⭐ Recommended | From team list. |
| اقدام بعدی | Next action | ⭐ Recommended | |
| موعد اقدام بعدی | Next action due date | ⭐ Recommended | |
| **Section: افراد (People)** | | | |
| رابط | Contact person | — | |
| نقش رابط | Contact's role | — | |
| تلفن رابط | Contact phone | — | |
| ایمیل رابط | Contact email | — | |
| تصمیم‌گیر | Decision maker | — | |
| صاحب مسئله | Problem owner | — | |
| **Section: زمینه (Context)** | | | |
| منبع آشنایی | How we met / source | — | |
| هدف ارتباط | Goal of the relationship | — | |
| محدودیت محرمانگی | Confidentiality limits | — | |
| دلیل ادامه / عدم ادامه | Reason to continue / stop | — | |
| یادداشت | Notes | — | |

**Action:** «تبدیل به پروژه» (Convert to project) creates a project linked to this client.

## 2. Projects — پروژه‌ها

Menu: **پروژه‌ها** → «پروژه جدید», or from a client card.

| Field | English | Status | Notes / options |
|---|---|---|---|
| عنوان پروژه | Project title | ✅ Required | |
| مجموعه | Client | ⭐ Recommended | Link to a client. |
| مدیر پروژه | Project manager | ⭐ Recommended | Dashboard flags projects without a manager. |
| وضعیت همکاری | Cooperation status | ⭐ Recommended | فعال · منتظر مشتری · منتظر تیم · متوقف · لغوشده · مختومه |
| اقدام بعدی | Next action | ⭐ Recommended | Dashboard flags projects without one. |
| موعد اقدام بعدی | Next action due | ⭐ Recommended | |
| تاریخ شروع | Start date | — | |
| **Section: پاسخ هشت سؤال (Eight questions)** | | | |
| چرا وارد شده‌ایم؟ | Why are we in this project? | — | |
| اولویت چیست؟ | What is the priority? | — | |
| چه چیزی تأیید شده؟ | What has been approved? | — | |
| اکنون کجاییم؟ | Where are we now? | — | |
| خروجی بعد چیست؟ | What is the next output? | — | |
| منتظر چه کسی هستیم؟ | Who are we waiting on? | — | هیچ‌کس · مشتری · تیم · طرف سوم |
| شرح انتظار | What we're waiting for | — | |
| **Section: سلامت (Health)** | | | Each: خوب · نیازمند توجه · بحرانی · نامعلوم |
| سلامت زمان | Time health | ⭐ Recommended | |
| سلامت دامنه | Scope health | ⭐ Recommended | |
| سلامت داده | Data health | ⭐ Recommended | |
| سلامت مالی | Finance health | ⭐ Recommended | |
| دلیل وضعیت سلامت | Reason for health status | ⭐ Recommended | Write the reason — don't rely on colour alone. |
| **Section: سنجش پیشرفت (Progress)** | | | |
| وزن خروجی‌ها مصوب است | Deliverable weights approved | — | If off, progress shows "X of Y deliverables accepted" instead of %. |
| روش تعیین وزن | How weights were set | — | |

**Project stage** (مرحله) is **not** in this form. Use the button **«تعیین مرحله فعلی» / «عبور از مرحله»** on the project page. Stages:

| Stage | Exit conditions (gate) |
|---|---|
| فرصت و معرفی (Opportunity) | Follow-up owner set · conversation goal set |
| شناخت و طراحی (Discovery & design) | Problems, priorities and constraints confirmed by client · execution cost approved · data permission granted |
| اجرا (Execution) | Work packages tested · accepted by client |
| استقرار، آزمون و آموزش (Deployment & training) | Handover minutes recorded · accepted by authorized client person |
| پشتیبانی و توسعه (Support) | Each new development agreement recorded |
| اختتام / توقف (Closure) | Open commitments, finances and access all settled |

⚠️ Moving to the next stage **without** meeting the gate requires a **reason** and the **name of the person authorizing it**.

On the **شناخت و مسائل** tab, there are 7 discovery steps (needs assessment, current state, sample data, KPI definitions, model design, prototype, plan & estimate). Set each to انجام‌نشده / در حال انجام / انجام‌شده.

---

# Part B — Discovery & Design (inside a project)

## 3. Problems — مسئله‌ها

Project tab: **شناخت و مسائل**

| Field | English | Status | Notes / options |
|---|---|---|---|
| شرح مسئله (با بیان مشتری) | Problem, in the client's words | ✅ Required | |
| تصمیم مدیریتی مرتبط | Related management decision | — | |
| وضعیت دانش | Knowledge state | ⭐ Recommended | پیشنهاد · فرضیه · تصمیم مصوب · اجرای واقعی · پذیرفته‌شده |
| اولویت | Priority | ⭐ Recommended | بالا · متوسط · پایین · تعیین‌نشده |
| دلیل اولویت | Priority reason (value, urgency, data readiness, risk, effort) | — | |
| واحد و کاربر | Unit and user | — | |
| شاهد یا نمونه واقعی | Evidence / real example | — | |
| پیامد (هزینه یا تأخیر) | Impact (cost or delay) | — | |
| روش فعلی | Current method | — | |
| تکرار و فوریت | Frequency and urgency | — | |
| داده موجود | Available data | — | |
| ابهام‌ها / عدد محل اختلاف | Ambiguities / disputed numbers | — | |
| وابستگی‌ها | Dependencies | — | |
| معیار موفقیت | Success criteria | — | |
| خارج از دامنه فعلی | Out of current scope | — | |
| تأییدکننده | Approver | — | |

## 4. Requirements & KPIs — نیازمندی‌ها و شاخص‌ها

Project tab: **نیازمندی‌ها**

| Field | English | Status | Notes |
|---|---|---|---|
| پرسش مدیریتی | Management question | ✅ Required | |
| مسئله مادر | Parent problem | ⭐ Recommended | Link to a Problem. |
| وضعیت | State | — | Same options as Problems' knowledge state. |
| کاربر | User | — | |
| اقدام مورد انتظار | Expected action | — | |
| **Section: شناسنامه شاخص (KPI card)** | | | |
| تعریف شاخص | KPI definition | — | |
| فرمول | Formula | — | |
| واحد | Unit | — | |
| سطح تجمیع | Aggregation level | — | |
| تاریخ مبنا | Base date | — | |
| منبع | Source | — | |
| تناوب | Frequency | — | |
| محدودیت تفسیر | Interpretation limits | — | |
| گزارش مرجع | Reference report | — | |
| مسئول تأیید | Approver | — | |
| سناریوی پذیرش | Acceptance scenario | — | |

## 5. Fit with Core — تطبیق با هسته

Project tab: **تطبیق با هسته**. Matches each client need with existing SNP components.

| Field | English | Status | Notes / options |
|---|---|---|---|
| نیاز مشتری | Client need | ✅ Required | |
| نیازمندی مرتبط | Related requirement | — | |
| جزء هسته | Core component | — | |
| شاهد وجود جزء | Evidence the component exists | — | |
| وضعیت بلوغ | Maturity | — | ایده · طراحی · نمونه · آزموده‌شده · عملیاتی با شاهد |
| دسته تطبیق | Fit category | ⭐ Recommended | قابل استفاده مجدد · نیازمند پیکربندی · نیازمند توسعه · فعلاً غیرقابل اجرا |
| شکاف | Gap | — | |
| کار لازم | Work needed | — | |
| وابستگی | Dependency | — | |
| برآورد | Estimate | — | |
| آزمون | Test | — | |

## 6. Demos — دموها

Project tab: **دمو**. Note: demo approval ≠ approval of security or real-data accuracy.

| Field | English | Status | Notes / options |
|---|---|---|---|
| سناریو | Scenario | ✅ Required | |
| تصمیم هدف | Target decision | — | |
| نوع داده | Data type | ⭐ Recommended | ساختگی · ناشناس‌شده مجاز · واقعی مجاز |
| فرضیات | Assumptions | — | |
| قابلیت واقعاً اجراشده | What actually works | — | |
| اجزای صرفاً نمایشی | Display-only parts | — | |
| محدودیت | Limitations | — | |
| کاربر ارزیاب | Evaluating user | — | |
| تاریخ ارائه | Presentation date | — | |
| بازخورد | Feedback | — | |
| تصمیم | Decision | — | ادامه · اصلاح · توقف · تعیین‌نشده |

---

# Part C — Roadmap & Tasks

## 7. Deliverables — خروجی‌ها

Project tab: **رودمپ و کارها**. Deliverables are the basis of project progress. "Done by team" ≠ "Accepted by client".

| Field | English | Status | Notes / options |
|---|---|---|---|
| عنوان خروجی | Deliverable title | ✅ Required | |
| مرحله | Stage | — | One of the 6 project stages. |
| نسخه | Version | — | |
| وضعیت تیم | Team status | ⭐ Recommended | در حال آماده‌سازی · آماده بررسی · انجام‌شده توسط تیم |
| پذیرش مشتری | Client acceptance | ⭐ Recommended | پذیرفته‌نشده · در انتظار پذیرش · پذیرفته‌شده توسط مشتری · ردشده |
| پذیرنده (فرد مجاز مشتری) | Accepted by (authorized client person) | ⚠️ Conditional | **Required when acceptance = پذیرفته‌شده توسط مشتری.** |
| تاریخ پذیرش | Acceptance date | — | Filled automatically with today if left empty. |
| وزن مصوب | Approved weight | — | Leave empty if weights are not approved. |
| موعد مبنا | Baseline due date | — | 🔒 After first save, can only be changed with a written reason. |
| موعد جاری | Current due date | ⭐ Recommended | |
| شرح | Description | — | |

**Action:** «ثبت پذیرش مشتری» (Record client acceptance). When a deliverable is accepted, any linked billing step automatically becomes «آماده بررسی مطالبه» (ready to review for invoicing) — no invoice is issued automatically.

## 8. Tasks — کارها و پیگیری‌ها

Menu: **کارها و پیگیری‌ها**, or project tab **رودمپ و کارها**.

| Field | English | Status | Notes / options |
|---|---|---|---|
| عنوان کار | Task title | ✅ Required | |
| وضعیت | Status | ⭐ Recommended | آماده‌سازی · آماده اجرا · در حال انجام · مسدود · در بررسی · انجام‌شده · لغوشده |
| مسئول | Owner | ⭐ Recommended | Dashboard flags open tasks without an owner. |
| طرف اقدام | Who acts | — | تیم · مشتری |
| اولویت | Priority | — | بالا · متوسط · پایین · تعیین‌نشده |
| موعد جاری | Current due date | ⭐ Recommended | Drives "Overdue" and "Today" on the dashboard. |
| موعد مبنا | Baseline due date | — | 🔒 Change later only with a reason. |
| مرحله | Stage | — | |
| خروجی مرتبط | Related deliverable | — | |
| بازبین | Reviewer | — | |
| وابسته به کارهای | Depends on tasks | — | Select one or more tasks. |
| زمان برآوردی (ساعت) | Estimated hours | — | |
| زمان واقعی (ساعت) | Actual hours | — | |
| شرح | Description | — | |
| شاهد تکمیل | Evidence of completion | — | |
| علت تأخیر | Reason for delay | — | |

---

# Part D — Meetings, Decisions & Governance

Menu: **جلسات، تصمیم‌ها و تأییدها** (or project tabs **جلسات و تصمیم‌ها** / **قرارداد و تغییرات**).

## 9. Meetings — جلسات (صورت‌جلسه)

"Raised" is not the same as "agreed".

| Field | English | Status | Notes / options |
|---|---|---|---|
| موضوع | Subject | ✅ Required | |
| تاریخ | Date | ⭐ Recommended | |
| شرکت‌کنندگان و نقش | Participants and roles | — | |
| منبع مجاز | Source (notes / recording …) | — | |
| وضعیت تأیید صورت‌جلسه | Minutes approval status | — | پیش‌نویس · ارسال برای تأیید · تأییدشده |
| یافته‌ها | Findings | — | |
| پیشنهادها | Proposals (raised, not agreed) | — | |
| ابهام‌ها | Open questions | — | |

## 10. Decisions — تصمیم‌ها

| Field | English | Status | Notes / options |
|---|---|---|---|
| موضوع | Subject | ✅ Required | |
| تصمیم | The decision | ⭐ Recommended | |
| وضعیت | Status | ⭐ Recommended | پیشنهاد · مصوب · جایگزین‌شده · لغوشده |
| گزینه‌ها | Options considered | — | |
| دلیل | Reason | — | |
| تصمیم‌گیر | Decision maker | — | |
| حدود اختیار | Scope of authority | — | |
| تاریخ | Date | — | |
| منبع | Source | — | |
| رکوردهای متأثر | Affected records | — | |
| صورت‌جلسه | Meeting | — | Link to the meeting. |

🔒 An approved («مصوب») decision cannot be edited directly. Use **«اصلاح تصمیم (نسخه جدید)»** — it creates a new version and keeps the old one as «جایگزین‌شده».

## 11. Approvals — تأییدها

Scope changes, estimates, costs, deliveries and acceptances go through this queue.

| Field | English | Status | Notes / options |
|---|---|---|---|
| موضوع | Subject | ✅ Required | |
| نوع | Type | ⭐ Recommended | تغییر دامنه · برآورد · هزینه · تحویل · پذیرش · تعهد مالی · ارسال بیرونی · سایر |
| وضعیت | Status | ⭐ Recommended | درخواست‌شده · تأیید · رد · نیازمند اصلاح · پس‌گرفته‌شده |
| درخواست‌کننده | Requester | — | |
| تأییدکننده | Approver | ⚠️ Conditional | **Required when status is تأیید, رد or نیازمند اصلاح.** For sensitive types, requester and approver must be different people (unless allowed in Settings). |
| محتوای دقیق مورد تأیید | Exact content being approved (same version) | — | |
| رکورد مرتبط (شناسه) | Related record ID | — | e.g. `DL-0003` |
| تاریخ تصمیم | Decision date | — | Filled automatically if left empty. |
| توضیح تأییدکننده | Approver's note | — | |

## 12. Change Requests — درخواست‌های تغییر

A change creates no commitment until approved.

| Field | English | Status | Notes / options |
|---|---|---|---|
| شرح تغییر | Change description | ✅ Required | |
| درخواست‌کننده | Requester | — | |
| علت | Reason | — | |
| وضعیت | Status | ⭐ Recommended | پیشنهادی · در انتظار تأیید · مصوب · رد · پس‌گرفته‌شده |
| اثر بر دامنه / زمان / هزینه / امنیت | Impact on scope / time / cost / security | — | Four separate fields. |
| برآورد | Estimate | — | |
| تصمیم مرتبط | Related decision | ⚠️ Conditional | **Required to set status to «مصوب»**, and that decision must itself be «مصوب». |
| نسخه مبنای جدید | New baseline version | — | |

**Action:** once approved, «ساخت کار از تغییر مصوب» creates a task from it.

## 13. Risks & Blockers — ریسک‌ها و موانع

Risk = may happen. Blocker = has happened and stopped work.

| Field | English | Status | Notes / options |
|---|---|---|---|
| نوع | Type | ✅ Required | ریسک · مانع |
| شرح | Description | ✅ Required | |
| احتمال | Probability (1 very low – 5 very high) | — | |
| اثر | Impact (1 minor – 5 severe) | — | |
| مالک | Owner | ⭐ Recommended | |
| پاسخ / اقدام بعدی | Response / next step | — | |
| کارهای متوقف | Blocked tasks | — | |
| زمان آغاز | Start date | — | |
| موعد | Due date | — | |
| وضعیت | Status | — | باز · در حال رسیدگی · بسته |

## 14. Tests & Acceptance — آزمون و پذیرش

Project tab: **داده و آزمون**

| Field | English | Status | Notes / options |
|---|---|---|---|
| عنوان آزمون | Test title | ✅ Required | |
| نوع | Type | — | تطبیق با گزارش مرجع · کنترل جمع · فیلتر · دسترسی · خروجی فایل · تازگی داده · ردیابی تا منبع · سایر |
| نیاز مرتبط | Related requirement | — | |
| خروجی | Deliverable | — | |
| نسخه خروجی | Deliverable version | — | |
| ورودی | Input | — | |
| انتظار | Expected result | — | |
| نتیجه واقعی | Actual result | — | |
| نتیجه | Outcome | ⭐ Recommended | اجرا نشده · موفق · ناموفق · موفق پس از اصلاح |
| شاهد | Evidence | — | |
| آزمونگر | Tester | — | |
| خطا | Error | — | |
| اصلاح | Fix | — | |
| آزمون مجدد | Retest | — | |
| تأییدکننده پذیرش | Acceptance approver | — | |

---

# Part E — Finance

Menu: **امور مالی پروژه‌ها** (or project tab **مالی**; contracts are under **قرارداد و تغییرات**).

Finance rules to know:
- Amounts are whole numbers. Currencies: **IRR, USD, EUR** — different currencies are never added together.
- Final finance records are **not edited or deleted** — use **«ابطال» (Void)** with a reason, then enter a corrected record.
- Issuing an invoice ≠ receiving money. Invoice balance = final amount − allocated receipts.

## 15. Contracts & Financial Agreements — قراردادها و توافق مالی

| Field | English | Status | Notes / options |
|---|---|---|---|
| عنوان | Title | ✅ Required | |
| نسخه سند | Document version | — | |
| وضعیت | Status | ⭐ Recommended | پیش‌نویس · در بررسی · امضاشده · منقضی · لغوشده |
| تاریخ امضا | Signing date | — | |
| **Section: مالی (Financial)** | | | |
| نوع همکاری | Cooperation type | — | شناخت و طراحی · اجرا · استقرار · پشتیبانی · توسعه · سایر |
| ارز | Currency | ⭐ Recommended | |
| مبلغ پایه | Base amount | ⭐ Recommended | |
| تخفیف | Discount | — | |
| کسورات | Deductions | — | |
| هزینه‌های قابل مطالبه طبق توافق | Claimable costs per agreement | — | |
| **Section: متن سند (Document text)** | | | |
| هدف · دامنه · خارج از دامنه · خروجی‌ها · تعهدات طرفین · مفروضات و پیش‌نیاز · پذیرش · مالکیت و حق استفاده از هسته · محرمانگی · پشتیبانی و اختتام | Goal · Scope · Out of scope · Outputs · Obligations · Assumptions · Acceptance · Ownership/IP · Confidentiality · Support & closure | — | All optional text fields. |

## 16. Billing Plan — برنامه مطالبه

Installments / milestones you plan to invoice.

| Field | English | Status | Notes / options |
|---|---|---|---|
| مرحله | Milestone | ✅ Required | |
| توافق | Contract | — | |
| شرط قراردادی | Contractual condition | — | |
| ارز | Currency | ⭐ Recommended | |
| مبلغ | Amount | ⭐ Recommended | |
| سررسید | Due date | ⭐ Recommended | Dashboard warns 14 days ahead. |
| مدرک لازم | Required evidence | — | |
| خروجی شرط | Linked deliverable | — | When this deliverable is accepted, status changes automatically. |
| وضعیت | Status | — | در انتظار شرط · آماده بررسی مطالبه · صورتحساب شده · لغوشده |

## 17. Invoices — صورتحساب‌ها

| Field | English | Status | Notes / options |
|---|---|---|---|
| شماره صورتحساب | Invoice number | ✅ Required | Must be unique. |
| از برنامه مطالبه | From billing step | — | |
| ارز | Currency | ⭐ Recommended | |
| مبلغ | Amount | ✅ Required | |
| تعدیلات (+/−) | Adjustments | — | |
| تاریخ | Date | — | |
| سررسید | Due date | ⭐ Recommended | Used for overdue alerts. |
| وضعیت | Status | ⭐ Recommended | پیش‌نویس · تأییدشده · صادرشده · ارسال‌شده |
| مرجع حسابداری | Accounting reference | — | |

🔒 After issuing, number and amount are locked and the invoice can't go back to draft. To correct it: Void + issue a corrective invoice.

## 18. Receipts (money in) — دریافت‌ها

| Field | English | Status | Notes |
|---|---|---|---|
| شرح | Description | ✅ Required | |
| ارز | Currency | ⭐ Recommended | |
| مبلغ | Amount | ✅ Required | Must be greater than zero. Locked after saving. |
| تاریخ | Date | ⭐ Recommended | |
| حساب | Account | — | |
| مدرک | Evidence | — | |

**After saving:** open the receipt and use **«تخصیص به صورتحساب‌ها»** to allocate it to one or more invoices. Unallocated money is shown as prepayment.

## 19. Budget — بودجه

| Field | English | Status | Notes |
|---|---|---|---|
| دسته هزینه | Cost category | ✅ Required | |
| ارز | Currency | — | |
| مبلغ مصوب | Approved amount | ⭐ Recommended | |
| دوره | Period | — | |
| نسخه | Version | — | |

## 20. Cost Commitments — تعهدات هزینه

Approved costs not yet paid.

| Field | English | Status | Notes |
|---|---|---|---|
| شرح | Description | ✅ Required | |
| دسته | Category | — | |
| ارز | Currency | ⭐ Recommended | |
| مبلغ | Amount | ✅ Required | |
| موعد | Due date | ⭐ Recommended | Dashboard warns 14 days ahead. |
| مرجع | Reference | — | |
| تأییدکننده | Approved by | — | |

**Action:** «تبدیل به هزینه» (Convert to expense) — the amount is then not counted twice.

## 21. Expenses — هزینه‌ها

| Field | English | Status | Notes / options |
|---|---|---|---|
| شرح | Description | ✅ Required | |
| دسته | Category | — | |
| ارز | Currency | ⭐ Recommended | |
| مبلغ | Amount | ✅ Required | Locked once status is تأییدشده. |
| تاریخ | Date | ⭐ Recommended | |
| ذی‌نفع | Payee | — | |
| مدرک | Evidence | ⭐ Recommended | |
| تأییدکننده | Approved by | ⚠️ Conditional | **Required when status = تأییدشده.** |
| وضعیت | Status | — | ثبت‌شده · تأییدشده |
| هزینه پیش‌فروش | Pre-sale cost | — | Checkbox. |
| هزینه پیمانکار | Contractor cost | — | Checkbox. |

## 22. Payments (money out) — پرداخت‌ها

| Field | English | Status | Notes |
|---|---|---|---|
| شرح | Description | ✅ Required | |
| ارز | Currency | ⭐ Recommended | |
| مبلغ | Amount | ✅ Required | Must be greater than zero. Locked after saving. |
| تاریخ | Date | ⭐ Recommended | |
| حساب | Account | — | |
| مدرک | Evidence | ✅ Required | |
| تأییدکننده | Approved by | ✅ Required | |

**After saving:** allocate the payment to an expense or commitment.

---

# Part F — Support, Renewals & Documents

Menu: **پشتیبانی و تمدیدها** (or project tab **پشتیبانی**).

## 23. Support Tickets — تیکت‌های پشتیبانی

| Field | English | Status | Notes / options |
|---|---|---|---|
| عنوان | Title | ✅ Required | |
| شدت | Severity | ⭐ Recommended | بحرانی · بالا · متوسط · پایین |
| وضعیت | Status | ⭐ Recommended | باز · در حال رسیدگی · منتظر مشتری · حل‌شده · بسته |
| مسئول | Owner | ⭐ Recommended | |
| موعد پاسخ | Response due | ⭐ Recommended | |
| هدف رفع | Resolution target | — | |
| شرح | Description | — | |
| توقف ساعت خدمت و دلیل | SLA clock stop and reason | — | |
| نتیجه | Result | — | |
| تأیید خاتمه توسط | Closure approved by | — | |

## 24. Renewals — تمدیدها

Support contracts, hosting, services, licenses.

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

## 25. Documents — اسناد و دانش اجرایی

Menu: **اسناد و دانش اجرایی** (or project tab **اسناد**). Drag files from Finder onto the app and choose the project. Each document can have several versions. Max 1 GB per file; installer/executable files are not accepted.

| Field | English | Status | Notes / options |
|---|---|---|---|
| عنوان | Title | ✅ Required | |
| دسته | Category | ⭐ Recommended | بسته شناخت · صورت‌جلسه · قرارداد و مالی · مستندات فنی · خروجی تحویلی · آموزش · دانش اجرایی / درس‌آموخته · سایر |
| سطح محرمانگی | Confidentiality level | ⭐ Recommended | عادی · داخلی · محرمانه |
| شرح / یادداشت | Description / notes | — | |

---

## Quick reference — the minimum to fill

| Form | Must fill |
|---|---|
| Settings | Your name |
| Client | Organization name |
| Project | Project title |
| Every form inside a project | **Project** + the item below |
| Problem | Problem description |
| Requirement | Management question |
| Fit with core | Client need |
| Demo | Scenario |
| Deliverable | Title (+ accepted-by person when accepted) |
| Task | Title |
| Meeting | Subject |
| Decision | Subject |
| Approval | Subject (+ approver when approved/rejected) |
| Change request | Description (+ approved decision to mark it approved) |
| Risk / Blocker | Type + description |
| Test | Title |
| Contract | Title |
| Billing step | Milestone |
| Invoice | Number + amount |
| Receipt | Description + amount |
| Budget | Cost category |
| Commitment | Description + amount |
| Expense | Description + amount (+ approver when approved) |
| Payment | Description + amount + evidence + approver |
| Support ticket | Title |
| Renewal | Title |
| Document | Title |

**To keep the dashboard useful**, please also always fill: **owner/manager**, **status**, **due date**, and **next action** wherever they appear.

## Actions that ask for a reason

| Action | Where | What you must enter |
|---|---|---|
| Archive (بایگانی) | Any record | Reason |
| Void (ابطال) | Invoices, receipts, payments, expenses, commitments | Reason |
| Change a baseline due date (موعد مبنا) | Tasks, deliverables | Reason |
| Skip a stage gate (عبور از مرحله) | Project page | Reason + name of authorizing person |
| Revise an approved decision | Decisions | New version (old one is kept) |
