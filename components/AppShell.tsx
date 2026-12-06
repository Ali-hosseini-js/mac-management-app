"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Gauge,
  Target,
  FolderKanban,
  CalendarCheck,
  Users,
  Wallet,
  Inbox,
  BarChart3,
  Settings,
  Search,
  Plus,
  HelpCircle,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  WifiOff,
  Upload,
  Menu,
  Zap,
} from "lucide-react";
import { useStore } from "./store";
import { RecordView } from "./RecordView";
import { RecordForm } from "./RecordForm";
import { Modal, Toasts } from "./ui";
import { ENTITIES, type CollectionKey } from "@/lib/schema";
import { search } from "@/lib/analytics";
import { fmtDateTime, faDigits } from "@/lib/format";
import { CAPTURE_EVENT, CaptureModal } from "./Capture";
import { syncLifecycles } from "./inputs";

/** هشت نمای اصلی؛ تنظیمات جدا در پایین */
export const NAV = [
  { href: "/", label: "اتاق فرمان", icon: Gauge, key: "1" },
  { href: "/strategy", label: "اهداف و استراتژی", icon: Target, key: "2" },
  { href: "/portfolio", label: "طرح‌ها و پروژه‌ها", icon: FolderKanban, key: "3" },
  { href: "/day", label: "برنامه روزانه من", icon: CalendarCheck, key: "4" },
  { href: "/people", label: "تیم و ارتباطات", icon: Users, key: "5" },
  { href: "/finance", label: "مالی و قراردادها", icon: Wallet, key: "6" },
  { href: "/inbox", label: "مرکز دریافت اطلاعات", icon: Inbox, key: "7" },
  { href: "/intelligence", label: "هوش مدیریتی و گزارش‌ها", icon: BarChart3, key: "8" },
];
export const NAV_FOOT = [{ href: "/settings", label: "تنظیمات", icon: Settings }];

