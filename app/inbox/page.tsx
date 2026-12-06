"use client";
import React, { useEffect, useRef, useState } from "react";
import { FileUp, FolderSync, RefreshCw, Copy, FolderPlus, Trash2 } from "lucide-react";
import { useStore, api } from "@/components/store";
import type { ExtractResult, WatchedFolder } from "@/lib/types";
import { fmtDateTime, faDigits } from "@/lib/format";
import { Badge, Button, PageHead, Tabs } from "@/components/ui";
import { Review } from "@/components/Review";
import { previewFile } from "@/components/Capture";
import { EntityList } from "@/components/EntityList";
import { JalaliDateInput } from "@/components/inputs";

type Tab = "text" | "files" | "folders" | "handoff" | "history";

const HANDOFF_TEMPLATE = `# خلاصه برای SNP (SNP handoff)
تاریخ: ۱۴۰۵/۰۹/۱۵

## پروژه: نام پروژه
- اقدام: شرح کار | مسئول: نام | موعد: ۱۴۰۵/۰۹/۲۰
- انجام شد: شرح کاری که تیم گزارش داده انجام شده
- تصمیم پیشنهادی: شرح تصمیمی که باید بگیرم | تا: ۱۴۰۵/۰۹/۲۵
- ریسک: شرح ریسک
- مانع: شرح مانع | مسئول: نام
- نقطه عطف: شرح خروجی | موعد: ۱۴۰۵/۱۰/۰۱
- رویداد: شرح رویداد مهم
- منتظر: چه کسی — برای چه
- مالی: اشاره به مبلغ یا پرداخت (رکورد مالی خودکار ساخته نمی‌شود)
`;

const CHATGPT_PROMPT = `این گفت‌وگو را برای ثبت در سامانه مدیریتی SNP در قالب زیر خلاصه کن.
- فقط موارد صریح را بنویس؛ اگر مسئول یا تاریخ معلوم نیست، آن بخش را ننویس (حدس نزن).
- تاریخ‌ها را کامل و شمسی بنویس (مثل ۱۴۰۵/۰۹/۲۰).
- کار انجام‌شده توسط تیم را با «انجام شد:» و تصمیمی که هنوز گرفته نشده را با «تصمیم پیشنهادی:» بنویس.
- برای هر پروژه یک بخش «## پروژه: نام» بساز.

${HANDOFF_TEMPLATE}`;

