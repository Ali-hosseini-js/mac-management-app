"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  JALALI_MONTHS,
  WEEKDAYS_SHORT,
  isoToJalali,
  jalaliMonthLength,
  jalaliToIso,
  jalaliWeekday,
  parseJalaliInput,
  todayIso,
} from "@/lib/jalali";
import { CURRENCIES, faDigits, fmtDate, fmtMoney, moneyToInput, parseMoneyInput, unitLabel, type Currency } from "@/lib/format";
import { COLLECTIONS, ENTITIES, type FieldDef } from "@/lib/schema";
import { useStore } from "./store";
import type { Rec } from "@/lib/types";

/* ---------------- تاریخ شمسی ---------------- */
export function JalaliDateInput({
  value,
  onChange,
  id,
  invalid,
}: {
  value?: string | null;
  onChange: (iso: string | null) => void;
  id?: string;
  invalid?: boolean;
}) {
  const [text, setText] = useState(value ? fmtDate(value) : "");
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const base = value || todayIso();
  const [view, setView] = useState(() => {
    const j = isoToJalali(base);
    return { jy: j.jy, jm: j.jm };
  });

  useEffect(() => {
    setText(value ? fmtDate(value) : "");
    setErr(false);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const commit = () => {
    if (!text.trim()) {
      setErr(false);
      onChange(null);
      return;
    }
    const iso = parseJalaliInput(text);
    if (!iso) {
      setErr(true);
      return;
    }
    setErr(false);
    onChange(iso);
  };

  const days = jalaliMonthLength(view.jy, view.jm);
  const firstWd = jalaliWeekday(jalaliToIso(view.jy, view.jm, 1));
  const today = todayIso();
  const cells: (number | null)[] = [...Array(firstWd).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const move = (d: number) =>
    setView((v) => {
      let m = v.jm + d;
      let y = v.jy;
      if (m < 1) {
        m = 12;
        y -= 1;
      }
      if (m > 12) {
        m = 1;
        y += 1;
      }
      return { jy: y, jm: m };
    });

  return (
    <div className="date-input" ref={wrap}>
      <div className={`input-with-btn ${err || invalid ? "invalid" : ""}`}>
        <input
          id={id}
          value={text}
          placeholder="۱۴۰۵/۰۸/۰۳"
          inputMode="numeric"
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            }
            if (e.key === "ArrowDown" && e.altKey) setOpen(true);
          }}
          aria-invalid={err}
          dir="rtl"
        />
        {value && (
          <button type="button" className="icon-btn" aria-label="پاک کردن تاریخ" onClick={() => onChange(null)}>
            <X size={14} />
          </button>
        )}
        <button
          type="button"
          className="icon-btn"
          aria-label="انتخاب از تقویم"
          onClick={() => {
            const j = isoToJalali(value || todayIso());
            setView({ jy: j.jy, jm: j.jm });
            setOpen((o) => !o);
          }}
        >
          <CalendarDays size={16} />
        </button>
      </div>
      {err && <div className="field-error">تاریخ را به شکل ۱۴۰۵/۰۸/۰۳ وارد کنید.</div>}
      {open && (
        <div className="cal-pop" role="dialog" aria-label="تقویم">
          <div className="cal-head">
            <button type="button" className="icon-btn" onClick={() => move(-1)} aria-label="ماه قبل">
              <ChevronRight size={16} />
            </button>
            <strong>
              {JALALI_MONTHS[view.jm - 1]} {faDigits(view.jy)}
            </strong>
            <button type="button" className="icon-btn" onClick={() => move(1)} aria-label="ماه بعد">
              <ChevronLeft size={16} />
            </button>
          </div>
          <div className="cal-grid">
            {WEEKDAYS_SHORT.map((w) => (
              <span key={w} className="cal-wd">
                {w}
              </span>
            ))}
            {cells.map((d, i) => {
              if (!d) return <span key={i} />;
              const iso = jalaliToIso(view.jy, view.jm, d);
              return (
                <button
                  type="button"
                  key={i}
                  className={`cal-day ${iso === value ? "sel" : ""} ${iso === today ? "today" : ""}`}
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                >
                  {faDigits(d)}
                </button>
              );
            })}
          </div>
          <div className="cal-foot">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                onChange(today);
                setOpen(false);
              }}
            >
              امروز
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- مبلغ ---------------- */
export function MoneyInput({
  value,
  onChange,
  currency,
  id,
  onValidity,
}: {
  value?: number | null;
  onChange: (v: number | null) => void;
  currency: Currency;
  id?: string;
  onValidity?: (ok: boolean) => void;
}) {
  const { settings } = useStore();
  const unit = settings?.irrUnit || "toman";
  const [text, setText] = useState(moneyToInput(value, currency, unit));
  const [err, setErr] = useState(false);
  const lastCur = useRef(currency);
  useEffect(() => {
    // اگر مقدار از بیرون یا ارز تغییر کرد، متن ورودی همگام شود
    const parsed = parseMoneyInput(text, currency, unit);
    if (parsed !== value || lastCur.current !== currency) setText(moneyToInput(value, currency, unit));
    lastCur.current = currency;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, currency, unit]);
  return (
    <div>
      <div className={`input-with-btn ${err ? "invalid" : ""}`}>
        <input
          id={id}
          dir="ltr"
          inputMode="decimal"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const v = parseMoneyInput(e.target.value, currency, unit);
            const bad = Number.isNaN(v);
            setErr(bad);
            onValidity?.(!bad);
            if (!bad) onChange(v);
          }}
          placeholder="0"
        />
        <span className="unit">{unitLabel(currency, unit)}</span>
      </div>
      {err ? (
        <div className="field-error">مبلغ را فقط با رقم وارد کنید{currency === "IRR" && unit === "rial" ? " (بدون اعشار)" : ""}.</div>
      ) : (
        value !== null && value !== undefined && <div className="field-hint">{fmtMoney(value, currency, unit)}</div>
      )}
    </div>
  );
}

