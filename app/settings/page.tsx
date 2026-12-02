"use client";
import React, { useEffect, useRef, useState } from "react";
import { Download, FolderOpen, Upload, Archive, X, Plus } from "lucide-react";
import { useStore, api } from "@/components/store";
import { Badge, Button, Card, Modal, PageHead, Tabs } from "@/components/ui";
import { History } from "@/components/extras";
import { fmtBytes, fmtDateTime, faDigits } from "@/lib/format";

interface Info {
  dataDir: string;
  files: { files: number; bytes: number };
  backups: { name: string; size: number; at: string }[];
}

const FEATURES: { name: string; state: "فعال" | "محدود" | "در این نسخه فعال نیست"; note?: string }[] = [
  { name: "پرونده مجموعه، تبدیل به پروژه، مراحل و شرط عبور", state: "فعال" },
  { name: "مسئله، نیازمندی و شاخص، تطبیق با هسته، دمو", state: "فعال" },
  { name: "کارها با فهرست، کانبان، تقویم شمسی و زمان‌بندی", state: "فعال" },
  { name: "صورت‌جلسه با ساخت کار و تصمیم بدون تکرار", state: "فعال" },
  { name: "تصمیم نسخه‌دار، صف تأیید، تغییر، ریسک و مانع", state: "فعال" },
  { name: "خروجی، آزمون و پذیرش مشتری", state: "فعال" },
  { name: "مالی: توافق، برنامه مطالبه، صورتحساب، دریافت با تخصیص، بودجه، تعهد، هزینه، پرداخت، ابطال", state: "فعال" },
  { name: "اسناد روی دیسک، نسخه‌ها، کشیدن فایل به داخل و بیرون، نمایش در Finder", state: "فعال" },
  { name: "تاریخچه کامل تغییرات (قبل/بعد، زمان، دلیل)", state: "فعال" },
  { name: "کنترل نسخه هم‌زمان و جلوگیری از ثبت تکراری در تلاش مجدد", state: "فعال" },
  { name: "پشتیبان روزانه خودکار، خروجی JSON/CSV، پشتیبان کامل zip و بازیابی", state: "فعال" },
  { name: "اعلان‌ها", state: "محدود", note: "داخل برنامه محاسبه می‌شوند؛ اعلان سیستم‌عامل ارسال نمی‌شود." },
  { name: "نقش‌ها و مجوزهای چندکاربره", state: "در این نسخه فعال نیست", note: "نسخه تک‌کاربره روی همین لپ‌تاپ است و فقط از همین رایانه در دسترس است." },
  { name: "حاشیه برآوردی و درآمد شناسایی‌شده", state: "در این نسخه فعال نیست", note: "نیازمند سیاست مصوب مسئول مالی." },
  { name: "دستیار استخراج پیش‌نویس از یادداشت/فایل", state: "در این نسخه فعال نیست" },
  { name: "اتصال حسابداری، بانک، مالیات و پرتال مشتری", state: "در این نسخه فعال نیست" },
];

export default function SettingsPage() {
  const { settings, run, db, reload, toast } = useStore();
  const [tab, setTab] = useState<"general" | "data" | "audit" | "features">("general");
  const [name, setName] = useState("");
  const [people, setPeople] = useState<string[]>([]);
  const [newPerson, setNewPerson] = useState("");
  const [info, setInfo] = useState<Info | null>(null);
  const [restore, setRestore] = useState<{ file: File; data: unknown; counts: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (settings) {
      setName(settings.userName);
      setPeople(settings.people);
    }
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

  const savePeople = (list: string[]) => run({ type: "settings", patch: { people: list } });

  return (
    <>
      <PageHead title="تنظیمات، کاربران و سوابق" />
      <Tabs
        tabs={[
          { key: "general", label: "عمومی و افراد" },
          { key: "data", label: "داده، پشتیبان و بازیابی" },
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
          <Card title="اعضای تیم (برای انتخاب مسئول، تأییدکننده و …)">
            <div className="chips" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
              {people.map((p) => (
                <span className="chip" key={p}>
                  {p}
                  <button aria-label={`حذف ${p}`} onClick={() => savePeople(people.filter((x) => x !== p))}>
                    <X size={12} />
                  </button>
                </span>
              ))}
              {!people.length && <span className="muted small">هنوز کسی ثبت نشده.</span>}
            </div>
            <form
              className="row gap"
              onSubmit={(e) => {
                e.preventDefault();
                if (newPerson.trim()) {
                  savePeople([...people, newPerson.trim()]);
                  setNewPerson("");
                }
              }}
            >
              <input value={newPerson} onChange={(e) => setNewPerson(e.target.value)} placeholder="نام و نقش، مثلاً «سارا — تحلیلگر»" aria-label="نام عضو جدید" />
              <Button type="submit">
                <Plus size={14} /> افزودن
              </Button>
            </form>
          </Card>
        </div>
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
                    <Badge value={f.state} tone={f.state === "فعال" ? "ok" : f.state === "محدود" ? "warn" : "muted"} />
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
            <p>همه رکوردهای فعلی با محتوای «{restore.file.name}» جایگزین می‌شود. پیش از جایگزینی، یک نسخه از وضعیت فعلی در پوشه backups ذخیره می‌شود.</p>
          </div>
          <p className="small">محتوا: {restore.counts || "خالی"}</p>
          <p className="small muted">فایل‌های اسناد در پوشه files باقی می‌مانند و حذف نمی‌شوند.</p>
        </Modal>
      )}
    </>
  );
}
