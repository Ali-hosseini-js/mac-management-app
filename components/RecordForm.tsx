"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ENTITIES, type CollectionKey, type FieldDef } from "@/lib/schema";
import { isIssued } from "@/lib/calc";
import { faDigits } from "@/lib/format";
import type { Rec } from "@/lib/types";
import { useStore } from "./store";
import { Button, Drawer, ReasonDialog } from "./ui";
import { FieldInput } from "./inputs";
import { formLayout } from "@/lib/formLayout";

/** فیلدهای فرم کوتاه «ثبت سریع» (فیلدهای اجباری همیشه نمایش داده می‌شوند) */
export const QUICK_FIELDS: Partial<Record<CollectionKey, string[]>> = {
  actions: ["title", "owner", "due"],
  projects: ["title", "type", "owner"],
  objectives: ["title", "kind", "targetDate"],
  milestones: ["title", "due"],
  events: ["title", "kind", "eventDate"],
  decisions: ["subject", "neededBy"],
  risks: ["description", "kind", "owner"],
  organizations: ["name", "kind", "owner"],
  contacts: ["name", "role", "isTeam"],
  expenses: ["title", "amount", "currency", "date"],
  invoices: ["number", "amount", "currency", "due"],
  receipts: ["title", "amount", "currency", "date"],
  commitments: ["title", "amount", "currency", "due"],
  renewals: ["title", "decisionDue", "amount"],
};

const LAST_PROJECT = "snp.lastProject";
/** آخرین پروژه‌ای که در آن رکورد ثبت شد (فقط برای پیش‌فرض ثبت سریع در همین مرورگر) */
export function lastProject(): string {
  try {
    return localStorage.getItem(LAST_PROJECT) || "";
  } catch {
    return "";
  }
}
function rememberProject(id: string) {
  try {
    localStorage.setItem(LAST_PROJECT, id);
  } catch {
    /* بدون ذخیره محلی هم کار می‌کند */
  }
}

function lockedFields(collection: string, r?: Rec): Record<string, string> {
  if (!r) return {};
  const lock: Record<string, string> = {};
  const why = (keys: string[], msg: string) => keys.forEach((k) => (lock[k] = msg));
  if (collection === "invoices" && isIssued(r)) why(["amount", "adjustments", "currency", "number"], "صورتحساب صادرشده؛ برای اصلاح، ابطال و صورتحساب اصلاحی صادر کنید.");
  if (collection === "expenses" && r.status === "تأییدشده") why(["amount", "currency"], "هزینه تأییدشده؛ برای اصلاح، ابطال و هزینه اصلاحی ثبت کنید.");
  if (collection === "receipts" || collection === "payments") why(["amount", "currency"], "مبلغ ثبت‌شده تغییر نمی‌کند؛ ابطال و ثبت اصلاحی.");
  if (collection === "decisions" && r.status === "مصوب") why(["subject", "decision", "decider", "date"], "تصمیم مصوب؛ از «اصلاح تصمیم» استفاده کنید.");
  return lock;
}

function restrictOptions(collection: string, f: FieldDef, r?: Rec): FieldDef {
  if (f.key !== "status" || !f.options) return f;
  let opts = [...f.options];
  if (["invoices", "expenses"].includes(collection)) opts = opts.filter((o) => o !== "ابطال‌شده" || r?.status === "ابطال‌شده");
  if (collection === "invoices" && r && isIssued(r)) opts = opts.filter((o) => ["صادرشده", "ارسال‌شده"].includes(o));
  if (collection === "decisions") opts = opts.filter((o) => o !== "جایگزین‌شده" || r?.status === "جایگزین‌شده");
  // مسدود شدن فقط با «مسدود کردن» (دلیل و مانع مرتبط)
  if (collection === "actions") opts = opts.filter((o) => o !== "مسدود" || r?.status === "مسدود");
  if (collection === "decisions" && r?.status !== "مصوب") opts = opts.filter((o) => o !== "مصوب");
  return { ...f, options: opts };
}

