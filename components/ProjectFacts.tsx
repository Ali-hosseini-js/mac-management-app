"use client";
// نمایش «اقدام بعدی»، «خروجی بعد» و «منتظر چه کسی» از یک مرجع: کارها و خروجی‌های ثبت‌شده.
import React from "react";
import { useStore } from "./store";
import { DueText, RecLink } from "./display";
import { nextAction, nextOutput, waitingOn } from "@/lib/calc";
import { faDigits } from "@/lib/format";
import type { Rec } from "@/lib/types";

const Unset = ({ text = "تعیین‌نشده" }: { text?: string }) => <span className="unset">{text}</span>;

export function NextActionText({ p, withLink = true }: { p: Rec; withLink?: boolean }) {
  const { db } = useStore();
  if (!db) return null;
  const n = nextAction(db, p);
  if (n.source === "none") return <Unset text="کار بازی ثبت نشده" />;
  return (
    <span>
      {n.text} <DueText due={n.due} />
      {n.source === "task" && withLink && (
        <span className="muted small">
          {" "}
          · <RecLink collection="tasks" id={n.taskId} short />
        </span>
      )}
      {n.source === "manual" && <span className="muted small"> · دستی (کار بازی ثبت نشده)</span>}
    </span>
  );
}

export function NextOutputText({ p }: { p: Rec }) {
  const { db } = useStore();
  if (!db) return null;
  const n = nextOutput(db, p);
  if (n.source === "none") return <Unset text="خروجی بازی ثبت نشده" />;
  if (n.source === "manual") return <span>{n.text} <span className="muted small">· دستی (خروجی بازی ثبت نشده)</span></span>;
  return (
    <span>
      <RecLink collection="deliverables" id={n.deliverableId} /> <DueText due={n.due} />
    </span>
  );
}

export function WaitingOnText({ p }: { p: Rec }) {
  const { db } = useStore();
  if (!db) return null;
  const w = waitingOn(db, p);
  return (
    <span>
      <strong>{w.who}</strong>
      {w.customer.length > 0 && (
        <span className="small">
          {" "}
          — {faDigits(w.customer.length)} مورد:{" "}
          <span className="ref-list">
            {w.customer.slice(0, 4).map((x) => (
              <RecLink key={x.rec.id} collection={x.collection} id={x.rec.id} short />
            ))}
          </span>
        </span>
      )}
      {w.blockers.length > 0 && (
        <span className="small">
          {" "}
          · مانع باز:{" "}
          <span className="ref-list">
            {w.blockers.slice(0, 4).map((b) => (
              <RecLink key={b.id} collection="risks" id={b.id} short />
            ))}
          </span>
        </span>
      )}
    </span>
  );
}
