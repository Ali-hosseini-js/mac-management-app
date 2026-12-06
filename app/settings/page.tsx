"use client";
import React, { useEffect, useRef, useState } from "react";
import { Download, FolderOpen, Upload, Archive, Plus, Trash2 } from "lucide-react";
import { useStore, api } from "@/components/store";
import { Badge, Button, Card, Modal, PageHead, Tabs } from "@/components/ui";
import { History } from "@/components/extras";
import { fmtBytes, fmtDateTime, faDigits } from "@/lib/format";

interface Info {
  dataDir: string;
  files: { files: number; bytes: number };
  backups: { name: string; size: number; at: string }[];
}

const FEATURES: { name: string; state: "پیاده و آزموده" | "محدود" | "بعداً"; note?: string }[] = [
  { name: "هشت نمای اصلی، فارسی راست‌به‌چپ، تاریخ شمسی، جست‌وجوی سراسری", state: "پیاده و آزموده" },
  { name: "ثبت سریع از هر صفحه (یک جمله، متن، فایل) با پیش‌نمایش و تأیید", state: "پیاده و آزموده" },
  { name: "استخراج محلی: پروژه، اقدام، مسئول، موعد، تصمیم، ریسک/مانع، نقطه عطف، رویداد، اشاره مالی", state: "پیاده و آزموده", note: "قاعده‌محور و بدون ارسال به بیرون؛ جمله‌های پیچیده ممکن است دسته نخورند و در گزارش خط زمانی می‌مانند." },
  { name: "یکتاسازی ورود دوباره، تشخیص تعارض، ثبت اتمی، ردپای پیشنهاد و تأیید", state: "پیاده و آزموده" },
  { name: "ورود Markdown، TXT، DOCX و خروجی JSON/HTML تلگرام", state: "پیاده و آزموده" },
  { name: "ورود PDF", state: "محدود", note: "فقط PDF متنی ساده؛ PDF اسکن‌شده یا با قلم فارسی کدگذاری‌شده خوانده نمی‌شود (هشدار داده می‌شود)." },
  { name: "پیوند فقط‌خواندنی پوشه‌های محلی با هش و پویش افزایشی", state: "پیاده و آزموده", note: "همگام‌سازی با دکمه؛ پایش خودکار پس‌زمینه ساخته نشده." },
  { name: "ChatGPT", state: "محدود", note: "از راه قالب خلاصه و ورود دستی؛ اتصال مستقیم مجاز و آزموده‌ای وجود ندارد." },
  { name: "تلگرام", state: "محدود", note: "از راه خروجی رسمی Telegram Desktop؛ اتصال زنده به حساب ساخته نشده." },
  { name: "هوش مصنوعی بیرونی برای استخراج", state: "بعداً", note: "پیش‌فرض خاموش؛ هیچ سندی بدون پیکربندی و اجازه صریح ارسال نمی‌شود." },
  { name: "مالی: قرارداد، مطالبه، صورتحساب، دریافت با تخصیص، بودجه، تعهد، هزینه، پرداخت، تمدید، ابطال و اصلاح", state: "پیاده و آزموده" },
  { name: "گزارش روزانه/هفتگی/ماهانه، پروژه، راهبرد، تصمیم، ریسک، تعهد، مالی و بیرونی با حذف محرمانه", state: "پیاده و آزموده" },
  { name: "خروجی Markdown، CSV و PDF", state: "پیاده و آزموده", note: "PDF از راه چاپ سیستم (در برنامه مک: ذخیره مستقیم PDF)." },
  { name: "مهاجرت ۲۵ فرم نسخه ۱ با پیش‌نمایش، تطبیق و بازگشت", state: "پیاده و آزموده" },
  { name: "پشتیبان روزانه خودکار، پشتیبان کامل zip و بازیابی (نسخه ۱ یا ۲)", state: "پیاده و آزموده" },
  { name: "چندکاربره و ورود اعضای تیم", state: "بعداً", note: "طبق دامنه این نسخه، فقط بنیان‌گذار کاربر است." },
  { name: "ارسال خودکار پیام، گزارش یا تعهد مالی", state: "بعداً", note: "عمداً ساخته نشده." },
];

