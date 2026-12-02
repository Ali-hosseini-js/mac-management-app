"use client";
// مرحله ۲ — یک اقدام به‌جای چند رکورد: مسدود کردن کار، رفع مانع، تصویب درخواست تغییر.
import React, { useState } from "react";
import { useStore } from "./store";
import { Button, Modal } from "./ui";
import { JalaliDateInput, PersonInput } from "./inputs";
import { RecLink } from "./display";
import { todayIso } from "@/lib/jalali";
import type { Rec } from "@/lib/types";

export function BlockTaskDialog({ task, onClose }: { task: Rec; onClose: () => void }) {
  const { run } = useStore();
  const [reason, setReason] = useState("");
  const [owner, setOwner] = useState<string>(task.owner || "");
  const [due, setDue] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      title={`مسدود کردن ${task.id}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button
            variant="danger"
            disabled={!reason.trim() || busy}
            onClick={async () => {
              setBusy(true);
              const res = await run(
                { type: "blockTask", id: task.id, baseVersion: task.version, data: { reason: reason.trim(), owner: owner.trim() || undefined, due: due || undefined } },
                { okText: `${task.id} مسدود شد و مانع ثبت شد` },
              );
              setBusy(false);
              if (res.ok) onClose();
            }}
          >
            {busy ? "در حال ذخیره…" : "مسدود کردن"}
          </Button>
        </>
      }
    >
      <p className="muted-block">
        {task.title}. یک «مانع» با همین دلیل ثبت و به این کار وصل می‌شود؛ با رفع مانع، کار به وضعیت قبلش برمی‌گردد.
      </p>
      <div className="field full">
        <label htmlFor="bt-r">
          چه چیزی کار را متوقف کرده؟ <span className="req">*</span>
        </label>
        <textarea id="bt-r" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
      </div>
      <div className="grid-form">
        <div className="field">
          <label htmlFor="bt-o">مسئول رفع مانع</label>
          <PersonInput id="bt-o" value={owner} onChange={setOwner} />
        </div>
        <div className="field">
          <label>موعد انتظاری رفع</label>
          <JalaliDateInput value={due} onChange={setDue} />
        </div>
      </div>
    </Modal>
  );
}

export function ResolveBlockerDialog({ blocker, onClose }: { blocker: Rec; onClose: () => void }) {
  const { run, get } = useStore();
  const [note, setNote] = useState("");
  const [unblock, setUnblock] = useState(true);
  const [busy, setBusy] = useState(false);
  const blocked = (blocker.blockedTasks || []).map((id: string) => get("tasks", id)).filter((t: Rec | undefined): t is Rec => !!t && t.status === "مسدود");
  return (
    <Modal
      title={`رفع مانع ${blocker.id}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button
            variant="primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const res = await run(
                { type: "resolveBlocker", id: blocker.id, baseVersion: blocker.version, note: note.trim() || undefined, unblock: unblock && blocked.length > 0 },
                { okText: `مانع ${blocker.id} رفع شد` },
              );
              setBusy(false);
              if (res.ok) onClose();
            }}
          >
            {busy ? "در حال ذخیره…" : "رفع مانع"}
          </Button>
        </>
      }
    >
      <p className="muted-block">{blocker.description}</p>
      {blocked.length > 0 && (
        <label className="check">
          <input type="checkbox" checked={unblock} onChange={(e) => setUnblock(e.target.checked)} />
          <span>
            کارهای متوقف به وضعیت قبل برگردند:{" "}
            {blocked.map((t: Rec) => (
              <RecLink key={t.id} collection="tasks" id={t.id} short />
            ))}
            <span className="muted small"> (کاری که مانع باز دیگری دارد، مسدود می‌ماند)</span>
          </span>
        </label>
      )}
      <div className="field full">
        <label htmlFor="rb-n">چطور رفع شد؟</label>
        <textarea id="rb-n" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </Modal>
  );
}

export function ApproveChangeDialog({ change, onClose }: { change: Rec; onClose: () => void }) {
  const { run, settings } = useStore();
  const [decider, setDecider] = useState<string>(settings?.userName || "");
  const [date, setDate] = useState<string | null>(todayIso());
  const [decision, setDecision] = useState<string>(change.description || "");
  const [baseline, setBaseline] = useState<string>(change.newBaseline || "");
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      title={`تصویب درخواست تغییر ${change.id}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button
            variant="primary"
            disabled={!decider.trim() || !decision.trim() || busy}
            onClick={async () => {
              setBusy(true);
              const res = await run(
                { type: "approveChange", id: change.id, baseVersion: change.version, data: { decider: decider.trim(), date: date || undefined, decision: decision.trim(), newBaseline: baseline.trim() || undefined } },
                { okText: `تغییر ${change.id} تصویب شد و تصمیم مصوب ثبت شد` },
              );
              setBusy(false);
              if (res.ok) onClose();
            }}
          >
            {busy ? "در حال ذخیره…" : "تصویب"}
          </Button>
        </>
      }
    >
      <p className="muted-block">
        یک تصمیم مصوب با همین متن ساخته و به درخواست تغییر وصل می‌شود. درخواست‌کننده تغییر نمی‌تواند همان تصمیم‌گیر باشد.
        {change.requester ? ` درخواست‌کننده: ${change.requester}.` : ""}
      </p>
      <div className="field full">
        <label htmlFor="ac-d">
          متن تصمیم <span className="req">*</span>
        </label>
        <textarea id="ac-d" rows={3} value={decision} onChange={(e) => setDecision(e.target.value)} />
      </div>
      <div className="grid-form">
        <div className="field">
          <label htmlFor="ac-p">
            تصمیم‌گیر <span className="req">*</span>
          </label>
          <PersonInput id="ac-p" value={decider} onChange={setDecider} />
        </div>
        <div className="field">
          <label>تاریخ تصمیم</label>
          <JalaliDateInput value={date} onChange={setDate} />
        </div>
        <div className="field full">
          <label htmlFor="ac-b">نسخه مبنای جدید</label>
          <input id="ac-b" value={baseline} onChange={(e) => setBaseline(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}
