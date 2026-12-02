"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  ListChecks,
  Users,
  Wallet,
  FileStack,
  BarChart3,
  Settings,
  Search,
  Plus,
  Bell,
  HelpCircle,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  WifiOff,
  Upload,
  Menu,
  UserCheck,
} from "lucide-react";
import { useStore } from "./store";
import { RecordView } from "./RecordView";
import { RecordForm, lastProject } from "./RecordForm";
import { Badge, Button, Modal, Toasts } from "./ui";
import { ENTITIES, COLLECTIONS, type CollectionKey } from "@/lib/schema";
import { computeAlerts } from "@/lib/alerts";
import { fmtDateTime, faDigits } from "@/lib/format";
import { todayIso } from "@/lib/jalali";
import { recTitle } from "./inputs";

// مرحله ۵: هفت مقصد اصلی؛ گزارش و تنظیمات در گروه پایین. مسیرهای قدیمی (/clients، /support) همچنان باز می‌شوند.
export const NAV = [
  { href: "/", label: "اتاق فرمان من", icon: LayoutDashboard },
  { href: "/my", label: "کارهای من", icon: UserCheck },
  { href: "/projects", label: "پروژه‌ها و فرصت‌ها", icon: FolderKanban, also: ["/clients"] },
  { href: "/tasks", label: "کارها و موانع", icon: ListChecks },
  { href: "/meetings", label: "جلسات و تصمیم‌ها", icon: Users },
  { href: "/finance", label: "مالی و تمدیدها", icon: Wallet },
  { href: "/documents", label: "اسناد", icon: FileStack },
];
export const NAV_FOOT = [
  { href: "/reports", label: "گزارش‌ها", icon: BarChart3 },
  { href: "/settings", label: "تنظیمات و سوابق", icon: Settings },
];

