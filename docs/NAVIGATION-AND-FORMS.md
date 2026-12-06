# Navigation and form inventory — before (SNP 1.1.1) and after (SNP 2.0)

## Navigation

| SNP 1.1.1 (7 main + 2 footer) | SNP 2.0 (8 primary views + separate Settings) | Old route behaviour |
|---|---|---|
| اتاق فرمان من `/` | **۱ اتاق فرمان — Command Center** `/` | same route |
| — | **۲ اهداف و استراتژی — Strategy** `/strategy` | new |
| پروژه‌ها و فرصت‌ها `/projects` (+ `/clients`) | **۳ طرح‌ها و پروژه‌ها — Portfolio** `/portfolio`, `/portfolio/[id]` | `/projects*` redirects |
| کارهای من `/my`, کارها و موانع `/tasks` | **۴ برنامه روزانه من — My Day** `/day` | `/my`, `/tasks`, `/support` redirect |
| جلسات و تصمیم‌ها `/meetings` | **۵ تیم و ارتباطات — People** `/people` (meetings, orgs, contacts); decisions in Command Center and project tab | `/meetings`, `/clients` redirect |
| مالی و تمدیدها `/finance` | **۶ مالی و قراردادها — Finance** `/finance` | same route |
| اسناد `/documents` | **۷ مرکز دریافت اطلاعات — Inbox** `/inbox` (sources live here and in project «منابع و تاریخچه») | `/documents` redirects |
| گزارش‌ها `/reports` (footer) | **۸ هوش مدیریتی و گزارش‌ها — Intelligence** `/intelligence` | `/reports` redirects |
| تنظیمات و سوابق `/settings` (footer) | تنظیمات `/settings` (footer) | same route |

Global on every screen: quick capture (button, `N`, `⌘K`), drag-and-drop file import, global search (`/`), "+ جدید" menu, save status.

Project page tabs — before: 13 (خلاصه، شناخت و مسائل، نیازمندی‌ها، تطبیق با هسته، دمو، رودمپ و کارها، جلسات و تصمیم‌ها، داده و آزمون، قرارداد و تغییرات، مالی، اسناد، پشتیبانی، تاریخچه). After: 5 (نمای کلی، اقدام‌ها و نقاط عطف، تصمیم‌ها و ریسک‌ها، مالی — only shown as applicable، منابع و تاریخچه).

## Forms — keep / merge / hide / replace

Mandatory fields shown are those the server enforces.

| # | Legacy form (v1) | v1 mandatory | Decision | v2 form | v2 mandatory |
|---|---|---|---|---|---|
| F01 | مجموعه‌ها و فرصت‌ها | name (+ **project on almost all others**) | **Replace** → Organization + Contacts; next action → Action | سازمان / فرد | name |
| F02 | پروژه | title | **Keep, extend** (type, level, parent, objectives, confidential; client optional; manual health/next-action removed — derived) | پروژه | title |
| F03 | مسئله | description, project | **Hide** → archived advanced record (read-only) | سابقه فنی | — |
| F04 | نیازمندی و شاخص | question, project | **Hide** → advanced record; KPI formulas stay in technical folders | سابقه فنی | — |
| F05 | تطبیق با هسته | need, project | **Hide** → advanced record | سابقه فنی | — |
| F06 | دمو | scenario, project | **Hide** → advanced record | سابقه فنی | — |
| F07 | خروجی | title, project | **Replace** → Milestone (team status + acceptance merged into one status) | نقطه عطف | title, project |
| F08 | کار | title, project | **Replace** → Action (project optional, waiting-on, planned day, reported-done state) | اقدام | title |
| F09 | صورت‌جلسه | subject, project | **Merge** → Event (kind جلسه); event date ≠ capture date | رویداد | title |
| F10 | تصمیم | subject, project | **Keep** (kind تصمیم; needed-by date) | تصمیم | subject |
| F11 | تأیید | subject, project | **Merge** → Decision (kind تأیید) | تصمیم | subject |
| F12 | درخواست تغییر | description, project | **Merge** → Decision (kind تغییر دامنه; impact text) | تصمیم | subject |
| F13 | ریسک و مانع | kind, description, project | **Keep** (project optional; blocked actions) | ریسک / مانع | description |
| F14 | آزمون و پذیرش | title, project | **Hide** → advanced record linked to milestone (acceptance evidence on milestone) | سابقه فنی | — |
| F15 | قرارداد | title, project | **Keep** (counterparty, direction, end date; project optional) | قرارداد | title |
| F16 | برنامه مطالبه | milestone, project | **Keep** (linked to milestone) | مرحله مطالبه | title |
| F17 | صورتحساب | number, amount, project | **Keep** (counterparty) | صورتحساب | number, amount |
| F18 | دریافت | title, amount, project | **Keep** (project optional) | دریافت | title, amount |
| F19 | بودجه | category, project | **Keep** (company-level allowed) | بودجه | category |
| F20 | تعهد هزینه | title, amount, project | **Keep** | تعهد هزینه | title, amount |
| F21 | هزینه | title, amount, project | **Keep** (company-level allowed) | هزینه | title, amount |
| F22 | پرداخت | title, amount, evidence, approver, project | **Keep** | پرداخت | title, amount, evidence, approver |
| F23 | تیکت پشتیبانی | title, project | **Merge** → Action (kind پشتیبانی) | اقدام | title |
| F24 | تمدید | title, project | **Keep** (shown in Finance and Command Center) | تمدید | title |
| F25 | سند | title, project | **Replace** → Source (files, notes, pasted text, Telegram, ChatGPT, folder files; confidentiality) | منبع | title |
| — | Settings: team list | — | **Replace** → Contacts (isTeam) | فرد | name |
| — | Settings: name, Rial unit, self-approval policy | — | **Keep** | تنظیمات | name |
| new | — | — | Objective | هدف | title |
| new | — | — | Import batch (system, audit trail of proposals and confirmations) | — | — |

Net effect for the founder: mandatory input per routine record dropped from "title + project (+ form choice)" to "one sentence"; 25 forms → 12 user-facing record types, of which only *project* and *action* are needed day to day.