const NEW_ITEMS: CollectionKey[] = ["actions", "projects", "objectives", "events", "decisions", "milestones", "risks", "organizations", "contacts", "expenses", "invoices", "receipts"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { db, loadError, demo, run, settings } = useStore();
  const path = usePathname();
  const router = useRouter();
  const [help, setHelp] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [capture, setCapture] = useState<{ files?: File[]; text?: string; projectId?: string } | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  syncLifecycles(settings?.lifecycles);

  useEffect(() => {
    const desktop = !!(window as unknown as { vetbi?: unknown }).vetbi;
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production" && !desktop) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    const onCap = (e: Event) => setCapture((e as CustomEvent).detail || {});
    window.addEventListener(CAPTURE_EVENT, onCap);
    return () => window.removeEventListener(CAPTURE_EVENT, onCap);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCapture({});
        return;
      }
      const t = e.target as HTMLElement;
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.isContentEditable;
      if (typing || e.metaKey || e.ctrlKey || e.altKey || document.querySelector(".modal, .drawer")) return;
      if (e.key === "?") {
        e.preventDefault();
        setHelp(true);
      } else if (e.key === "/") {
        e.preventDefault();
        document.getElementById("global-search")?.focus();
      } else if (e.key === "n" || e.key === "ن") {
        e.preventDefault();
        setCapture({});
      } else {
        const n = NAV.find((x) => x.key === e.key);
        if (n) router.push(n.href);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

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
        // ناحیه‌های رها کردن اختصاصی (مثل نسخه فایل منبع) خودشان رسیدگی می‌کنند
        if ((e.target as HTMLElement).closest(".dropzone-inline")) return;
        e.preventDefault();
        setCapture({ files: [...e.dataTransfer.files] });
      }}
    >
      <aside className={`sidebar ${navOpen ? "open" : ""}`}>
        <div className="brand">
          <Image src="/icons/icon-64.png" alt="" width={36} height={36} />
          <div>
            <strong>SNP</strong>
            <span>سیستم‌عامل مدیریتی</span>
          </div>
        </div>
        <nav aria-label="منوی اصلی">
          {NAV.map((n) => {
            const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
            const Icon = n.icon;
            return (
              <Link key={n.href} href={n.href} className={`nav-item ${active ? "active" : ""}`} aria-current={active ? "page" : undefined} title={`کلید ${faDigits(n.key)}`}>
                <Icon size={18} />
                <span>{n.label}</span>
                <NavCount href={n.href} />
              </Link>
            );
          })}
        </nav>
        <nav className="nav-foot" aria-label="تنظیمات">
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
          <button className="btn btn-primary btn-sm capture-btn" onClick={() => setCapture({})} title="ثبت سریع (کلید N یا ⌘K)" data-testid="open-capture">
            <Zap size={15} /> ثبت سریع
          </button>
          <NewMenu />
          <span className="spacer" />
          <SaveStatus />
          <button className="icon-btn" aria-label="راهنما (کلید ?)" title="راهنما (کلید ?)" onClick={() => setHelp(true)}>
            <HelpCircle size={19} />
          </button>
          <Link href="/settings" className="user-chip" title="تنظیمات">
            <span className="avatar">{(settings?.userName || "؟").slice(0, 1)}</span>
            <span className="hide-mobile">{settings?.userName || "…"}</span>
          </Link>
        </header>
        {demo && (
          <div className="demo-banner" role="note">
            <strong>نمونه نمایشی.</strong> این داده‌ها ساختگی‌اند، با برچسب demo جدا نگهداری می‌شوند و در محاسبات و گزارش‌های واقعی وارد نمی‌شوند.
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
      {db && capture && <CaptureModal initial={capture} onClose={() => setCapture(null)} />}
      <Toasts />
      {help && <HelpModal onClose={() => setHelp(false)} />}
      {dragging && (
        <div className="drop-overlay" aria-hidden>
          <Upload size={40} />
          <p>رها کنید تا محتوای فایل خوانده و برای بازبینی پیشنهاد شود (MD، TXT، DOCX، PDF، خروجی تلگرام)</p>
        </div>
      )}
    </div>
  );
}

/** شمار موارد نیازمند توجه کنار منو (از رکوردها، نه ورود دستی) */
function NavCount({ href }: { href: string }) {
  const { recs } = useStore();
  const n = useMemo(() => {
    if (href === "/inbox") return 0;
    if (href === "/day") {
      const today = new Date().toISOString().slice(0, 10);
      return recs("actions").filter((a) => ["باز", "در حال انجام", "گزارش انجام"].includes(a.status) && a.due && a.due <= today).length;
    }
    return 0;
  }, [href, recs]);
  return n ? <span className="nav-count">{faDigits(n)}</span> : null;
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
  const { db, openRecord } = useStore();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const results = useMemo(() => (db ? search(db, q) : []), [db, q]);
  const go = (r: (typeof results)[number]) => {
    setOpen(false);
    setQ("");
    if (r.collection === "projects") router.push(`/portfolio/${r.rec.id}`);
    else openRecord(r.collection, r.rec.id);
  };
  return (
    <div className="global-search">
      <Search size={16} />
      <input
        id="global-search"
        value={q}
        placeholder="جست‌وجو در همه سوابق… (کلید /)"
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
            <button key={r.collection + r.rec.id} className={`search-item ${i === idx ? "on" : ""}`} onMouseDown={() => go(r)} role="option" aria-selected={i === idx}>
              <span className="tag">{ENTITIES[r.collection].single}</span>
              <span className="grow">{r.title.slice(0, 90)}</span>
              {r.rec.archived && <span className="muted small">بایگانی</span>}
              <span className="muted small mono">{r.rec.id}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function NewMenu() {
  const { openForm } = useStore();
  const [open, setOpen] = useState(false);
  return (
    <div className="menu-wrap">
      <button className="btn btn-sm" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu">
        <Plus size={15} /> جدید
      </button>
      {open && (
        <>
          <div className="menu-scrim" onClick={() => setOpen(false)} />
          <div className="menu" role="menu">
            {NEW_ITEMS.map((c) => (
              <button
                key={c}
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  openForm({ collection: c, quick: true });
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

function HelpModal({ onClose }: { onClose: () => void }) {
  const keys: [string, string][] = [
    ["N یا ⌘K", "ثبت سریع (یک جمله، متن یا فایل)"],
    ["/", "جست‌وجوی سراسری"],
    ["۱ تا ۸", "رفتن به نماهای اصلی"],
    ["Enter (در ثبت سریع)", "تحلیل و پیش‌نمایش"],
    ["⌘ Enter (در ثبت سریع)", "ثبت مستقیم به‌عنوان اقدام"],
    ["⌘ Enter (در فرم)", "ذخیره"],
    ["?", "همین راهنما"],
  ];
  return (
    <Modal title="راهنمای سریع" onClose={onClose}>
      <table className="table">
        <tbody>
          {keys.map(([k, v]) => (
            <tr key={k}>
              <td>
                <kbd>{k}</kbd>
              </td>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">
        اصل کار: فقط یک بار وارد کنید. یک جمله یا گزارش کافی است؛ SNP پیشنهاد می‌دهد و شما تأیید می‌کنید. مقدار نامعلوم «نامعلوم» می‌ماند و چیزی حدس زده نمی‌شود. راهنمای کامل: پوشه docs در برنامه، «راهنمای مدیرعامل».
      </p>
    </Modal>
  );
}