export function RecordForm() {
  const { form, closeForm, get, run, recs, openRecord, toast } = useStore();
  const ent = form ? ENTITIES[form.collection] : null;
  const existing = form?.id ? get(form.collection, form.id) : undefined;
  const [vals, setValsState] = useState<Record<string, any>>({});
  // آخرین مقادیر به‌صورت هم‌زمان؛ تا ذخیره با ⌘Enter مقدار تازه تایپ‌شده را از دست ندهد
  const valsRef = useRef<Record<string, any>>({});
  const setVals = (next: Record<string, any> | ((s: Record<string, any>) => Record<string, any>)) => {
    valsRef.current = typeof next === "function" ? next(valsRef.current) : next;
    setValsState(valsRef.current);
  };
  const [projectId, setProjectId] = useState<string>("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [badMoney, setBadMoney] = useState<Record<string, boolean>>({});
  const [askReason, setAskReason] = useState<string[] | null>(null);
  const [conflict, setConflict] = useState<string | null>(null);
  const [baseVersion, setBaseVersion] = useState<number>(0);
  const [full, setFull] = useState(true);

  useEffect(() => {
    if (!form) return;
    const init = existing ? { ...existing } : { ...(form.initial || {}) };
    setVals(init);
    setProjectId(existing?.projectId || form.projectId || form.initial?.projectId || "");
    setTouched(false);
    setConflict(null);
    setBaseVersion(existing?.version || 0);
    setFull(!form.quick || !!existing);
    // ثبت سریع با پروژه از پیش انتخاب‌شده: نشانگر مستقیم روی اولین فیلد (مثلاً عنوان) می‌رود
    const pre = existing?.projectId || form.projectId || form.initial?.projectId;
    const first = ENTITIES[form.collection].fields.find((f) => !f.hideInForm && f.required);
    if (form.quick && first && (pre || !ENTITIES[form.collection].project)) {
      requestAnimationFrame(() => document.getElementById(`f-${first.key}`)?.focus());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form]);

  const locks = useMemo(() => (form ? lockedFields(form.collection, existing) : {}), [form, existing]);

  if (!form || !ent) return null;
  const projects = recs("projects");
  const fields = ent.fields.filter((f) => !f.hideInForm);
  const quickKeys = QUICK_FIELDS[form.collection] || [];
  const shown = full ? fields : fields.filter((f) => f.required || quickKeys.includes(f.key));
  const hiddenCount = fields.length - shown.length;
  // فرم کامل: فیلدهای اصلی باز، بقیه در بخش‌های بسته؛ فرم کوتاه: همه فیلدهای نمایش‌داده در یک بخش
  const layout = full ? formLayout(shown) : { main: shown, groups: [] };
  const sections: { name: string; fields: FieldDef[]; collapsed?: boolean }[] = [
    { name: "", fields: layout.main },
    ...layout.groups.map((g) => ({ ...g, collapsed: true })),
  ];
  const filledIn = (fs: FieldDef[]) => fs.filter((f) => vals[f.key] !== undefined && vals[f.key] !== null && vals[f.key] !== "" && !(Array.isArray(vals[f.key]) && !vals[f.key].length) && vals[f.key] !== false).length;

  const missing = fields.filter((f) => f.required && (vals[f.key] === undefined || vals[f.key] === null || vals[f.key] === ""));
  const needProject = !!ent.projectRequired && !projectId;
  const hasBadMoney = Object.values(badMoney).some(Boolean);

  const save = async (reason?: string) => {
    const vals = valsRef.current;
    setTouched(true);
    const missingNow = fields.filter((f) => f.required && (vals[f.key] === undefined || vals[f.key] === null || vals[f.key] === ""));
    if (missingNow.length || needProject || hasBadMoney) return;
    if (existing) {
      const patch: Record<string, any> = {};
      for (const f of fields) {
        if (locks[f.key]) continue;
        if (JSON.stringify(vals[f.key] ?? null) !== JSON.stringify(existing[f.key] ?? null)) patch[f.key] = vals[f.key] ?? null;
      }
      if (ent.project && !existing.projectId && projectId) patch.projectId = projectId;
      if (!Object.keys(patch).length) return closeForm();
      const guarded = fields.filter((f) => f.guarded && patch[f.key] !== undefined && existing[f.key]);
      if (guarded.length && !reason) return setAskReason(guarded.map((f) => f.label));
      setBusy(true);
      const res = await run({ type: "update", collection: form.collection, id: existing.id, baseVersion, patch, reason });
      setBusy(false);
      if (res.ok) {
        form.onSaved?.(res.records![0].record);
        closeForm();
      } else if (res.code === "conflict") {
        setConflict(res.error || "تعارض ویرایش");
      }
    } else {
      const data: Record<string, any> = {};
      for (const f of fields) if (vals[f.key] !== undefined && vals[f.key] !== null && vals[f.key] !== "") data[f.key] = vals[f.key];
      for (const k of ["eventId", "organizationId", "milestoneId"]) if (form.initial?.[k] && data[k] === undefined) data[k] = form.initial[k];
      if (ent.project && projectId) data.projectId = projectId;
      setBusy(true);
      const res = await run({ type: "create", collection: form.collection, data, dedupeKey: form.initial?.dedupeKey }, { quiet: form.quick });
      setBusy(false);
      if (res.ok) {
        const rec = res.records![0].record;
        const collection = form.collection;
        if (ent.project && projectId) rememberProject(projectId);
        form.onSaved?.(rec);
        closeForm();
        if (form.quick) {
          // در همین صفحه می‌مانیم؛ رکورد با یک کلیک از اعلان باز می‌شود
          if (!res.duplicateOf) toast("ok", `${ent.single} ${rec.id} ثبت شد`, { label: "باز کردن", onClick: () => openRecord(collection, rec.id) });
        } else if (!form.onSaved && form.collection !== "projects") openRecord(form.collection, rec.id);
      }
    }
  };

  const fieldEl = (f: FieldDef) => {
    const id = `f-${f.key}`;
    const invalid = touched && f.required && missing.includes(f);
    const lock = locks[f.key];
    const fd = restrictOptions(form.collection, f, existing);
    return (
      <div key={f.key} className={`field ${f.full || f.type === "textarea" ? "full" : ""}`}>
        <label htmlFor={id}>
          {f.label}
          {f.required && <span className="req"> *</span>}
          {f.guarded && existing?.[f.key] && <span className="hint-inline"> (تغییر با دلیل)</span>}
        </label>
        {lock ? (
          <div className="locked" title={lock}>
            <input id={id} disabled value={typeof vals[f.key] === "number" ? String(vals[f.key]) : vals[f.key] || ""} readOnly />
            <div className="field-hint">{lock}</div>
          </div>
        ) : (
          <FieldInput
            field={fd}
            id={id}
            value={vals[f.key]}
            record={{ ...vals, id: existing?.id }}
            projectId={projectId}
            invalid={invalid}
            onValidity={(ok) => setBadMoney((b) => ({ ...b, [f.key]: !ok }))}
            onChange={(v) => setVals((s) => ({ ...s, [f.key]: v }))}
          />
        )}
        {invalid && <div className="field-error">این فیلد اجباری است.</div>}
        {f.help && <div className="field-hint">{f.help}</div>}
      </div>
    );
  };

  return (
    <>
      <Drawer
        title={existing ? `ویرایش ${ent.single}` : `${ent.single} جدید`}
        subtitle={
          existing ? (
            <span className="mono">{existing.id} · نسخه {existing.version}</span>
          ) : !full ? (
            "ثبت سریع: فقط فیلدهای اصلی. بقیه را بعداً یا با «همه فیلدها» تکمیل کنید."
          ) : (
            "فقط فیلدهای ستاره‌دار اجباری‌اند؛ بقیه را بعداً تکمیل کنید."
          )
        }
        onClose={closeForm}
        autoFocus
        footer={
          <>
            <span className="foot-note">
              {touched && (missing.length || needProject) ? (
                <span className="err-text">
                  {needProject ? "پروژه را انتخاب کنید. " : ""}
                  {missing.length ? `فیلدهای اجباری: ${missing.map((m) => m.label).join("، ")}` : ""}
                </span>
              ) : (
                <kbd>⌘ Enter</kbd>
              )}
            </span>
            <Button onClick={closeForm}>انصراف</Button>
            <Button variant="primary" disabled={busy} onClick={() => save()}>
              {busy ? "در حال ذخیره…" : existing ? "ذخیره تغییرات" : "ثبت"}
            </Button>
          </>
        }
      >
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              save();
            }
          }}
        >
          {conflict && (
            <div className="alert alert-warn">
              <p>{conflict}</p>
              <Button
                size="sm"
                onClick={() => {
                  const cur = get(form.collection, form.id!);
                  if (cur) {
                    setVals({ ...cur });
                    setBaseVersion(cur.version);
                  }
                  setConflict(null);
                }}
              >
                بارگذاری نسخه جدید (تغییرات شما کنار گذاشته می‌شود)
              </Button>
            </div>
          )}
          {ent.project && (
            <div className="field full">
              <label htmlFor="f-project">
                پروژه {ent.projectRequired && <span className="req">*</span>}
              </label>
              <select id="f-project" value={projectId} disabled={(!!existing && (!!existing.projectId || !!ent.finance)) || !!form.projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">{ent.projectRequired ? "— انتخاب پروژه —" : "سطح شرکت (بدون پروژه)"}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id} — {p.title}
                  </option>
                ))}
              </select>
              {ent.projectRequired && !projects.length && <div className="field-hint">ابتدا یک پروژه بسازید.</div>}
            </div>
          )}
          {sections.map((s) =>
            s.collapsed ? (
              <details key={s.name} className="form-group">
                <summary>
                  {s.name}
                  <span className="muted small">
                    {" "}
                    · {faDigits(s.fields.length)} فیلد
                    {filledIn(s.fields) ? ` · ${faDigits(filledIn(s.fields))} مقدار ثبت‌شده` : ""}
                  </span>
                </summary>
                <div className="grid-form">{s.fields.map(fieldEl)}</div>
              </details>
            ) : (
              s.fields.length > 0 && (
                <fieldset key="main" className="form-section">
                  <div className="grid-form">{s.fields.map(fieldEl)}</div>
                </fieldset>
              )
            ),
          )}
          {hiddenCount > 0 && (
            <div className="more-fields">
              <Button size="sm" variant="ghost" onClick={() => setFull(true)}>
                همه فیلدها ({faDigits(hiddenCount)} فیلد دیگر)
              </Button>
            </div>
          )}
          <button type="submit" hidden />
        </form>
      </Drawer>
      {askReason && (
        <ReasonDialog
          title="تغییر برنامه مبنا"
          message={`شما «${askReason.join("، ")}» را تغییر می‌دهید. مبنای قبلی در تاریخچه می‌ماند.`}
          label="دلیل تغییر مبنا"
          confirmText="ذخیره با دلیل"
          onClose={() => setAskReason(null)}
          onConfirm={async (r) => {
            setAskReason(null);
            await save(r);
          }}
        />
      )}
    </>
  );
}
