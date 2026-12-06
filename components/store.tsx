"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { DB, Op, OpResult, Rec, Settings } from "@/lib/types";
import type { CollectionKey } from "@/lib/schema";

type SaveState = "idle" | "saving" | "saved" | "error" | "offline";

export interface Toast {
  id: number;
  kind: "ok" | "error" | "info";
  text: string;
  action?: { label: string; onClick: () => void };
}

export interface FormRequest {
  collection: CollectionKey;
  id?: string;
  initial?: Record<string, any>;
  projectId?: string;
  onSaved?: (r: Rec) => void;
  /** فرم کوتاه «ثبت سریع»: فقط فیلدهای اصلی، و پس از ثبت در همین صفحه می‌ماند */
  quick?: boolean;
}

interface Store {
  db: DB | null;
  loadError: string | null;
  saveState: SaveState;
  lastSavedAt: string | null;
  settings: Settings | null;
  demo: boolean;
  run: (op: Op, opts?: { quiet?: boolean; okText?: string }) => Promise<OpResult>;
  upload: (file: File, args: { projectId?: string; docId?: string; title?: string; kind?: string; confidentiality?: string }) => Promise<OpResult>;
  reload: () => Promise<void>;
  /** رکوردهای فعال (غیربایگانی) در حالت داده فعلی */
  recs: (c: CollectionKey, opts?: { archived?: boolean }) => Rec[];
  get: (c: CollectionKey, id?: string) => Rec | undefined;
  toasts: Toast[];
  toast: (kind: Toast["kind"], text: string, action?: Toast["action"]) => void;
  dismissToast: (id: number) => void;
  openRecord: (c: CollectionKey, id: string) => void;
  openForm: (r: FormRequest) => void;
  viewing: { collection: CollectionKey; id: string } | null;
  closeRecord: () => void;
  form: FormRequest | null;
  closeForm: () => void;
}

const Ctx = createContext<Store | null>(null);

export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error("StoreProvider missing");
  return s;
};

const HEADERS = { "Content-Type": "application/json", "x-vetbi": "1" };