/* ---------------- ارجاع ---------------- */
export function recTitle(collection: keyof typeof ENTITIES, r?: Rec): string {
  if (!r) return "";
  const v = r[ENTITIES[collection].titleField];
  const s = typeof v === "string" ? v : String(v ?? "");
  return s.length > 70 ? s.slice(0, 70) + "…" : s;
}

export function RefSelect({
  field,
  value,
  onChange,
  projectId,
  id,
  excludeId,
}: {
  field: FieldDef;
  value?: string | null;
  onChange: (v: string | null) => void;
  projectId?: string;
  id?: string;
  excludeId?: string;
}) {
  const { recs } = useStore();
  const ent = ENTITIES[field.ref!];
  const options = useMemo(
    () => recs(field.ref!).filter((r) => r.id !== excludeId && (!ent.project || !projectId || r.projectId === projectId)),
    [recs, field.ref, ent.project, projectId, excludeId],
  );
  return (
    <select id={id} value={value || ""} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">— انتخاب نشده —</option>
      {options.map((r) => (
        <option key={r.id} value={r.id}>
          {r.id} — {recTitle(field.ref!, r)}
        </option>
      ))}
    </select>
  );
}

export function RefsSelect({
  field,
  value,
  onChange,
  projectId,
  excludeId,
}: {
  field: FieldDef;
  value?: string[];
  onChange: (v: string[]) => void;
  projectId?: string;
  excludeId?: string;
}) {
  const { recs, get } = useStore();
  const ent = ENTITIES[field.ref!];
  const list = value || [];
  const options = recs(field.ref!).filter(
    (r) => r.id !== excludeId && !list.includes(r.id) && (!ent.project || !projectId || r.projectId === projectId),
  );
  return (
    <div className="refs">
      <div className="chips">
        {list.map((rid) => (
          <span key={rid} className="chip">
            {rid} — {recTitle(field.ref!, get(field.ref!, rid))}
            <button type="button" aria-label="حذف" onClick={() => onChange(list.filter((x) => x !== rid))}>
              <X size={12} />
            </button>
          </span>
        ))}
      </div>
      <select value="" onChange={(e) => e.target.value && onChange([...list, e.target.value])} aria-label={field.label}>
        <option value="">+ افزودن…</option>
        {options.map((r) => (
          <option key={r.id} value={r.id}>
            {r.id} — {recTitle(field.ref!, r)}
          </option>
        ))}
      </select>
    </div>
  );
}

