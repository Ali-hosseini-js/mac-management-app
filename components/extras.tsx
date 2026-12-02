"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Trash2, FolderOpen, ExternalLink, Download, GripVertical, Upload, FileText } from "lucide-react";
import { ENTITIES, FIELD_MAP, type CollectionKey } from "@/lib/schema";
import type { Allocation, AuditEvent, DocVersion, MeetingItem, Rec } from "@/lib/types";
import { fmtBytes, fmtDate, fmtDateTime, fmtMoney, moneyToInput, parseMoneyInput, faDigits, type Currency } from "@/lib/format";
import { allocatedToInvoice, allocatedToTarget, invoiceTotal, isIssued, isVoid } from "@/lib/calc";
import { useStore, api } from "./store";
import { Badge, Button, Empty } from "./ui";
import { JalaliDateInput, PersonInput } from "./inputs";
import { RecLink } from "./display";

/* ---------------- اقدام‌ها و تصمیم‌های صورت‌جلسه ---------------- */
const newKey = () => Math.random().toString(36).slice(2, 10);

/**
 * ردیف‌های اقدام و تصمیم؛ هم در فرم صورت‌جلسه جدید و هم در پنجره صورت‌جلسه ثبت‌شده.
 * Enter در شرح، ردیف بعدی از همان نوع را باز می‌کند تا فرم زودتر از موعد ذخیره نشود.
 */
