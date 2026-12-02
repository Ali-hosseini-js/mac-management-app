"use client";
import React, { useRef, useState } from "react";
import { Upload, FileText, FolderOpen, ExternalLink, GripVertical, NotebookPen, Search } from "lucide-react";
import { useStore } from "./store";
import { Badge, Button, Empty } from "./ui";
import { ENTITIES } from "@/lib/schema";
import { fmtBytes, fmtDateTime, faDigits } from "@/lib/format";
import type { DocVersion, Rec } from "@/lib/types";
import { dragOut, fileAction } from "./extras";
import { RecLink } from "./display";

export function DocumentsPanel({ projectId }: { projectId?: string }) {
  const { recs, upload, toast, openRecord, openForm } = useStore();
  const [proj, setProj] = useState(projectId || "");
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const cats = ENTITIES.documents.fields.find((f) => f.key === "category")!.options!;
  const target = projectId || proj;

  const docs = recs("documents")
    .filter((d) => (!projectId || d.projectId === projectId) && (!proj || d.projectId === proj) && (!cat || d.category === cat))
    .filter((d) => {
      if (!q.trim()) return true;
      const t = q.trim().toLowerCase();
      return [d.title, d.description, d.id, ...(d.versions || []).map((v: DocVersion) => v.fileName)].join(" ").toLowerCase().includes(t);
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const send = async (files: File[]) => {
    if (!target) {
      toast("error", "ابتدا پروژه مقصد را انتخاب کنید.");
      return;
    }
    for (const f of files) {
      setBusy(f.name);
      const res = await upload(f, { projectId: target, category: cat || undefined });
      if (res.ok) toast("ok", `«${f.name}» ذخیره شد`);
      else toast(res.code === "duplicate" ? "info" : "error", `${f.name}: ${res.error}`);
    }
    setBusy(null);
  };

  return (
    <div>
      <div
        className={`dropzone ${over ? "over" : ""}`}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            e.stopPropagation();
            setOver(true);
          }
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOver(false);
          send([...e.dataTransfer.files]);
        }}
      >
        <Upload size={26} />
        <p>
          {busy ? (
            <>در حال ذخیره «{busy}»…</>
          ) : (
            <>
              فایل‌ها را از Finder اینجا بکشید یا{" "}
              <button className="rec-link" onClick={() => input.current?.click()}>
                انتخاب کنید
              </button>
              . فایل‌ها روی همین لپ‌تاپ در پوشه پروژه ذخیره می‌شوند.
            </>
          )}
        </p>
        {!projectId && (
          <select value={proj} onChange={(e) => setProj(e.target.value)} aria-label="پروژه مقصد" style={{ maxWidth: 320, margin: "0 auto" }}>
            <option value="">— پروژه مقصد / فیلتر —</option>
            {recs("projects").map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} — {p.title}
              </option>
            ))}
          </select>
        )}
        <input
          ref={input}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files) send([...e.target.files]);
            e.target.value = "";
          }}
        />
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={15} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جست‌وجو در عنوان، شرح و نام فایل" aria-label="جست‌وجوی اسناد" />
        </div>
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="دسته">
          <option value="">همه دسته‌ها</option>
          {cats.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <span className="spacer" />
        <Button size="sm" onClick={() => openForm({ collection: "documents", projectId: target || undefined, initial: { category: cat || "دانش اجرایی / درس‌آموخته" } })}>
          <NotebookPen size={14} /> یادداشت / درس‌آموخته
        </Button>
      </div>

      {docs.length === 0 ? (
        <Empty text={ENTITIES.documents.empty} />
      ) : (
        <div className="doc-grid">
          {docs.map((d) => (
            <DocCard key={d.id} d={d} showProject={!projectId} onOpen={() => openRecord("documents", d.id)} toast={toast} />
          ))}
        </div>
      )}
      <p className="muted small">
        برای بردن فایل به برنامه دیگر (Finder، Mail، تلگرام، Word و …) کارت سند را بگیرید و بیرون بکشید؛ یک کپی از نسخه جاری منتقل می‌شود و فایل اصلی دست‌نخورده می‌ماند.
      </p>
    </div>
  );
}

function DocCard({ d, showProject, onOpen, toast }: { d: Rec; showProject: boolean; onOpen: () => void; toast: (k: "ok" | "error" | "info", t: string) => void }) {
  const versions: DocVersion[] = d.versions || [];
  const cur = versions.length ? versions.reduce((a, b) => (a.v > b.v ? a : b)) : null;
  return (
    <div
      className="doc-card"
      draggable={!!cur}
      onDragStart={(e) => cur && dragOut(e, d.id, cur)}
      onClick={onOpen}
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onOpen()}
      title={cur ? "برای کپی در برنامه دیگر بکشید" : undefined}
    >
      <div className="row gap">
        {cur ? <GripVertical size={14} className="grip" /> : null}
        {cur ? <FileText size={18} /> : <NotebookPen size={18} />}
        <strong className="grow" style={{ overflowWrap: "anywhere" }}>
          {d.title}
        </strong>
      </div>
      <div className="row gap wrap small">
        <span className="mono">{d.id}</span>
        <Badge value={d.category} tone="info" />
        {d.confidentiality === "محرمانه" && <Badge value="محرمانه" tone="bad" />}
        {showProject && <RecLink collection="projects" id={d.projectId} short />}
      </div>
      {cur ? (
        <div className="small muted">
          {cur.fileName} · {fmtBytes(cur.size)} · نسخه {faDigits(cur.v)}
          <br />
          {fmtDateTime(cur.at)}
        </div>
      ) : (
        <div className="small muted">{(d.description || "").slice(0, 120)}</div>
      )}
      {cur && (
        <div className="row gap" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" onClick={() => fileAction("open", d.id, cur.v, toast)}>
            <ExternalLink size={14} /> باز کردن
          </Button>
          <Button size="sm" variant="ghost" onClick={() => fileAction("reveal", d.id, cur.v, toast)}>
            <FolderOpen size={14} /> Finder
          </Button>
        </div>
      )}
    </div>
  );
}
