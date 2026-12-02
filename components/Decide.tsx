"use client";
// T1.4 — تصمیم از اتاق فرمان: تأیید، رد یا برگشت برای اصلاح بدون باز کردن فرم کامل.
// همان عملیات «ویرایش» و همان قواعد سرور (تأییدکننده، منع تأیید خود، تاریخچه) اجرا می‌شود.
import React, { useState } from "react";
import { Check, X, RotateCcw, FileText } from "lucide-react";
import { useStore } from "./store";
import { Button, Modal } from "./ui";
import { JalaliDateInput, PersonInput, recTitle } from "./inputs";
import { ApproveChangeDialog, ResolveBlockerDialog } from "./Workflows";
import { todayIso } from "@/lib/jalali";
import type { CollectionKey } from "@/lib/schema";
import type { Rec } from "@/lib/types";

type Choice = {
  status: string;
  label: string;
  /** برچسب کوتاه دکمه در فهرست */
  short?: string;
  tone: "ok" | "default" | "danger";
  /** یادداشت یا دلیل اجباری است */
  needsNote: boolean;
};

const CHOICES: Partial<Record<CollectionKey, Choice[]>> = {
  approvals: [
    { status: "تأیید", label: "تأیید", tone: "ok", needsNote: false },
    { status: "نیازمند اصلاح", label: "برگشت برای اصلاح", short: "برگشت", tone: "default", needsNote: true },
    { status: "رد", label: "رد", tone: "danger", needsNote: true },
  ],
  decisions: [
    { status: "مصوب", label: "تصویب", tone: "ok", needsNote: false },
    { status: "لغوشده", label: "لغو", tone: "danger", needsNote: true },
  ],
  // تصویب تغییر از مسیر «تصویب تغییر» (تصمیم مصوب ساخته می‌شود)؛ رد با دلیل
  changes: [
    { status: "مصوب", label: "تصویب", tone: "ok", needsNote: false },
    { status: "رد", label: "رد", tone: "danger", needsNote: true },
  ],
};

const ICON = { ok: Check, default: RotateCcw, danger: X };

/** رفع مانع از اتاق فرمان */
export function ResolveBlockerButton({ rec }: { rec: Rec }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="decide-btns">
        <Button size="sm" className="btn-ok" onClick={() => setOpen(true)}>
          <Check size={13} /> رفع مانع
        </Button>
      </div>
      {open && <ResolveBlockerDialog blocker={rec} onClose={() => setOpen(false)} />}
    </>
  );
}

export function DecideButtons({ collection, rec }: { collection: CollectionKey; rec: Rec }) {
  const { openForm } = useStore();
  const [choice, setChoice] = useState<Choice | null>(null);

  if (collection === "billing") {
    // پیش‌نویس صورتحساب با مبلغ، ارز و پیوند همین مرحله؛ صدور همچنان تأیید جدا می‌خواهد
    return (
      <div className="decide-btns">
        <Button
          size="sm"
          onClick={() =>
            openForm({
              collection: "invoices",
              projectId: rec.projectId,
              initial: { billingId: rec.id, amount: rec.amount, currency: rec.currency },
            })
          }
        >
          <FileText size={13} /> پیش‌نویس صورتحساب
        </Button>
      </div>
    );
  }

  const choices = CHOICES[collection];
  if (!choices) return null;
  return (
    <>
      <div className="decide-btns">
        {choices.map((c) => {
          const Icon = ICON[c.tone];
          return (
            <Button key={c.status} size="sm" variant={c.tone === "danger" ? "danger" : "default"} className={c.tone === "ok" ? "btn-ok" : ""} onClick={() => setChoice(c)}>
              <Icon size={13} /> {c.short || c.label}
            </Button>
          );
        })}
      </div>
      {choice && collection === "changes" && choice.status === "مصوب" ? (
        <ApproveChangeDialog change={rec} onClose={() => setChoice(null)} />
      ) : (
        choice && <DecideDialog collection={collection} rec={rec} choice={choice} onClose={() => setChoice(null)} />
      )}
    </>
  );
}

function DecideDialog({ collection, rec, choice, onClose }: { collection: CollectionKey; rec: Rec; choice: Choice; onClose: () => void }) {
  const { run, settings } = useStore();
  const isApproval = collection === "approvals";
  const [person, setPerson] = useState<string>((isApproval ? rec.approver : rec.decider) || settings?.userName || "");
  const [date, setDate] = useState<string | null>(rec.date || todayIso());
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const personLabel = isApproval ? "تأییدکننده" : "تصمیم‌گیر";
  const needsPerson = isApproval || choice.status === "مصوب";
  const ok = (!needsPerson || person.trim()) && (!choice.needsNote || note.trim());

  const confirm = async () => {
    setBusy(true);
    const patch: Record<string, unknown> = { status: choice.status };
    let reason: string | undefined;
    if (isApproval) {
      patch.approver = person.trim();
      if (note.trim()) patch.note = note.trim();
    } else {
      if (choice.status === "مصوب") {
        patch.decider = person.trim();
        patch.date = date;
      }
      // دلیل لغو در تاریخچه تصمیم ثبت می‌شود
      if (note.trim()) reason = note.trim();
    }
    const res = await run(
      { type: "update", collection, id: rec.id, baseVersion: rec.version, patch, reason },
      { okText: `${rec.id}: ${choice.status}` },
    );
    setBusy(false);
    if (res.ok) onClose();
  };

  return (
    <Modal
      title={`${choice.label}: ${recTitle(collection, rec)}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button variant={choice.tone === "danger" ? "danger" : "primary"} disabled={!ok || busy} onClick={confirm}>
            {busy ? "در حال ذخیره…" : choice.label}
          </Button>
        </>
      }
    >
      <p className="muted-block">
        <span className="mono">{rec.id}</span>
        {isApproval && rec.type ? ` · ${rec.type}` : ""}
        {isApproval && rec.requester ? ` · درخواست‌کننده: ${rec.requester}` : ""}
        {!isApproval && rec.decision ? ` · ${String(rec.decision).slice(0, 160)}` : ""}
        {collection === "changes" && rec.description ? ` · ${String(rec.description).slice(0, 160)}` : ""}
      </p>
      {needsPerson && (
        <div className="field full">
          <label htmlFor="dc-person">
            {personLabel} <span className="req">*</span>
          </label>
          <PersonInput id="dc-person" value={person} onChange={setPerson} />
        </div>
      )}
      {!isApproval && choice.status === "مصوب" && (
        <div className="field">
          <label>تاریخ تصمیم</label>
          <JalaliDateInput value={date} onChange={setDate} />
        </div>
      )}
      <div className="field full">
        <label htmlFor="dc-note">
          {isApproval ? "توضیح تأییدکننده" : "دلیل"} {choice.needsNote && <span className="req">*</span>}
        </label>
        <textarea id="dc-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </Modal>
  );
}
