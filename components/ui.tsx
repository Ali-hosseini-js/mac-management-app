"use client";
import React, { useEffect, useId, useRef, useState } from "react";
import { X, AlertTriangle, CheckCircle2, Info, CircleDashed, CircleDot, Circle } from "lucide-react";
import { useStore } from "./store";

export function Button({
  variant = "default",
  size,
  className = "",
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "primary" | "ghost" | "danger"; size?: "sm" }) {
  return <button type="button" className={`btn btn-${variant} ${size === "sm" ? "btn-sm" : ""} ${className}`} {...p} />;
}

/* -------- وضعیت‌ها: رنگ + متن + شکل (نه فقط رنگ) -------- */
const TONE: Record<string, "ok" | "warn" | "bad" | "muted" | "info" | "accent"> = {
  خوب: "ok",
  "نیازمند توجه": "warn",
  بحرانی: "bad",
  نامعلوم: "muted",
  فعال: "ok",
  "منتظر مشتری": "warn",
  "منتظر تیم": "info",
  متوقف: "bad",
  لغوشده: "muted",
  مختومه: "muted",
  "آماده‌سازی": "muted",
  "آماده اجرا": "info",
  "در حال انجام": "accent",
  مسدود: "bad",
  "در بررسی": "warn",
  "انجام‌شده": "ok",
  "درخواست‌شده": "warn",
  تأیید: "ok",
  رد: "bad",
  "نیازمند اصلاح": "warn",
  "پس‌گرفته‌شده": "muted",
  پیشنهاد: "info",
  مصوب: "ok",
  "جایگزین‌شده": "muted",
  "ابطال‌شده": "muted",
  "صادرشده": "accent",
  "ارسال‌شده": "accent",
  "پیش‌نویس": "muted",
  "تأییدشده": "ok",
  "ثبت‌شده": "info",
  باز: "warn",
  "تبدیل‌شده به هزینه": "muted",
  "پذیرفته‌شده توسط مشتری": "ok",
  "در انتظار پذیرش": "warn",
  "پذیرفته‌نشده": "muted",
  "ردشده": "bad",
  "انجام‌شده توسط تیم": "info",
  "آماده بررسی": "warn",
  موفق: "ok",
  ناموفق: "bad",
  "اجرا نشده": "muted",
  "موفق پس از اصلاح": "ok",
  فرضیه: "warn",
  "تصمیم مصوب": "ok",
  "اجرای واقعی": "accent",
  "پذیرفته‌شده": "ok",
  "آماده بررسی مطالبه": "warn",
  "صورتحساب شده": "ok",
  "در انتظار شرط": "muted",
  "در حال رسیدگی": "accent",
  "حل‌شده": "ok",
  بسته: "muted",
  "تعیین‌نشده": "muted",
  ادامه: "ok",
  اصلاح: "warn",
  توقف: "bad",
  "امضاشده": "ok",
  "در بررسی ": "warn",
  مانع: "bad",
  ریسک: "warn",
  بالا: "bad",
  متوسط: "warn",
  پایین: "muted",
};

export function toneOf(v?: string) {
  return (v && TONE[v]) || "muted";
}

export function Badge({ value, tone, title }: { value?: string | null; tone?: string; title?: string }) {
  const v = value || "تعیین‌نشده";
  const t = tone || toneOf(v);
  const Icon = t === "ok" ? CheckCircle2 : t === "bad" ? AlertTriangle : t === "warn" ? CircleDot : t === "muted" ? CircleDashed : Circle;
  return (
    <span className={`badge tone-${t}`} title={title}>
      <Icon size={12} aria-hidden />
      {v}
    </span>
  );
}

export function Empty({ title, text, action }: { title?: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="empty">
      {title && <strong>{title}</strong>}
      <p>{text}</p>
      {action}
    </div>
  );
}

export function Unset({ text = "تعیین‌نشده" }: { text?: string }) {
  return <span className="unset">{text}</span>;
}

/* -------- پنجره‌ها -------- */
export function Modal({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>("input,select,textarea,button:not(.icon-close)");
    first?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" ref={ref}>
        <header className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn icon-close" onClick={onClose} aria-label="بستن">
            <X size={18} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>
  );
}

export function Drawer({
  title,
  subtitle,
  onClose,
  children,
  footer,
  actions,
  autoFocus,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  actions?: React.ReactNode;
  autoFocus?: boolean;
}) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!autoFocus) return;
    const el = body.current?.querySelector<HTMLElement>("input:not([disabled]),select:not([disabled]),textarea:not([disabled])");
    el?.focus();
  }, [autoFocus]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector(".overlay")) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="drawer-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-modal="true">
        <header className="drawer-head">
          <div className="drawer-title">
            <h2>{title}</h2>
            {subtitle && <div className="drawer-sub">{subtitle}</div>}
          </div>
          <div className="drawer-actions">
            {actions}
            <button className="icon-btn" onClick={onClose} aria-label="بستن">
              <X size={18} />
            </button>
          </div>
        </header>
        <div className="drawer-body" ref={body}>
          {children}
        </div>
        {footer && <footer className="drawer-foot">{footer}</footer>}
      </aside>
    </div>
  );
}

/** پرسش تأیید با دلیل اجباری (برای بایگانی، ابطال، تغییر مبنا و ...) */
export function ReasonDialog({
  title,
  message,
  label = "دلیل",
  confirmText = "تأیید",
  danger,
  onConfirm,
  onClose,
  extra,
}: {
  title: string;
  message?: React.ReactNode;
  label?: string;
  confirmText?: string;
  danger?: boolean;
  onConfirm: (reason: string) => Promise<boolean | void> | void;
  onClose: () => void;
  extra?: React.ReactNode;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const id = useId();
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button
            variant={danger ? "danger" : "primary"}
            disabled={!reason.trim() || busy}
            onClick={async () => {
              setBusy(true);
              const ok = await onConfirm(reason.trim());
              setBusy(false);
              if (ok !== false) onClose();
            }}
          >
            {busy ? "در حال ذخیره…" : confirmText}
          </Button>
        </>
      }
    >
      {message && <div className="muted-block">{message}</div>}
      {extra}
      <div className="field full">
        <label htmlFor={id}>
          {label} <span className="req">*</span>
        </label>
        <textarea id={id} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
    </Modal>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { key: T; label: string; count?: number }[];
  value: T;
  onChange: (k: T) => void;
}) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.key}
          role="tab"
          aria-selected={value === t.key}
          className={`tab ${value === t.key ? "active" : ""}`}
          onClick={() => onChange(t.key)}
        >
          {t.label}
          {t.count !== undefined && t.count > 0 && <span className="tab-count">{t.count.toLocaleString("fa-IR")}</span>}
        </button>
      ))}
    </div>
  );
}

export function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          {t.kind === "ok" ? <CheckCircle2 size={16} /> : t.kind === "error" ? <AlertTriangle size={16} /> : <Info size={16} />}
          <span>{t.text}</span>
          {t.action && (
            <button
              className="toast-action"
              onClick={() => {
                dismissToast(t.id);
                t.action!.onClick();
              }}
            >
              {t.action.label}
            </button>
          )}
          <button className="icon-btn" onClick={() => dismissToast(t.id)} aria-label="بستن">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function Card({
  title,
  icon,
  children,
  action,
  className = "",
}: {
  title?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <header className="card-head">
          <h3>
            {icon}
            {title}
          </h3>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageHead({ title, desc, actions }: { title: string; desc?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {desc && <p className="page-desc">{desc}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}