export default function SettingsPage() {
  const { settings, run, db, reload, toast } = useStore();
  const [tab, setTab] = useState<"general" | "lifecycles" | "data" | "privacy" | "audit" | "features">("general");
  const [name, setName] = useState("");
  const [info, setInfo] = useState<Info | null>(null);
  const [restore, setRestore] = useState<{ file: File; data: unknown; counts: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (settings) setName(settings.userName);
  }, [settings]);
  const loadInfo = () =>
    fetch("/api/info", { cache: "no-store" })
      .then((r) => r.json())
      .then(setInfo)
      .catch(() => setInfo(null));
  useEffect(() => {
    loadInfo();
  }, []);
  if (!settings || !db) return null;


  return (
    <>
      <PageHead title="تنظیمات" desc="افراد در «تیم و ارتباطات» و پوشه‌های محلی در «مرکز دریافت» مدیریت می‌شوند." />
      <Tabs
        tabs={[
          { key: "general", label: "عمومی" },
          { key: "lifecycles", label: "انواع پروژه و مراحل" },
          { key: "data", label: "داده، پشتیبان و مهاجرت" },
          { key: "privacy", label: "هوش مصنوعی و حریم داده" },
          { key: "audit", label: "سوابق تغییرات" },
          { key: "features", label: "قابلیت‌ها و محدودیت‌ها" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "general" && (
        <div className="grid grid-2">
          <Card title="کاربر">
            <div className="field">
              <label htmlFor="s-name">نام شما (در تاریخچه ثبت می‌شود)</label>
              <div className="row gap">
                <input id="s-name" value={name} onChange={(e) => setName(e.target.value)} />
                <Button variant="primary" disabled={!name.trim() || name === settings.userName} onClick={() => run({ type: "settings", patch: { userName: name } })}>
                  ذخیره
                </Button>
              </div>
            </div>
            <div className="field" style={{ marginTop: 12 }}>
              <label htmlFor="s-unit">نمایش مبالغ ریالی</label>
              <select id="s-unit" value={settings.irrUnit} onChange={(e) => run({ type: "settings", patch: { irrUnit: e.target.value as "toman" | "rial" } })}>
                <option value="toman">تومان (ذخیره به ریال)</option>
                <option value="rial">ریال</option>
              </select>
              <div className="field-hint">پایه ذخیره‌سازی همیشه ریال (عدد صحیح) است؛ فقط نمایش تغییر می‌کند.</div>
            </div>
            <label className="check" style={{ marginTop: 12 }}>
              <input type="checkbox" checked={settings.selfApprovalPolicy} onChange={(e) => run({ type: "settings", patch: { selfApprovalPolicy: e.target.checked } })} />
              سیاست مصوب: درخواست‌کننده می‌تواند در موارد حساس تأییدکننده نهایی باشد
            </label>
          </Card>
          <Card title="بازبینی و تازگی">
            <div className="field">
              <label htmlFor="s-stale">پروژه فعال پس از چند روز بدون تغییر معنادار «راکد» است؟</label>
              <input id="s-stale" type="number" min={1} max={365} defaultValue={settings.staleDays} onBlur={(e) => Number(e.target.value) !== settings.staleDays && run({ type: "settings", patch: { staleDays: Number(e.target.value) } })} />
              <div className="field-hint">تغییر معنادار: رویداد مهم، تغییر وضعیت، مرحله یا موعد، یا ثبت رکورد تازه در پروژه.</div>
            </div>
            <p className="small">آخرین بازبینی: {settings.lastReviewAt ? fmtDateTime(settings.lastReviewAt) : "هنوز ثبت نشده"} · {faDigits(settings.reviewLog.length)} بازبینی ثبت‌شده</p>
          </Card>
        </div>
      )}

      {tab === "lifecycles" && <Lifecycles />}

      {tab === "privacy" && (
        <Card title="هوش مصنوعی بیرونی و حریم داده">
          <p className="small">استخراج در SNP روی همین لپ‌تاپ و با قواعد ثابت انجام می‌شود. هیچ متن، فایل یا سندی به سرویس بیرونی (از جمله ChatGPT یا Claude) ارسال نمی‌شود.</p>
          <div className="kv">
            <span>ارسال به هوش مصنوعی بیرونی</span>
            <Badge value="خاموش — پیکربندی نشده" tone="muted" />
          </div>
          <div className="kv">
            <span>ارسال اسناد محرمانه</span>
            <Badge value="ممنوع" tone="ok" />
          </div>
          <p className="small muted">اتصال به ارائه‌دهنده بیرونی در این نسخه ساخته نشده است. اگر در آینده فعال شود، فقط با کلید ذخیره‌شده در Keychain مک، انتخاب صریح شما و بدون اسناد «محرمانه» کار خواهد کرد.</p>
          <p className="small">متن واردشده همیشه «داده» است: دستورهای داخل فایل یا پیام اجرا نمی‌شوند و هیچ تأیید، پرداخت یا پیام بیرونی از ورود ساخته نمی‌شود.</p>
        </Card>
      )}

      {tab === "data" && (
        <div className="grid grid-2">
          <Card title="محل نگهداری داده">
            <p className="small">
              همه داده‌ها و فایل‌ها روی همین لپ‌تاپ نگهداری می‌شوند. برنامه فقط از همین رایانه (127.0.0.1) در دسترس است و نسخه تک‌کاربره است.
            </p>
            <div className="kv">
              <span>پوشه داده</span>
              <span className="mono" style={{ overflowWrap: "anywhere" }}>
                {info?.dataDir || "…"}
              </span>
            </div>
            <div className="kv">
              <span>فایل‌های ذخیره‌شده</span>
              <span>{info ? `${faDigits(info.files.files)} فایل · ${fmtBytes(info.files.bytes)}` : "…"}</span>
            </div>
            <div className="kv">
              <span>نسخه داده</span>
              <span>
                {faDigits(db.rev)} · {fmtDateTime(db.updatedAt)}
              </span>
            </div>
            <Button size="sm" onClick={() => api.post("/api/files/action", { action: "revealData" })}>
              <FolderOpen size={14} /> باز کردن پوشه در Finder
            </Button>
          </Card>

          <Card title="مهاجرت نسخه ۱ به ۲">
            {(db.migrations || []).length ? (
              (db.migrations || []).map((m) => (
                <div key={m.at} className="small">
                  مهاجرت {faDigits(m.from)} ← {faDigits(m.to)} در {fmtDateTime(m.at)}
                  <div className="muted mono">نسخه پیش از مهاجرت: {m.backupFile}</div>
                  <div className="muted mono">گزارش تطبیق: {m.reportFile}</div>
                </div>
              ))
            ) : (
              <p className="small muted">این داده از ابتدا در نسخه ۲ ساخته شده و مهاجرتی نداشته است.</p>
            )}
            <p className="small muted">بازگشت: فایل pre-migration-v1 را در برنامه نسخه ۱ بازیابی کنید یا دستور npm run migrate:rollback را اجرا کنید (راهنمای فنی).</p>
          </Card>

          <Card title="پشتیبان و بازیابی">
            <p className="small muted">هر روز با اولین تغییر، یک نسخه از داده در پوشه backups ذخیره می‌شود (۳۰ روز آخر).</p>
            <div className="row gap wrap">
              <a className="btn btn-sm" href="/api/backup" download>
                <Download size={14} /> خروجی کامل JSON
              </a>
              <Button
                size="sm"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  const res = await api.post("/api/backup", {});
                  setBusy(false);
                  if (res.ok) {
                    toast("ok", `پشتیبان کامل ساخته شد (${fmtBytes(res.size)})`);
                    loadInfo();
                    api.post("/api/files/action", { action: "revealBackup", name: res.name });
                  } else toast("error", res.error || "ساخته نشد");
                }}
              >
                <Archive size={14} /> {busy ? "در حال ساخت…" : "پشتیبان کامل zip (داده + فایل‌ها)"}
              </Button>
              <Button size="sm" variant="danger" onClick={() => fileInput.current?.click()}>
                <Upload size={14} /> بازیابی از JSON…
              </Button>
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  try {
                    const data = JSON.parse(await f.text());
                    const counts = Object.entries(data.data || {})
                      .map(([k, v]) => [k, (v as unknown[]).length] as const)
                      .filter(([, n]) => n)
                      .map(([k, n]) => `${k}: ${faDigits(n)}`)
                      .join("، ");
                    setRestore({ file: f, data, counts });
                  } catch {
                    toast("error", "فایل JSON قابل خواندن نیست.");
                  }
                }}
              />
            </div>
            <h4 style={{ margin: "14px 0 6px", fontSize: 13 }}>نسخه‌های موجود در پوشه backups</h4>
            <ul className="alert-list">
              {(info?.backups || []).slice(0, 12).map((b) => (
                <li key={b.name}>
                  <div className="t small">
                    <span className="mono">{b.name}</span>
                    <div className="muted">
                      {fmtDateTime(b.at)} · {fmtBytes(b.size)}
                    </div>
                  </div>
                  <button className="icon-btn" aria-label="نمایش در Finder" title="نمایش در Finder" onClick={() => api.post("/api/files/action", { action: "revealBackup", name: b.name })}>
                    <FolderOpen size={15} />
                  </button>
                </li>
              ))}
              {info && !info.backups.length && <li className="muted small">هنوز نسخه‌ای ساخته نشده.</li>}
            </ul>
          </Card>
        </div>
      )}

      {tab === "audit" && (
        <Card title={`سوابق تغییرات (${faDigits(db.audit.length)} رویداد اخیر)`}>
          <History events={db.audit.slice(-200)} />
        </Card>
      )}

      {tab === "features" && (
        <Card title="فهرست قابلیت‌های فعال، محدود و ساخته‌نشده">
          <table className="table plain">
            <tbody>
              {FEATURES.map((f) => (
                <tr key={f.name}>
                  <td>{f.name}</td>
                  <td>
                    <Badge value={f.state} tone={f.state === "پیاده و آزموده" ? "ok" : f.state === "محدود" ? "warn" : "muted"} />
                  </td>
                  <td className="small muted">{f.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {restore && (
        <Modal
          title="بازیابی کامل از فایل پشتیبان"
          onClose={() => setRestore(null)}
          footer={
            <>
              <Button onClick={() => setRestore(null)}>انصراف</Button>
              <Button
                variant="danger"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  const res = await api.post("/api/restore", restore.data);
                  setBusy(false);
                  if (res.ok) {
                    toast("ok", `بازیابی انجام شد. نسخه قبلی در ${res.backup} نگه داشته شد.`);
                    setRestore(null);
                    await reload();
                    loadInfo();
                  } else toast("error", res.error || "بازیابی انجام نشد");
                }}
              >
                جایگزینی همه داده‌ها
              </Button>
            </>
          }
        >
          <div className="alert alert-warn">
            <p>همه رکوردهای فعلی با محتوای «{restore.file.name}» جایگزین می‌شود. پیش از جایگزینی، یک نسخه از وضعیت فعلی در پوشه backups ذخیره می‌شود. پشتیبان نسخه ۱ پس از مهاجرت و کنترل تطبیق بازیابی می‌شود.</p>
          </div>
          <p className="small">محتوا: {restore.counts || "خالی"}</p>
          <p className="small muted">فایل‌های اسناد در پوشه files باقی می‌مانند و حذف نمی‌شوند.</p>
        </Modal>
      )}
    </>
  );
}

/** ویرایش انواع پروژه و مراحل؛ هر سطر یک مرحله: «عنوان | شرط۱؛ شرط۲» */
function Lifecycles() {
  const { settings, run } = useStore();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [newType, setNewType] = useState("");
  useEffect(() => {
    if (!settings) return;
    setDraft(Object.fromEntries(Object.entries(settings.lifecycles).map(([t, st]) => [t, st.map((s) => [s.label, s.gate.join("؛ ")].filter(Boolean).join(" | ")).join("\n")])));
  }, [settings]);
  if (!settings) return null;
  const save = () => {
    const out: Record<string, { key: string; label: string; gate: string[] }[]> = {};
    for (const [t, text] of Object.entries(draft)) {
      const old = settings.lifecycles[t] || [];
      out[t] = text
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l, i) => {
          const [label, gates = ""] = l.split("|").map((x) => x.trim());
          // کلید مرحله موجود با همان عنوان حفظ می‌شود تا مرحله پروژه‌ها گم نشود
          const key = old.find((s) => s.label === label)?.key || (label === "اختتام / توقف" ? "closure" : `s${i + 1}-${Math.abs([...label].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)).toString(36)}`);
          return { key, label, gate: gates.split(/[؛;]/).map((g) => g.trim()).filter(Boolean) };
        });
    }
    run({ type: "settings", patch: { lifecycles: out } }, { okText: "مراحل ذخیره شد" });
  };
  return (
    <Card title="انواع پروژه و چرخه عمر">
      <p className="small muted">هر سطر یک مرحله است. شرط‌های عبور را بعد از «|» و با «؛» جدا کنید. چرخه‌های دارای شرط، فقط به مرحله بعد و با شرط کامل یا استثنای مستند عبور می‌کنند.</p>
      {Object.keys(draft).map((t) => (
        <div key={t} className="field full">
          <label className="row gap">
            <strong>{t}</strong>
            <span className="spacer" />
            <button className="icon-btn" aria-label={`حذف نوع ${t}`} onClick={() => setDraft((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== t)))}>
              <Trash2 size={14} />
            </button>
          </label>
          <textarea rows={Math.max(3, draft[t].split("\n").length)} value={draft[t]} onChange={(e) => setDraft((d) => ({ ...d, [t]: e.target.value }))} />
        </div>
      ))}
      <div className="row gap">
        <input value={newType} onChange={(e) => setNewType(e.target.value)} placeholder="نوع جدید، مثلاً «صلاحیت و مجوز»" aria-label="نوع جدید" />
        <Button size="sm" onClick={() => newType.trim() && (setDraft((d) => ({ ...d, [newType.trim()]: "شروع\nاجرا\nاختتام / توقف" })), setNewType(""))}>
          <Plus size={14} /> افزودن نوع
        </Button>
        <span className="spacer" />
        <Button variant="primary" onClick={save}>
          ذخیره مراحل
        </Button>
      </div>
    </Card>
  );
}