export default function InboxPage() {
  const { recs, toast } = useStore();
  const [tab, setTab] = useState<Tab>("text");
  const [current, setCurrent] = useState<{ result: ExtractResult; fileName?: string; folderRef?: { folderId: string; rel: string } } | null>(null);
  const [queue, setQueue] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState("");
  const [docDate, setDocDate] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const runFiles = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    const [f, ...rest] = files;
    const res = await previewFile(f, projectId || undefined);
    setBusy(false);
    setQueue(rest);
    if (res.ok && res.result) setCurrent({ result: res.result, fileName: res.fileName });
    else {
      toast("error", `${f.name}: ${res.error || "خوانده نشد"}`);
      runFiles(rest);
    }
  };
  const done = () => {
    setCurrent(null);
    setText("");
    setTitle("");
    if (queue.length) runFiles(queue);
  };

  return (
    <div className="page">
      <PageHead title="مرکز دریافت اطلاعات" desc="یک بار وارد کنید: یادداشت، متن چسبانده، فایل، خروجی تلگرام یا خلاصه ChatGPT. SNP پیشنهاد می‌دهد؛ تا تأیید شما چیزی ثبت نمی‌شود. متن واردشده فقط داده است، نه دستور." />
      {current ? (
        <section className="card">
          {queue.length > 0 && <p className="muted small">{faDigits(queue.length)} فایل دیگر در صف</p>}
          <Review result={current.result} fileName={current.fileName} folderRef={current.folderRef} onDone={done} onCancel={done} />
        </section>
      ) : (
        <>
          <Tabs
            tabs={[
              { key: "text", label: "متن و یادداشت" },
              { key: "files", label: "فایل‌ها" },
              { key: "folders", label: "پوشه‌های محلی" },
              { key: "handoff", label: "ChatGPT و تلگرام" },
              { key: "history", label: "سابقه ورودها", count: recs("imports").length },
            ]}
            value={tab}
            onChange={setTab}
          />
          {tab === "text" && (
            <section className="card">
              <div className="grid-form">
                <div className="field">
                  <label htmlFor="in-title">عنوان منبع (اختیاری)</label>
                  <input id="in-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً گزارش هفتگی تیم فنی" />
                </div>
                <div className="field">
                  <label htmlFor="in-date">تاریخ سند (اگر در متن نیامده)</label>
                  <JalaliDateInput id="in-date" value={docDate} onChange={setDocDate} />
                  <div className="field-hint">تاریخ ثبت هرگز جایگزین تاریخ رویداد نمی‌شود.</div>
                </div>
                <div className="field">
                  <label htmlFor="in-proj">پروژه پیش‌فرض</label>
                  <select id="in-proj" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                    <option value="">تشخیص از متن / سطح شرکت</option>
                    {recs("projects").map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <textarea className="capture-text" rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder="گزارش، پیام یا یادداشت را اینجا بچسبانید…" aria-label="متن ورودی" />
              <div className="row gap">
                <span className="spacer" />
                <Button
                  variant="primary"
                  disabled={busy || !text.trim()}
                  onClick={async () => {
                    setBusy(true);
                    const res = await api.post("/api/import/preview", { text, title: title || undefined, projectId: projectId || undefined, documentDate: docDate || undefined });
                    setBusy(false);
                    if (res.ok) setCurrent({ result: res.result });
                    else toast("error", res.error || "تحلیل انجام نشد");
                  }}
                >
                  {busy ? "در حال تحلیل…" : "تحلیل و پیش‌نمایش"}
                </Button>
              </div>
            </section>
          )}
          {tab === "files" && (
            <section
              className={`card dropzone ${over ? "over" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setOver(false);
                runFiles([...e.dataTransfer.files]);
              }}
            >
              <FileUp size={32} />
              <p>یک یا چند فایل را اینجا رها کنید (یا هر جای برنامه). هر فایل جداگانه پیش‌نمایش و تأیید می‌شود.</p>
              <p className="muted small">مجاز: MD، TXT، DOCX، PDF (متنی)، خروجی JSON/HTML تلگرام — حداکثر ۲۰ مگابایت. فایل اجرایی پذیرفته نمی‌شود.</p>
              <input ref={fileInput} type="file" multiple hidden accept=".md,.markdown,.txt,.json,.html,.htm,.docx,.pdf" onChange={(e) => runFiles([...(e.target.files || [])])} />
              <Button variant="primary" onClick={() => fileInput.current?.click()} disabled={busy}>
                {busy ? "در حال خواندن…" : "انتخاب فایل‌ها"}
              </Button>
            </section>
          )}
          {tab === "folders" && <Folders onPreview={(r) => setCurrent(r)} />}
          {tab === "handoff" && <Handoff />}
          {tab === "history" && (
            <>
              <EntityList collection="imports" hideNew />
              <h3 className="mt">منابع</h3>
              <EntityList collection="sources" hideNew />
            </>
          )}
        </>
      )}
    </div>
  );
}

function Handoff() {
  const { toast } = useStore();
  const copy = async (s: string) => {
    try {
      await navigator.clipboard.writeText(s);
      toast("ok", "کپی شد");
    } catch {
      toast("error", "کپی انجام نشد؛ متن را دستی انتخاب کنید.");
    }
  };
  return (
    <div className="grid grid-2">
      <section className="card">
        <div className="card-head">
          <h3>خلاصه ChatGPT</h3>
          <Button size="sm" onClick={() => copy(CHATGPT_PROMPT)}>
            <Copy size={13} /> کپی دستور
          </Button>
        </div>
        <ol className="small">
          <li>در پایان گفت‌وگوی ChatGPT، دستور زیر را بچسبانید.</li>
          <li>پاسخ را کپی و در «ثبت سریع» یا «متن و یادداشت» بچسبانید (یا به‌صورت فایل .md ذخیره و رها کنید).</li>
          <li>پیش‌نمایش را بازبینی و تأیید کنید.</li>
        </ol>
        <p className="muted small">SNP به ChatGPT وصل نمی‌شود و چیزی برایش نمی‌فرستد. اتصال مستقیم مجاز و آزموده‌ای وجود ندارد؛ این مسیر دستی و امن است.</p>
        <pre className="source-text">{CHATGPT_PROMPT}</pre>
      </section>
      <section className="card">
        <div className="card-head">
          <h3>خروجی تلگرام</h3>
        </div>
        <ol className="small">
          <li>Telegram Desktop ← گفت‌وگو یا گروه ← ⋮ ← Export chat history.</li>
          <li>قالب را «Machine-readable JSON» بگذارید و عکس/فایل را بردارید.</li>
          <li>فایل result.json را روی برنامه رها کنید. تاریخ هر پیام به‌عنوان تاریخ رویداد همان سطر استفاده می‌شود.</li>
        </ol>
        <p className="muted small">خروجی HTML تلگرام هم خوانده می‌شود. SNP به حساب تلگرام وصل نمی‌شود و پیامی نمی‌فرستد.</p>
        <div className="card-head mt">
          <h3>قالب دستی</h3>
          <Button size="sm" onClick={() => copy(HANDOFF_TEMPLATE)}>
            <Copy size={13} /> کپی قالب
          </Button>
        </div>
        <pre className="source-text">{HANDOFF_TEMPLATE}</pre>
      </section>
    </div>
  );
}

function Folders({ onPreview }: { onPreview: (r: { result: ExtractResult; fileName?: string; folderRef?: { folderId: string; rel: string } }) => void }) {
  const { settings, toast, reload } = useStore();
  const [path, setPath] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [last, setLast] = useState<Record<string, string>>({});
  const folders: WatchedFolder[] = settings?.folders || [];
  const native = typeof window !== "undefined" ? (window as unknown as { vetbi?: { pickFolder?: () => Promise<string | null> } }).vetbi : undefined;
  const call = async (body: Record<string, unknown>) => {
    const res = await api.post("/api/folders", body);
    if (!res.ok) toast("error", res.error || "انجام نشد");
    await reload();
    return res;
  };
  useEffect(() => setLast({}), [settings?.folders?.length]);
  return (
    <section className="card">
      <p className="small">پوشه‌های فنی و اسناد اصلی در جای خودشان می‌مانند. SNP فقط می‌خواند، هش می‌گیرد و فایل‌های تازه یا تغییرکرده را برای ورود نشان می‌دهد؛ هیچ فایلی را تغییر، جابه‌جا یا حذف نمی‌کند.</p>
      <div className="row gap wrap">
        <input className="grow ltr" dir="ltr" value={path} onChange={(e) => setPath(e.target.value)} placeholder="/Users/…/Documents/Projects/VetSana-Reports" aria-label="مسیر پوشه" />
        {native?.pickFolder && (
          <Button
            onClick={async () => {
              const p = await native.pickFolder!();
              if (p) setPath(p);
            }}
          >
            انتخاب…
          </Button>
        )}
        <Button
          variant="primary"
          disabled={!path.trim() || !!busy}
          onClick={async () => {
            setBusy("add");
            const r = await call({ action: "add", path });
            setBusy(null);
            if (r.ok) setPath("");
          }}
        >
          <FolderPlus size={14} /> افزودن پوشه
        </Button>
      </div>
      {!folders.length && <p className="muted small mt">هنوز پوشه‌ای پیوند نشده.</p>}
      {folders.map((f) => {
        const files = Object.entries(f.files || {});
        const fresh = files.filter(([, v]) => !v.importedSha);
        const changed = files.filter(([, v]) => v.importedSha && v.importedSha !== v.sha256);
        const imported = files.filter(([, v]) => v.importedSha && v.importedSha === v.sha256);
        return (
          <div key={f.id} className="folder">
            <div className="row gap wrap">
              <strong>{f.label}</strong>
              <span className="muted small ltr mono">{f.path}</span>
              <span className="spacer" />
              <span className="small muted">آخرین همگام‌سازی: {f.lastScanAt ? fmtDateTime(f.lastScanAt) : "هرگز"}</span>
              {f.lastScanError && <Badge value={f.lastScanError} tone="bad" />}
              <Button
                size="sm"
                disabled={!!busy}
                onClick={async () => {
                  setBusy(f.id);
                  const r = await call({ action: "scan", id: f.id });
                  setBusy(null);
                  if (r.ok && r.scan) {
                    const msg = `${faDigits(r.scan.scanned)} فایل · ${faDigits(r.scan.added.length)} تازه · ${faDigits(r.scan.changed.length)} تغییرکرده · ${faDigits(r.scan.removed.length)} حذف‌شده · ${faDigits(r.scan.hashed)} بار هش`;
                    setLast((l) => ({ ...l, [f.id]: msg }));
                  }
                }}
              >
                {busy === f.id ? <RefreshCw size={13} className="spin" /> : <FolderSync size={13} />} همگام‌سازی
              </Button>
              <button className="icon-btn" aria-label="حذف پیوند پوشه" title="حذف پیوند (فایل‌ها دست‌نخورده می‌مانند)" onClick={() => call({ action: "remove", id: f.id })}>
                <Trash2 size={14} />
              </button>
            </div>
            {last[f.id] && <p className="small muted">{last[f.id]}</p>}
            <p className="small">
              {faDigits(fresh.length)} وارد نشده · {faDigits(changed.length)} تغییر پس از ورود · {faDigits(imported.length)} واردشده
            </p>
            {[...changed, ...fresh].slice(0, 50).map(([rel, v]) => (
              <div key={rel} className="file-row">
                <span className="grow ltr mono small">{rel}</span>
                <Badge value={v.importedSha ? "تغییرکرده" : "تازه"} tone={v.importedSha ? "warn" : "info"} />
                <Button
                  size="sm"
                  disabled={!!busy}
                  onClick={async () => {
                    setBusy(rel);
                    const r = await api.post("/api/folders", { action: "preview", id: f.id, rel });
                    setBusy(null);
                    if (r.ok) onPreview({ result: r.result, fileName: r.fileName, folderRef: r.folderRef });
                    else toast("error", r.error || "خوانده نشد");
                  }}
                >
                  پیش‌نمایش ورود
                </Button>
              </div>
            ))}
          </div>
        );
      })}
    </section>
  );
}