const QUICK: CollectionKey[] = ["tasks", "meetings", "problems", "decisions", "approvals", "risks", "expenses", "clients", "projects", "tickets"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { db, loadError, demo, run, settings } = useStore();
  const path = usePathname();
  const [help, setHelp] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [drop, setDrop] = useState<File[] | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);

  useEffect(() => {
    const desktop = !!(window as unknown as { vetbi?: unknown }).vetbi;
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production" && !desktop) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.isContentEditable;
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "?" || (e.key === "/" && e.shiftKey)) {
        e.preventDefault();
        setHelp(true);
      } else if (e.key === "/") {
        e.preventDefault();
        document.getElementById("global-search")?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => setNavOpen(false), [path]);

  return (
    <div
      className={`shell ${demo ? "is-demo" : ""}`}
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (!dragDepth.current) setDragging(false);
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        dragDepth.current = 0;
        setDragging(false);
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        setDrop([...e.dataTransfer.files]);
      }}
    >
      <aside className={`sidebar ${navOpen ? "open" : ""}`}>
        <div className="brand">
          <Image src="/icons/icon-64.png" alt="" width={36} height={36} />
          <div>
            <strong>SNP</strong>
            <span>مدیریت داخلی پروژه‌ها</span>
          </div>
        </div>
        <nav aria-label="منوی اصلی">
          {NAV.map((n) => {
            const active = n.href === "/" ? path === "/" : path.startsWith(n.href) || !!n.also?.some((a) => path.startsWith(a));
            const Icon = n.icon;
            return (
              <Link key={n.href} href={n.href} className={`nav-item ${active ? "active" : ""}`} aria-current={active ? "page" : undefined}>
                <Icon size={18} />
                <span>{n.label}</span>
              </Link>
            );
          })}
        </nav>
        <nav className="nav-foot" aria-label="گزارش و تنظیمات">
          {NAV_FOOT.map((n) => {
            const active = path.startsWith(n.href);
            const Icon = n.icon;
            return (
              <Link key={n.href} href={n.href} className={`nav-item small ${active ? "active" : ""}`} aria-current={active ? "page" : undefined}>
                <Icon size={16} />
                <span>{n.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <button
            className={`mode-toggle ${demo ? "demo" : ""}`}
            onClick={() => run({ type: "settings", patch: { mode: demo ? "real" : "demo" } }, { okText: demo ? "حالت داده واقعی" : "حالت نمونه نمایشی" })}
            disabled={!db}
          >
            <span className="dot" />
            {demo ? "نمونه نمایشی — بازگشت به داده واقعی" : "داده واقعی — دیدن نمونه نمایشی"}
          </button>
        </div>
      </aside>
      {navOpen && <div className="nav-scrim" onClick={() => setNavOpen(false)} />}

      <div className="main">
        <header className="topbar">
          <button className="icon-btn only-mobile" aria-label="منو" onClick={() => setNavOpen(true)}>
            <Menu size={20} />
          </button>
          <GlobalSearch />
          <QuickAdd />
          <span className="spacer" />
          <SaveStatus />
          <Notifications />
          <button className="icon-btn" aria-label="راهنما (کلید ?)" title="راهنما (کلید ?)" onClick={() => setHelp(true)}>
            <HelpCircle size={19} />
          </button>
          <Link href="/settings" className="user-chip" title="تنظیمات کاربر">
            <span className="avatar">{(settings?.userName || "؟").slice(0, 1)}</span>
            <span className="hide-mobile">{settings?.userName || "…"}</span>
          </Link>
        </header>
        {demo && (
          <div className="demo-banner" role="note">
            <strong>نمونه نمایشی.</strong> این داده‌ها ساختگی یا تأییدنشده‌اند، با برچسب demo جدا نگهداری می‌شوند و در محاسبات و گزارش‌های واقعی وارد نمی‌شوند.
          </div>
        )}
        {loadError && (
          <div className="offline-banner" role="alert">
            <WifiOff size={16} /> {loadError}
          </div>
        )}
        <main className="content" id="content">
          {db ? children : !loadError && <div className="loading">در حال بارگذاری…</div>}
        </main>
      </div>

      {db && <RecordView />}
      {db && <RecordForm />}
      <Toasts />
      {help && <HelpModal onClose={() => setHelp(false)} />}
      {dragging && (
        <div className="drop-overlay" aria-hidden>
          <Upload size={40} />
          <p>فایل‌ها را رها کنید تا روی همین لپ‌تاپ در پوشه پروژه ذخیره شوند</p>
        </div>
      )}
      {drop && <DropDialog files={drop} onClose={() => setDrop(null)} />}
    </div>
  );
}

function SaveStatus() {
  const { saveState, lastSavedAt, db } = useStore();
  if (saveState === "saving")
    return (
      <span className="save-status saving" role="status">
        <Loader2 size={15} className="spin" /> در حال ذخیره…
      </span>
    );
  if (saveState === "error")
    return (
      <span className="save-status error" role="status">
        <AlertTriangle size={15} /> آخرین تغییر ذخیره نشد
      </span>
    );
  if (saveState === "offline")
    return (
      <span className="save-status error" role="status">
        <WifiOff size={15} /> سرور محلی در دسترس نیست
      </span>
    );
  return (
    <span className="save-status ok" role="status" title={db ? `نسخه داده ${db.rev}` : ""}>
      <CheckCircle2 size={15} /> {lastSavedAt ? `ذخیره شد · ${fmtDateTime(lastSavedAt).split(" ساعت ")[1]}` : "همه تغییرات روی دیسک است"}
    </span>
  );
}

function GlobalSearch() {
  const { db, demo, openRecord } = useStore();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!db || t.length < 2) return [];
    const out: { c: CollectionKey; id: string; title: string; projectId?: string }[] = [];
    for (const c of COLLECTIONS) {
      for (const r of db.data[c]) {
        if (r.demo !== demo || r.archived) continue;
        const hay = [r.id, ...Object.values(r).filter((v) => typeof v === "string")].join(" ").toLowerCase();
        if (hay.includes(t)) out.push({ c, id: r.id, title: recTitle(c, r), projectId: r.projectId });
        if (out.length > 40) break;
      }
    }
    return out;
  }, [db, demo, q]);
  const go = (r: (typeof results)[number]) => {
    setOpen(false);
    setQ("");
    if (r.c === "projects") router.push(`/projects/${r.id}`);
    else openRecord(r.c, r.id);
  };
  return (
    <div className="global-search">
      <Search size={16} />
      <input
        id="global-search"
        value={q}
        placeholder="جست‌وجوی سراسری… (کلید /)"
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setIdx(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") setIdx((i) => Math.min(i + 1, results.length - 1));
          if (e.key === "ArrowUp") setIdx((i) => Math.max(i - 1, 0));
          if (e.key === "Enter" && results[idx]) go(results[idx]);
          if (e.key === "Escape") (e.target as HTMLInputElement).blur();
        }}
        aria-label="جست‌وجوی سراسری"
      />
      {open && q.trim().length >= 2 && (
        <div className="search-pop" role="listbox">
          {results.length === 0 && <div className="muted small pad">نتیجه‌ای پیدا نشد.</div>}
          {results.map((r, i) => (
            <button key={r.c + r.id} className={`search-item ${i === idx ? "on" : ""}`} onMouseDown={() => go(r)} role="option" aria-selected={i === idx}>
              <span className="tag">{ENTITIES[r.c].single}</span>
              <span className="mono">{r.id}</span>
              <span className="grow">{r.title}</span>
              {r.projectId && <span className="muted small mono">{r.projectId}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function QuickAdd() {
  const { openForm, get, demo } = useStore();
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const projectId = path.startsWith("/projects/") ? decodeURIComponent(path.split("/")[2]) : undefined;
  return (
    <div className="menu-wrap">
      <Button variant="primary" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Plus size={15} /> ثبت سریع
      </Button>
      {open && (
        <>
          <div className="menu-scrim" onClick={() => setOpen(false)} />
          <div className="menu" role="menu">
            {QUICK.map((c) => (
              <button
                key={c}
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  const initial: Record<string, string> = {};
                  if (ENTITIES[c].project && !projectId) {
                    // پیش‌فرض: آخرین پروژه استفاده‌شده، اگر هنوز فعال است (قابل تغییر)
                    const last = get("projects", lastProject());
                    if (last && !last.archived && last.demo === demo) initial.projectId = last.id;
                  }
                  if (c === "meetings") initial.date = todayIso();
                  openForm({ collection: c, projectId: ENTITIES[c].project ? projectId : undefined, initial, quick: true });
                }}
              >
                {ENTITIES[c].single}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Notifications() {
  const { db, demo, openRecord } = useStore();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const a = useMemo(() => (db ? computeAlerts(db, demo) : null), [db, demo]);
  if (!a) return null;
  const items = [
    ...a.overdue.map((x) => ({ ...x, kind: "کار عقب‌افتاده" })),
    ...a.blockers.map((x) => ({ ...x, kind: "مانع باز" })),
    ...a.receivables.map((x) => ({ ...x, kind: "مطالبه سررسیدگذشته" })),
    ...a.decisions.map((x) => ({ ...x, kind: "نیازمند تصمیم" })),
    ...a.today.map((x) => ({ ...x, kind: "موعد امروز" })),
    ...a.upcoming.map((x) => ({ ...x, kind: x.note || "نزدیک" })),
  ];
  return (
    <div className="menu-wrap">
      <button className="icon-btn bell" aria-label={`اعلان‌ها: ${items.length}`} onClick={() => setOpen((o) => !o)}>
        <Bell size={19} />
        {items.length > 0 && <span className="bell-count">{faDigits(items.length > 99 ? "99+" : items.length)}</span>}
      </button>
      {open && (
        <>
          <div className="menu-scrim" onClick={() => setOpen(false)} />
          <div className="menu notif" role="menu">
            <div className="menu-title">اعلان‌ها (محاسبه‌شده از داده ثبت‌شده)</div>
            {items.length === 0 && <div className="muted small pad">مورد فوری وجود ندارد.</div>}
            {items.slice(0, 30).map((x, i) => (
              <button
                key={i}
                onClick={() => {
                  setOpen(false);
                  if (x.collection === "projects") router.push(`/projects/${x.rec.id}`);
                  else openRecord(x.collection as CollectionKey, x.rec.id);
                }}
              >
                <Badge value={x.kind} tone={x.kind.includes("عقب") || x.kind.includes("سررسید") || x.kind.includes("مانع") ? "bad" : "warn"} />
                <span className="grow">{recTitle(x.collection as CollectionKey, x.rec)}</span>
                <span className="mono small">{x.rec.id}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function DropDialog({ files, onClose }: { files: File[]; onClose: () => void }) {
  const { recs, upload, toast, openRecord } = useStore();
  const path = usePathname();
  const current = path.startsWith("/projects/") ? decodeURIComponent(path.split("/")[2]) : "";
  const [projectId, setProjectId] = useState(current);
  const [category, setCategory] = useState("سایر");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const cats = ENTITIES.documents.fields.find((f) => f.key === "category")!.options!;
  return (
    <Modal
      title={`ذخیره ${faDigits(files.length)} فایل در پروژه`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button
            variant="primary"
            disabled={!projectId || busy}
            onClick={async () => {
              setBusy(true);
              let last = "";
              for (const f of files) {
                const res = await upload(f, { projectId, category });
                if (res.ok) {
                  setDone((d) => [...d, f.name]);
                  last = res.records?.find((r) => r.collection === "documents")?.record.id || last;
                } else toast(res.code === "duplicate" ? "info" : "error", `${f.name}: ${res.error}`);
              }
              setBusy(false);
              if (last) {
                toast("ok", "فایل‌ها روی دیسک ذخیره شدند");
                onClose();
                if (files.length === 1) openRecord("documents", last);
              }
            }}
          >
            {busy ? "در حال ذخیره…" : "ذخیره"}
          </Button>
        </>
      }
    >
      <ul className="file-list">
        {files.map((f) => (
          <li key={f.name}>
            {done.includes(f.name) ? <CheckCircle2 size={14} /> : <Upload size={14} />} {f.name}
          </li>
        ))}
      </ul>
      <div className="grid-form">
        <div className="field">
          <label htmlFor="dd-p">پروژه</label>
          <select id="dd-p" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">— انتخاب پروژه —</option>
            {recs("projects").map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} — {p.title}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="dd-c">دسته</label>
          <select id="dd-c" value={category} onChange={(e) => setCategory(e.target.value)}>
            {cats.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>
      <p className="muted small">فایل تکراری (با محتوای یکسان) در همان پروژه دوباره ذخیره نمی‌شود.</p>
    </Modal>
  );
}

function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="راهنمای کوتاه" onClose={onClose} wide>
      <div className="help">
        <h4>میان‌برها</h4>
        <ul>
          <li>
            <kbd>/</kbd> جست‌وجوی سراسری · <kbd>?</kbd> همین راهنما · <kbd>Esc</kbd> بستن پنجره · <kbd>⌘ Enter</kbd> ذخیره فرم
          </li>
        </ul>
        <h4>فایل‌ها</h4>
        <ul>
          <li>فایل را از Finder روی هر جای برنامه بکشید تا در پوشه همان پروژه روی لپ‌تاپ ذخیره شود.</li>
          <li>برای بردن فایل به برنامه دیگر (Finder، ایمیل، تلگرام، Word)، ردیف فایل را بگیرید و بیرون بکشید.</li>
          <li>دکمه «نمایش در Finder» فایل اصلی را روی دیسک نشان می‌دهد.</li>
        </ul>
        <h4>اصول ثبت</h4>
        <ul>
          <li>هیچ موعد، مسئول، مبلغ یا وضعیتی حدس زده نمی‌شود؛ مقدار نامعلوم «تعیین‌نشده» می‌ماند.</li>
          <li>پیشنهاد، فرضیه، تصمیم مصوب، اجرای واقعی و پذیرش، پنج وضعیت متفاوت‌اند.</li>
          <li>رکوردها حذف نمی‌شوند؛ بایگانی یا (در مالی) ابطال می‌شوند و تاریخچه قبل/بعد هر تغییر می‌ماند.</li>
          <li>موعد مبنا با تغییر موعد جاری پاک نمی‌شود؛ تغییر مبنا دلیل می‌خواهد.</li>
          <li>«ذخیره شد» فقط پس از نوشتن واقعی روی دیسک نمایش داده می‌شود.</li>
          <li>حالت «نمونه نمایشی» داده جدا دارد و در محاسبات واقعی وارد نمی‌شود.</li>
        </ul>
      </div>
    </Modal>
  );
}