export function MeetingItemsEditor({ items, onChange }: { items: MeetingItem[]; onChange: (next: MeetingItem[]) => void }) {
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusKey) box.current?.querySelector<HTMLInputElement>(`input[data-key="${focusKey}"]`)?.focus();
  }, [focusKey]);
  const set = (i: number, patch: Partial<MeetingItem>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const add = (kind: MeetingItem["kind"]) => {
    const key = newKey();
    onChange([...items, { key, kind, text: "", side: "تیم" }]);
    setFocusKey(key);
  };
  return (
    <div ref={box}>
      {items.length > 0 && (
        <div className="items">
          {items.map((it, i) => (
            <div key={it.key} className="item-row">
              <Badge value={it.kind === "task" ? "اقدام" : "تصمیم"} tone={it.kind === "task" ? "info" : "accent"} />
              {it.createdRef ? (
                <div className="item-created">
                  <span>{it.text}</span>
                  <RecLink collection={it.kind === "task" ? "tasks" : "decisions"} id={it.createdRef} short />
                </div>
              ) : (
                <>
                  <input
                    className="grow"
                    placeholder={it.kind === "task" ? "شرح اقدام" : "متن تصمیم"}
                    value={it.text}
                    data-key={it.key}
                    onChange={(e) => set(i, { text: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
                        e.preventDefault();
                        if (it.text.trim()) add(it.kind);
                      }
                    }}
                    aria-label={it.kind === "task" ? "شرح اقدام" : "متن تصمیم"}
                  />
                  {it.kind === "task" && (
                    <>
                      <select value={it.side || "تیم"} onChange={(e) => set(i, { side: e.target.value })} aria-label="طرف اقدام">
                        <option>تیم</option>
                        <option>مشتری</option>
                      </select>
                      <div className="w-140">
                        <PersonInput id={`mi-${it.key}`} value={it.owner} placeholder="مسئول" onChange={(v) => set(i, { owner: v })} />
                      </div>
                      <div className="w-150">
                        <JalaliDateInput value={it.due} onChange={(v) => set(i, { due: v || undefined })} />
                      </div>
                    </>
                  )}
                  <button type="button" className="icon-btn" aria-label="حذف ردیف" onClick={() => onChange(items.filter((_, j) => j !== i))}>
                    <Trash2 size={15} />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="row gap">
        <Button size="sm" type="button" onClick={() => add("task")}>
          <Plus size={14} /> اقدام
        </Button>
        <Button size="sm" type="button" onClick={() => add("decision")}>
          <Plus size={14} /> تصمیم
        </Button>
      </div>
    </div>
  );
}

export function MeetingItems({ meeting }: { meeting: Rec }) {
  const { run } = useStore();
  const [items, setItems] = useState<MeetingItem[]>(() => meeting.items || []);
  const [dirty, setDirty] = useState(false);
  const save = async () => {
    const res = await run({ type: "meetingItems", id: meeting.id, baseVersion: meeting.version, items }, { okText: "اقدام‌ها و تصمیم‌ها ثبت شد" });
    if (res.ok) {
      const m = res.records!.find((r) => r.collection === "meetings")?.record;
      if (m) setItems(m.items || []);
      setDirty(false);
    }
  };
  return (
    <div className="sub-block">
      <h4>اقدام هر طرف و تصمیم‌های این جلسه</h4>
      <p className="muted small">
        هر ردیف یک بار به «کار» یا «تصمیم پیشنهادی» تبدیل می‌شود. ثبت دوباره همین صورت‌جلسه، رکورد تکراری نمی‌سازد. تصمیم تا مصوب نشود، «پیشنهاد» است.
      </p>
      {items.length === 0 && <p className="muted small">هنوز موردی ثبت نشده.</p>}
      <MeetingItemsEditor
        items={items}
        onChange={(next) => {
          setItems(next);
          setDirty(true);
        }}
      />
      {dirty && (
        <div className="row gap" style={{ marginTop: 6 }}>
          <Button size="sm" variant="primary" onClick={save}>
            ثبت و ساخت رکوردها
          </Button>
        </div>
      )}
    </div>
  );
}

/* ---------------- تخصیص دریافت/پرداخت ---------------- */
export function Allocations({ rec, collection }: { rec: Rec; collection: "receipts" | "payments" }) {
  const { run, recs, db, settings, toast } = useStore();
  const unit = settings?.irrUnit || "toman";
  const cur = (rec.currency || "IRR") as Currency;
  const [rows, setRows] = useState<{ targetId: string; text: string }[]>(() =>
    (rec.allocations || []).map((a: Allocation) => ({ targetId: a.targetId, text: moneyToInput(a.amount, cur, unit) })),
  );
  const [dirty, setDirty] = useState(false);
  const targets = useMemo(() => {
    if (collection === "receipts") return recs("invoices").filter((i) => isIssued(i) && !isVoid(i) && (i.currency || "IRR") === cur);
    return [...recs("expenses"), ...recs("commitments").filter((c) => c.status === "باز")].filter((x) => !isVoid(x) && (x.currency || "IRR") === cur);
  }, [recs, collection, cur]);
  const parsed = rows.map((r) => parseMoneyInput(r.text, cur, unit));
  const total = parsed.reduce<number>((s, v) => s + (typeof v === "number" && !Number.isNaN(v) ? v : 0), 0);
  const remainingFor = (id: string) => {
    if (!db) return 0;
    if (collection === "receipts") {
      const inv = targets.find((t) => t.id === id);
      return inv ? invoiceTotal(inv) - allocatedToInvoice(db, id, rec.id) : 0;
    }
    const t = targets.find((x) => x.id === id);
    return t ? t.amount - allocatedToTarget(db, id, rec.id) : 0;
  };
  const disabled = isVoid(rec);
  return (
    <div className="sub-block">
      <h4>{collection === "receipts" ? "تخصیص به صورتحساب‌ها" : "تخصیص به هزینه / تعهد"}</h4>
      <p className="muted small">
        مبلغ کل {fmtMoney(rec.amount, cur, unit)} · تخصیص‌یافته {fmtMoney(total, cur, unit)} ·{" "}
        <strong>{collection === "receipts" ? "پیش‌دریافت (تخصیص‌نیافته)" : "تخصیص‌نیافته"}: {fmtMoney((rec.amount || 0) - total, cur, unit)}</strong>
      </p>
      {rows.map((r, i) => (
        <div className="item-row" key={i}>
          <select
            className="grow"
            value={r.targetId}
            disabled={disabled}
            onChange={(e) => {
              setRows((l) => l.map((x, j) => (j === i ? { ...x, targetId: e.target.value } : x)));
              setDirty(true);
            }}
            aria-label="مقصد تخصیص"
          >
            <option value="">— انتخاب —</option>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.id} — {t.number || t.title} (مانده قابل تخصیص {fmtMoney(remainingFor(t.id), cur, unit)})
              </option>
            ))}
          </select>
          <input
            className="w-150"
            dir="ltr"
            value={r.text}
            disabled={disabled}
            onChange={(e) => {
              setRows((l) => l.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)));
              setDirty(true);
            }}
            aria-label="مبلغ تخصیص"
          />
          {r.targetId && !r.text && (
            <Button size="sm" onClick={() => { setRows((l) => l.map((x, j) => (j === i ? { ...x, text: moneyToInput(Math.min(remainingFor(r.targetId), (rec.amount || 0) - total), cur, unit) } : x))); setDirty(true); }}>
              کل مانده
            </Button>
          )}
          {!disabled && (
            <button type="button" className="icon-btn" aria-label="حذف" onClick={() => { setRows((l) => l.filter((_, j) => j !== i)); setDirty(true); }}>
              <Trash2 size={15} />
            </button>
          )}
        </div>
      ))}
      {!disabled && (
        <div className="row gap">
          <Button size="sm" onClick={() => { setRows((l) => [...l, { targetId: "", text: "" }]); setDirty(true); }}>
            <Plus size={14} /> ردیف تخصیص
          </Button>
          {dirty && (
            <Button
              size="sm"
              variant="primary"
              onClick={async () => {
                if (parsed.some((v) => v === null || Number.isNaN(v)) || rows.some((r) => !r.targetId)) {
                  toast("error", "برای هر ردیف تخصیص، مقصد و مبلغ معتبر وارد کنید.");
                  return;
                }
                const res = await run({
                  type: "setAllocations",
                  collection,
                  id: rec.id,
                  baseVersion: rec.version,
                  allocations: rows.map((r, i) => ({ targetId: r.targetId, amount: parsed[i] as number })),
                });
                if (res.ok) setDirty(false);
              }}
            >
              ذخیره تخصیص
            </Button>
          )}
        </div>
      )}
      {!targets.length && <p className="muted small">{collection === "receipts" ? "صورتحساب صادرشده‌ای با همین ارز وجود ندارد." : "هزینه یا تعهد بازی با همین ارز وجود ندارد."}</p>}
    </div>
  );
}

/** دریافت‌هایی که به یک صورتحساب تخصیص یافته‌اند */
export function InvoiceReceipts({ inv }: { inv: Rec }) {
  const { recs, settings, db } = useStore();
  if (!db) return null;
  const rows = recs("receipts").flatMap((r) =>
    isVoid(r) ? [] : (r.allocations || []).filter((a: Allocation) => a.targetId === inv.id).map((a: Allocation) => ({ r, a })),
  );
  const unit = settings?.irrUnit;
  return (
    <div className="sub-block">
      <h4>وضعیت وصول</h4>
      <p className="small">
        مبلغ نهایی {fmtMoney(invoiceTotal(inv), inv.currency, unit)} · دریافت تخصیص‌یافته {fmtMoney(allocatedToInvoice(db, inv.id), inv.currency, unit)} ·{" "}
        <strong>مانده {fmtMoney(isVoid(inv) ? 0 : invoiceTotal(inv) - allocatedToInvoice(db, inv.id), inv.currency, unit)}</strong>
      </p>
      {rows.map(({ r, a }) => (
        <div key={r.id} className="small row gap">
          <RecLink collection="receipts" id={r.id} /> <span className="num">{fmtMoney(a.amount, inv.currency, unit)}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------------- نسخه‌های فایل سند با کشیدن به بیرون ---------------- */
export function fileUrl(docId: string, v: number) {
  return `/api/files/${encodeURIComponent(docId)}/${v}`;
}

/** کشیدن فایل از برنامه به Finder، ایمیل، تلگرام و ... (Chrome/Edge) */
export function dragOut(e: React.DragEvent, docId: string, ver: DocVersion) {
  // در برنامه مک: فایل واقعی از دیسک کشیده می‌شود (با همه برنامه‌ها کار می‌کند)
  const native = (window as unknown as { vetbi?: { startDrag?: (stored: string, name: string) => void } }).vetbi;
  if (native?.startDrag) {
    e.preventDefault();
    native.startDrag(ver.stored, ver.fileName);
    return;
  }
  const url = `${location.origin}${fileUrl(docId, ver.v)}`;
  const name = ver.fileName.replace(/:/g, "_");
  e.dataTransfer.effectAllowed = "copy";
  e.dataTransfer.setData("DownloadURL", `${ver.mime || "application/octet-stream"}:${name}:${url}`);
  e.dataTransfer.setData("text/uri-list", url);
  e.dataTransfer.setData("text/plain", ver.fileName);
}

export async function fileAction(action: "reveal" | "open", docId: string, v: number, toast: (k: "ok" | "error" | "info", t: string) => void) {
  const res = await api.post("/api/files/action", { action, docId, v });
  if (!res.ok) toast("error", res.error || "انجام نشد");
}

export function DocVersions({ doc }: { doc: Rec }) {
  const { upload, toast } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const versions: DocVersion[] = [...(doc.versions || [])].sort((a, b) => b.v - a.v);
  const send = async (files: FileList | File[]) => {
    const list = [...files];
    if (!list.length) return;
    setBusy(true);
    for (const f of list.slice(0, 1)) {
      const res = await upload(f, { projectId: doc.projectId!, docId: doc.id });
      if (res.ok) toast("ok", `نسخه جدید «${f.name}» ذخیره شد`);
      else toast(res.code === "duplicate" ? "info" : "error", res.error || "ذخیره نشد");
    }
    setBusy(false);
  };
  return (
    <div
      className={`sub-block dropzone-inline ${over ? "over" : ""}`}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setOver(true);
        }
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        send(e.dataTransfer.files);
      }}
    >
      <h4>نسخه‌های فایل</h4>
      <p className="muted small">برای افزودن نسخه جدید، فایل را روی این بخش بکشید. برای بردن فایل به برنامه دیگر، ردیف را بگیرید و بیرون بکشید.</p>
      {!versions.length && <p className="muted small">این سند هنوز فایلی ندارد (یادداشت متنی).</p>}
      {versions.map((v, i) => (
        <div key={v.v} className="file-row" draggable onDragStart={(e) => dragOut(e, doc.id, v)} title="برای کپی در برنامه دیگر بکشید">
          <GripVertical size={14} className="grip" />
          <FileText size={16} />
          <div className="grow">
            <div className="file-name">
              {v.fileName} {i === 0 && <Badge value="نسخه جاری" tone="accent" />}
            </div>
            <div className="muted small">
              نسخه {faDigits(v.v)} · {fmtBytes(v.size)} · {fmtDateTime(v.at)} · {v.by}
            </div>
          </div>
          <button className="icon-btn" title="باز کردن با برنامه پیش‌فرض" aria-label="باز کردن" onClick={() => fileAction("open", doc.id, v.v, toast)}>
            <ExternalLink size={15} />
          </button>
          <button className="icon-btn" title="نمایش در Finder" aria-label="نمایش در Finder" onClick={() => fileAction("reveal", doc.id, v.v, toast)}>
            <FolderOpen size={15} />
          </button>
          <a className="icon-btn" title="دانلود" aria-label="دانلود" href={fileUrl(doc.id, v.v)} download={v.fileName}>
            <Download size={15} />
          </a>
        </div>
      ))}
      {!doc.archived && (
        <>
          <input ref={input} type="file" hidden onChange={(e) => e.target.files && send(e.target.files)} />
          <Button size="sm" disabled={busy} onClick={() => input.current?.click()}>
            <Upload size={14} /> {busy ? "در حال ذخیره…" : "افزودن نسخه جدید"}
          </Button>
        </>
      )}
    </div>
  );
}

/* ---------------- تاریخچه ---------------- */
function showVal(collection: CollectionKey | string, field: string, v: any, unit: any, currency?: Currency) {
  if (v === null || v === undefined || v === "") return "—";
  const f = FIELD_MAP[collection as string]?.[field];
  if (f?.type === "date") return fmtDate(v);
  if (f?.type === "money") return fmtMoney(v, currency || "IRR", unit);
  if (typeof v === "boolean") return v ? "بله" : "خیر";
  if (Array.isArray(v)) return v.length > 3 || typeof v[0] === "object" ? `${faDigits(v.length)} مورد` : v.join("، ");
  if (typeof v === "object") return "…";
  const s = String(v);
  return s.length > 80 ? s.slice(0, 80) + "…" : s;
}

export function fieldLabel(collection: string, key: string) {
  const extra: Record<string, string> = {
    archived: "بایگانی",
    archivedReason: "دلیل بایگانی",
    stageHistory: "سابقه مراحل",
    gateChecks: "شرط‌های عبور",
    allocations: "تخصیص‌ها",
    items: "موارد صورت‌جلسه",
    versions: "نسخه‌های فایل",
    voidReason: "دلیل ابطال",
    supersededBy: "جایگزین‌شده با",
    discoverySteps: "زیرگام‌های شناخت",
    projectId: "پروژه",
    id: "شناسه",
    demo: "نمایشی",
    createdAt: "زمان ایجاد",
    createdBy: "ایجادکننده",
    dedupeKey: "کلید یکتا",
    voidedAt: "زمان ابطال",
    expenseId: "هزینه",
    commitmentId: "تعهد",
    resolvedAt: "زمان رفع مانع",
    restoreStatus: "وضعیت پیش از مسدودی",
  };
  return FIELD_MAP[collection]?.[key]?.label || extra[key] || key;
}

export function History({ events, collection }: { events: AuditEvent[]; collection?: CollectionKey }) {
  const { settings } = useStore();
  if (!events.length) return <Empty text="سابقه‌ای ثبت نشده." />;
  return (
    <ol className="history">
      {[...events].reverse().map((e) => (
        <li key={e.id}>
          <div className="hist-head">
            <strong>{e.summary}</strong>
            <span className="muted small">
              {fmtDateTime(e.at)} · {e.by}
            </span>
          </div>
          {e.reason && <div className="small">دلیل: {e.reason}</div>}
          {e.op !== "create" && e.changes && e.changes.length > 0 && (
            <table className="diff">
              <tbody>
                {e.changes
                  .filter((c) => !["createdAt", "createdBy", "id", "demo", "version"].includes(c.field))
                  .slice(0, 12)
                  .map((c) => (
                    <tr key={c.field}>
                      <th>{fieldLabel((collection || e.collection) as string, c.field)}</th>
                      <td className="before">{showVal(collection || e.collection, c.field, c.before, settings?.irrUnit)}</td>
                      <td>←</td>
                      <td className="after">{showVal(collection || e.collection, c.field, c.after, settings?.irrUnit)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </li>
      ))}
    </ol>
  );
}

export function entitySingle(c: CollectionKey) {
  return ENTITIES[c].single;
}
