"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, Download, ArrowUpDown } from "lucide-react";
import { ENTITIES, stageLabel, type CollectionKey } from "@/lib/schema";
import { isOverdue, nextAction } from "@/lib/calc";
import { fmtDate, fmtMoney, type Currency } from "@/lib/format";
import type { Rec } from "@/lib/types";
import { useStore } from "./store";
import { Button, Empty } from "./ui";
import { FieldValue, RecLink } from "./display";
import { recTitle } from "./inputs";

/** خروجی CSV ایمن (جلوگیری از اجرای فرمول در Excel) */
export function toCsv(rows: string[][]) {
  const cell = (v: string) => {
    let s = v ?? "";
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

export function downloadText(name: string, text: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function EntityList({
  collection,
  projectId,
  filter,
  compact,
  hideNew,
  initial,
}: {
  collection: CollectionKey;
  projectId?: string;
  filter?: (r: Rec) => boolean;
  compact?: boolean;
  hideNew?: boolean;
  initial?: Record<string, any>;
}) {
  const { recs, openRecord, openForm, settings, get, db } = useStore();
  const router = useRouter();
  const ent = ENTITIES[collection];
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [proj, setProj] = useState("");
  const [owner, setOwner] = useState("");
  const [archived, setArchived] = useState(false);
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);

  const cols = ent.fields.filter((f) => f.list).slice(0, compact ? 5 : 7);
  const ownerKey = ["owner", "manager"].find((k) => ent.fields.some((f) => f.key === k));
  const all = recs(collection, { archived });

  const rows = useMemo(() => {
    let list = all.filter((r) => (archived ? r.archived : !r.archived));
    if (projectId) list = list.filter((r) => r.projectId === projectId);
    if (filter) list = list.filter(filter);
    if (proj) list = list.filter((r) => r.projectId === proj);
    if (status && ent.statusField) list = list.filter((r) => (r[ent.statusField!] || "") === status);
    if (owner && ownerKey) list = list.filter((r) => (r[ownerKey] || "") === owner);
    if (q.trim()) {
      const t = q.trim().toLowerCase();
      list = list.filter((r) =>
        Object.entries(r).some(([k, v]) => typeof v === "string" && !["createdAt", "updatedAt"].includes(k) && v.toLowerCase().includes(t)),
      );
    }
    if (sort) {
      list = [...list].sort((a, b) => {
        const av = a[sort.key] ?? "";
        const bv = b[sort.key] ?? "";
        if (av === "" && bv !== "") return 1;
        if (bv === "" && av !== "") return -1;
        return (typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv), "fa")) * sort.dir;
      });
    } else {
      list = [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return list;
  }, [all, archived, projectId, filter, proj, status, owner, q, sort, ent.statusField, ownerKey]);

  const statusField = ent.statusField ? ent.fields.find((f) => f.key === ent.statusField) : undefined;
  const owners = ownerKey ? [...new Set(all.map((r) => r[ownerKey]).filter(Boolean))] : [];

  const open = (r: Rec) => (collection === "projects" ? router.push(`/projects/${r.id}`) : openRecord(collection, r.id));

  const exportCsv = () => {
    const fields = ent.fields;
    const head = ["شناسه", ...(ent.project ? ["پروژه"] : []), ...fields.map((f) => f.label), "آخرین تغییر"];
    const body = rows.map((r) => [
      r.id,
      ...(ent.project ? [r.projectId || ""] : []),
      ...fields.map((f) => {
        if (collection === "projects" && f.key === "nextAction" && db) return nextAction(db, r).text || "";
        const v = r[f.key];
        if (v === undefined || v === null || v === "") return "";
        if (f.type === "date") return fmtDate(v);
        if (f.type === "money") return fmtMoney(v, (r.currency as Currency) || "IRR", settings?.irrUnit, true);
        if (f.type === "ref") return `${v} ${recTitle(f.ref!, get(f.ref!, v))}`;
        if (f.key === "stage") return stageLabel(v);
        if (Array.isArray(v)) return v.join("، ");
        return String(v);
      }),
      fmtDate(r.updatedAt.slice(0, 10)),
    ]);
    downloadText(`${ent.label}-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([head, ...body]));
  };

  return (
    <div className="entity-list">
      <div className="toolbar">
        <div className="search-box">
          <Search size={15} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`جست‌وجو در ${ent.label}`} aria-label="جست‌وجو" />
        </div>
        {!projectId && ent.project && (
          <select value={proj} onChange={(e) => setProj(e.target.value)} aria-label="فیلتر پروژه">
            <option value="">همه پروژه‌ها</option>
            {recs("projects").map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} — {p.title}
              </option>
            ))}
          </select>
        )}
        {statusField?.options && (
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="فیلتر وضعیت">
            <option value="">همه {statusField.label === "وضعیت" ? "وضعیت‌ها" : statusField.label}</option>
            {statusField.options.map((o) => (
              <option key={o} value={o}>
                {collection === "projects" && statusField.key === "stage" ? stageLabel(o) : o}
              </option>
            ))}
          </select>
        )}
        {owners.length > 0 && (
          <select value={owner} onChange={(e) => setOwner(e.target.value)} aria-label="فیلتر مسئول">
            <option value="">همه مسئولان</option>
            {owners.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        )}
        <label className="check small">
          <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} /> بایگانی‌شده‌ها
        </label>
        <span className="spacer" />
        <Button size="sm" variant="ghost" onClick={exportCsv} title="خروجی CSV">
          <Download size={14} /> CSV
        </Button>
        {!hideNew && (
          <Button size="sm" variant="primary" onClick={() => openForm({ collection, projectId, initial })}>
            <Plus size={14} /> {ent.single} جدید
          </Button>
        )}
      </div>
      {rows.length === 0 ? (
        all.length === 0 && !archived ? (
          <Empty title={`${ent.label}: هنوز چیزی ثبت نشده`} text={ent.empty} />
        ) : (
          <Empty text="موردی با این فیلترها پیدا نشد." />
        )
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>شناسه</th>
                {ent.project && !projectId && <th>پروژه</th>}
                {cols.map((c) => (
                  <th key={c.key}>
                    <button className="th-sort" onClick={() => setSort((s) => (s?.key === c.key ? (s.dir === 1 ? { key: c.key, dir: -1 } : null) : { key: c.key, dir: 1 }))}>
                      {c.label}
                      <ArrowUpDown size={11} className={sort?.key === c.key ? "on" : ""} />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const late = isOverdue(r[ent.dateField || "due"], r[ent.statusField || "status"]);
                return (
                  <tr
                    key={r.id}
                    tabIndex={0}
                    className={`${late ? "row-late" : ""} ${r.archived ? "row-archived" : ""} ${r.status === "ابطال‌شده" ? "row-void" : ""}`}
                    onClick={() => open(r)}
                    onKeyDown={(e) => e.key === "Enter" && open(r)}
                  >
                    <td className="mono">{r.id}</td>
                    {ent.project && !projectId && (
                      <td onClick={(e) => e.stopPropagation()}>
                        <RecLink collection="projects" id={r.projectId} short />
                      </td>
                    )}
                    {cols.map((c) => (
                      <td key={c.key} className={c.type === "textarea" ? "clip" : ""}>
                        <FieldValue field={c} record={r} collection={collection} />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="list-foot muted small">{rows.length.toLocaleString("fa-IR")} مورد</div>
    </div>
  );
}
