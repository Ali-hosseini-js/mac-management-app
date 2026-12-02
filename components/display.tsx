"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import React from "react";
import Link from "next/link";
import { ENTITIES, collectionOfId, stageLabel, type CollectionKey, type FieldDef } from "@/lib/schema";
import { faDigits, fmtDate, fmtMoney, type Currency } from "@/lib/format";
import { isOverdue, nextAction } from "@/lib/calc";
import type { Rec } from "@/lib/types";
import { useStore } from "./store";
import { Badge, Unset } from "./ui";
import { recTitle } from "./inputs";
import { diffDays, todayIso } from "@/lib/jalali";

export function RecLink({ collection, id, short }: { collection: CollectionKey; id?: string; short?: boolean }) {
  const { get, openRecord } = useStore();
  if (!id) return <Unset />;
  const r = get(collection, id);
  if (!r) return <span className="mono">{id}</span>;
  const label = short ? r.id : `${r.id} — ${recTitle(collection, r)}`;
  if (collection === "projects") {
    return (
      <Link className="rec-link" href={`/projects/${r.id}`} onClick={(e) => e.stopPropagation()}>
        {label}
      </Link>
    );
  }
  return (
    <button
      type="button"
      className="rec-link"
      onClick={(e) => {
        e.stopPropagation();
        openRecord(collection, r.id);
      }}
    >
      {label}
    </button>
  );
}

const UNSET_TEXT: Record<string, string> = {
  due: "موعد تعیین نشده",
  owner: "مسئول تعیین نشده",
  manager: "مدیر تعیین نشده",
};

export function DueText({ due, status }: { due?: string; status?: string }) {
  if (!due) return <Unset text="موعد تعیین نشده" />;
  const late = isOverdue(due, status);
  const days = diffDays(due, todayIso());
  return (
    <span className={late ? "late" : days <= 2 && days >= 0 ? "soon" : ""} title={late ? `${faDigits(-days)} روز گذشته` : undefined}>
      {fmtDate(due)}
      {late && <small> (عقب‌افتاده {faDigits(-days)} روز)</small>}
      {!late && days === 0 && <small> (امروز)</small>}
    </span>
  );
}

export function FieldValue({ field, record, collection }: { field: FieldDef; record: Rec; collection: CollectionKey }) {
  const { settings, db } = useStore();
  if (collection === "projects" && field.key === "nextAction" && db) {
    // مرجع واحد: نزدیک‌ترین کار باز؛ متن دستی فقط وقتی کار بازی نیست
    const n = nextAction(db, record);
    if (n.source === "none") return <Unset text="کار بازی ثبت نشده" />;
    return (
      <span>
        {n.text} <DueText due={n.due} />
      </span>
    );
  }
  const v = record[field.key];
  const empty = v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length);
  if (field.key === "stage" && collection === "projects") return <Badge value={stageLabel(v)} tone={v ? "accent" : "muted"} />;
  if (field.type === "date" && (field.key === "due" || field.key === "responseDue" || field.key === "nextActionDue")) {
    return <DueText due={v} status={record[ENTITIES[collection].statusField || "status"]} />;
  }
  if (empty) {
    if (field.type === "bool") return <span>خیر</span>;
    if (field.type === "money") return <Unset />;
    return <Unset text={UNSET_TEXT[field.key] || "تعیین‌نشده"} />;
  }
  if (field.idRef) {
    const c = collectionOfId(v);
    return c ? <RecLink collection={c} id={v} /> : <span className="mono">{v}</span>;
  }
  switch (field.type) {
    case "date":
      return <span>{fmtDate(v)}</span>;
    case "money":
      return <span className="num">{fmtMoney(v, (record.currency as Currency) || "IRR", settings?.irrUnit)}</span>;
    case "number":
      return <span className="num">{faDigits(v)}</span>;
    case "bool":
      return <span>{v ? "بله" : "خیر"}</span>;
    case "select":
      return field.key === "kind" || field.key === "category" || field.key === "type" || field.key === "industry" || field.key === "stage" ? (
        <span>{v}</span>
      ) : (
        <Badge value={v} />
      );
    case "currency":
      return <span>{v === "IRR" ? "ریال" : v === "USD" ? "دلار" : "یورو"}</span>;
    case "ref":
      return <RecLink collection={field.ref!} id={v} />;
    case "refs":
      return (
        <span className="ref-list">
          {(v as string[]).map((id) => (
            <RecLink key={id} collection={field.ref!} id={id} short />
          ))}
        </span>
      );
    case "email":
    case "phone":
      return (
        <span dir="ltr" className="ltr">
          {v}
        </span>
      );
    default:
      return <span className="pre">{String(v)}</span>;
  }
}

export function entityOf(c: CollectionKey) {
  return ENTITIES[c];
}