export function usePeople() {
  const { recs, settings } = useStore();
  return useMemo(() => {
    const s = new Set<string>();
    if (settings?.userName) s.add(settings.userName);
    for (const c of recs("contacts")) if (c.isTeam) s.add(c.name);
    for (const c of recs("contacts")) if (!c.isTeam) s.add(c.name);
    return [...s];
  }, [recs, settings]);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let lifecyclesCache: Record<string, any> | null = null;
/** انواع پروژه از تنظیمات (چرخه‌های عمر) — توسط LifecycleSync در پوسته برنامه به‌روز می‌شود */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function settingsOf(_r: unknown): Record<string, any> | null {
  return lifecyclesCache;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function syncLifecycles(l: Record<string, any> | undefined) {
  lifecyclesCache = l || null;
}

export function FieldInput({
  field,
  value,
  onChange,
  record,
  id,
  projectId,
  invalid,
  onValidity,
}: {
  field: FieldDef;
  value: any;
  onChange: (v: any) => void;
  record: Record<string, any>;
  id: string;
  projectId?: string;
  invalid?: boolean;
  onValidity?: (ok: boolean) => void;
}) {
  switch (field.type) {
    case "textarea":
      return <textarea id={id} rows={3} value={value || ""} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid} />;
    case "select":
      return (
        <select id={id} value={value || ""} onChange={(e) => onChange(e.target.value || null)} aria-invalid={invalid}>
          <option value="">— تعیین‌نشده —</option>
          {(field.dynamic === "projectTypes" ? Object.keys(settingsOf(record) || {}) : field.options!).map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
    case "currency":
      return (
        <select id={id} value={value || "IRR"} onChange={(e) => onChange(e.target.value)}>
          {CURRENCIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      );
    case "date":
      return <JalaliDateInput id={id} value={value} onChange={onChange} invalid={invalid} />;
    case "money":
      return <MoneyInput id={id} value={value} onChange={onChange} currency={(record.currency as Currency) || "IRR"} onValidity={onValidity} />;
    case "number":
      return (
        <input
          id={id}
          dir="ltr"
          inputMode="decimal"
          value={value ?? ""}
          onChange={(e) => {
            const t = e.target.value.replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)));
            if (t === "") return onChange(null);
            const n = Number(t);
            if (Number.isFinite(n) && n >= 0) onChange(n);
          }}
        />
      );
    case "bool":
      return (
        <label className="check">
          <input id={id} type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
          <span>بله</span>
        </label>
      );
    case "ref":
      return <RefSelect id={id} field={field} value={value} onChange={onChange} projectId={projectId} excludeId={record.id} />;
    case "refs":
      return <RefsSelect field={field} value={value} onChange={onChange} projectId={projectId} excludeId={record.id} />;
    case "person":
      return <PersonInput id={id} value={value} onChange={onChange} />;
    case "text":
      if (field.idRef) return <IdRefInput id={id} value={value} onChange={onChange} projectId={projectId} excludeId={record.id} />;
      return <input id={id} value={value || ""} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid} />;
    case "email":
    case "phone":
      return <input id={id} dir="ltr" type={field.type === "email" ? "email" : "tel"} value={value || ""} onChange={(e) => onChange(e.target.value)} />;
    default:
      return <input id={id} value={value || ""} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid} />;
  }
}

/** شناسه رکورد مرتبط: متن آزاد با پیشنهاد رکوردهای همین پروژه */
function IdRefInput({ id, value, onChange, projectId, excludeId }: { id: string; value?: string; onChange: (v: string) => void; projectId?: string; excludeId?: string }) {
  const { db, demo } = useStore();
  const options = useMemo(() => {
    if (!db) return [];
    const out: { id: string; label: string }[] = [];
    for (const c of COLLECTIONS) {
      for (const r of db.data[c]) {
        if (r.demo !== demo || r.archived || r.id === excludeId) continue;
        if (projectId && r.projectId !== projectId && r.id !== projectId) continue;
        out.push({ id: r.id, label: `${ENTITIES[c].single}: ${recTitle(c, r)}` });
      }
    }
    return out.slice(0, 400);
  }, [db, demo, projectId, excludeId]);
  const listId = `idref-${id}`;
  return (
    <>
      <input id={id} dir="ltr" list={listId} value={value || ""} onChange={(e) => onChange(e.target.value.trim())} autoComplete="off" placeholder="مثلاً CR-0003" />
      <datalist id={listId}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </datalist>
    </>
  );
}

export function PersonInput({ value, onChange, id, placeholder }: { value?: string; onChange: (v: string) => void; id?: string; placeholder?: string }) {
  const people = usePeople();
  const listId = `people-${id}`;
  return (
    <>
      <input id={id} list={listId} value={value || ""} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} autoComplete="off" />
      <datalist id={listId}>
        {people.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
    </>
  );
}