function newOpId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function opCollection(op: Op): CollectionKey {
  if ("collection" in op) return op.collection;
  switch (op.type) {
    case "reviseDecision":
    case "decide":
      return "decisions";
    case "convertCommitment":
      return "commitments";
    case "orgToProject":
      return "organizations";
    case "blockAction":
    case "completeAction":
    case "rescheduleAction":
      return "actions";
    case "resolveBlocker":
      return "risks";
    case "acceptMilestone":
      return "milestones";
    default:
      return "projects";
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<DB | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [viewing, setViewing] = useState<Store["viewing"]>(null);
  const [form, setForm] = useState<FormRequest | null>(null);
  const pending = useRef(0);
  const dbRef = useRef<DB | null>(null);
  dbRef.current = db;

  const toast = useCallback((kind: Toast["kind"], text: string, action?: Toast["action"]) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, kind, text, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 9000 : action ? 6000 : 3500);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/db", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data: DB = await res.json();
      setDb(data);
      setLoadError(null);
      setSaveState((s) => (s === "offline" ? "idle" : s));
    } catch {
      setLoadError("ارتباط با سرور محلی برقرار نیست. برنامه «SNP» باید روی همین لپ‌تاپ در حال اجرا باشد.");
      setSaveState("offline");
    }
  }, []);

  useEffect(() => {
    reload();
    // اگر در پنجره دیگری تغییری داده شده باشد، با برگشت به این پنجره دریافت می‌شود
    const onFocus = async () => {
      if (pending.current) return;
      try {
        const res = await fetch("/api/db", { cache: "no-store" });
        if (!res.ok) return;
        const data: DB = await res.json();
        if (!dbRef.current || data.rev !== dbRef.current.rev) setDb(data);
        setLoadError(null);
      } catch {
        setSaveState("offline");
      }
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [reload]);

  const merge = useCallback((res: OpResult) => {
    setDb((cur) => {
      if (!cur) return cur;
      const next: DB = { ...cur, data: { ...cur.data }, rev: res.rev ?? cur.rev };
      for (const { collection, record } of res.records || []) {
        const list = [...next.data[collection]];
        const i = list.findIndex((r) => r.id === record.id);
        if (i >= 0) list[i] = record;
        else list.push(record);
        next.data[collection] = list;
      }
      if (res.settings) next.settings = res.settings;
      if (res.audit?.length) {
        const known = new Set(cur.audit.map((a) => a.id));
        next.audit = [...cur.audit, ...res.audit.filter((a) => !known.has(a.id))];
      }
      return next;
    });
  }, []);

  /**
   * ارسال یک عملیات. در قطع شبکه تا ۳ بار با همان opId تلاش می‌شود؛
   * سرور تکرار همان opId را دوباره ثبت نمی‌کند. «ذخیره شد» فقط پس از پاسخ موفق سرور نمایش داده می‌شود.
   */
  const run = useCallback(
    async (op: Op, opts: { quiet?: boolean; okText?: string } = {}): Promise<OpResult> => {
      const opId = newOpId();
      pending.current += 1;
      setSaveState("saving");
      let lastErr: OpResult = { ok: false, code: "server", error: "ارتباط با سرور محلی برقرار نشد؛ تغییر ذخیره نشد." };
      try {
        for (let attempt = 0; attempt < 3; attempt++) {
          let res: Response;
          try {
            res = await fetch("/api/ops", { method: "POST", headers: HEADERS, body: JSON.stringify({ opId, op }) });
          } catch {
            await sleep(600 * (attempt + 1));
            continue; // خطای شبکه: تلاش مجدد با همان opId
          }
          let body: OpResult;
          try {
            body = await res.json();
          } catch {
            lastErr = { ok: false, code: "server", error: "پاسخ سرور قابل خواندن نبود؛ تغییر ذخیره نشد." };
            break;
          }
          if (body.ok) {
            merge(body);
            setSaveState("saved");
            setLastSavedAt(new Date().toISOString());
            if (body.duplicateOf) toast("info", "این مورد قبلاً ثبت شده بود؛ رکورد تکراری ساخته نشد.");
            else if (!opts.quiet) toast("ok", opts.okText || "ذخیره شد");
            return body;
          }
          lastErr = body;
          if (body.conflicts?.length) lastErr = { ...body, error: `${body.error} ${body.conflicts.map((c) => c.message).join(" ")}` };
          if (body.code === "conflict" && body.current) merge({ ok: true, records: [{ collection: opCollection(op), record: body.current }] });
          break;
        }
        setSaveState("error");
        toast("error", lastErr.error || "ذخیره نشد");
        return lastErr;
      } finally {
        pending.current -= 1;
      }
    },
    [merge, toast],
  );

  const upload = useCallback(
    async (file: File, args: { projectId?: string; docId?: string; title?: string; kind?: string; confidentiality?: string }): Promise<OpResult> => {
      const opId = newOpId();
      const q = new URLSearchParams({ opId, name: file.name });
      if (args.projectId) q.set("projectId", args.projectId);
      if (args.docId) q.set("docId", args.docId);
      if (args.title) q.set("title", args.title);
      if (args.kind) q.set("kind", args.kind);
      if (args.confidentiality) q.set("confidentiality", args.confidentiality);
      pending.current += 1;
      setSaveState("saving");
      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          let res: Response;
          try {
            res = await fetch(`/api/files/upload?${q}`, {
              method: "PUT",
              headers: { "x-vetbi": "1", "Content-Type": file.type || "application/octet-stream" },
              body: file,
            });
          } catch {
            await sleep(800);
            continue;
          }
          const body: OpResult = await res.json().catch(() => ({ ok: false, error: "پاسخ نامعتبر" }));
          if (body.ok) {
            merge(body);
            setSaveState("saved");
            setLastSavedAt(new Date().toISOString());
            return body;
          }
          setSaveState(body.code === "duplicate" ? "saved" : "error");
          return body;
        }
        setSaveState("error");
        return { ok: false, error: "ارتباط با سرور قطع شد؛ فایل ذخیره نشد." };
      } finally {
        pending.current -= 1;
      }
    },
    [merge],
  );

  const demo = db?.settings.mode === "demo";

  const recs = useCallback(
    (c: CollectionKey, opts: { archived?: boolean } = {}) =>
      (db?.data[c] || []).filter((r) => r.demo === demo && (opts.archived ? true : !r.archived)),
    [db, demo],
  );
  const get = useCallback((c: CollectionKey, id?: string) => (id ? db?.data[c]?.find((r) => r.id === id) : undefined), [db]);

  const value = useMemo<Store>(
    () => ({
      db,
      loadError,
      saveState,
      lastSavedAt,
      settings: db?.settings || null,
      demo,
      run,
      upload,
      reload,
      recs,
      get,
      toasts,
      toast,
      dismissToast,
      openRecord: (collection, id) => setViewing({ collection, id }),
      viewing,
      closeRecord: () => setViewing(null),
      openForm: (r) => setForm(r),
      form,
      closeForm: () => setForm(null),
    }),
    [db, loadError, saveState, lastSavedAt, demo, run, upload, reload, recs, get, toasts, toast, dismissToast, viewing, form],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const api = {
  async post(url: string, body: unknown) {
    const res = await fetch(url, { method: "POST", headers: HEADERS, body: JSON.stringify(body) });
    return res.json().catch(() => ({ ok: false, error: "پاسخ نامعتبر" }));
  },
};
