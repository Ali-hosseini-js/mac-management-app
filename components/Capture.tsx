"use client";
import React, { useEffect, useRef, useState } from "react";
import { Paperclip, Sparkles, ListPlus } from "lucide-react";
import type { ExtractResult } from "@/lib/types";
import { faDigits } from "@/lib/format";
import { useStore, api } from "./store";
import { Button, Modal } from "./ui";
import { Review } from "./Review";

export const CAPTURE_EVENT = "snp:capture";
export function openCapture(detail: { files?: File[]; text?: string; projectId?: string } = {}) {
  window.dispatchEvent(new CustomEvent(CAPTURE_EVENT, { detail }));
}

export async function previewFile(file: File, projectId?: string): Promise<{ ok: boolean; result?: ExtractResult; fileName?: string; error?: string }> {
  const q = new URLSearchParams({ name: file.name });
  if (projectId) q.set("projectId", projectId);
  try {
    const res = await fetch(`/api/import/file?${q}`, { method: "PUT", headers: { "x-vetbi": "1", "Content-Type": "application/octet-stream" }, body: file });
    return await res.json();
  } catch {
    return { ok: false, error: "ارتباط با سرور محلی برقرار نشد." };
  }
}

export async function previewText(text: string, opts: { projectId?: string; title?: string; kind?: string } = {}): Promise<{ ok: boolean; result?: ExtractResult; error?: string }> {
  return api.post("/api/import/preview", { text, ...opts });
}

/** ثبت سریع سراسری: یک جمله، متن چسبانده یا فایل → پیش‌نمایش → تأیید */
export function CaptureModal({ initial, onClose }: { initial: { files?: File[]; text?: string; projectId?: string }; onClose: () => void }) {
  const { run, recs, toast } = useStore();
  const [text, setText] = useState(initial.text || "");
  const [projectId, setProjectId] = useState(initial.projectId || "");
  const [queue, setQueue] = useState<File[]>(initial.files || []);
  const [current, setCurrent] = useState<{ result: ExtractResult; fileName?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  const nextFile = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    const [f, ...rest] = files;
    const res = await previewFile(f, projectId || undefined);
    setBusy(false);
    setQueue(rest);
    if (res.ok && res.result) setCurrent({ result: res.result, fileName: res.fileName });
    else {
      toast("error", `${f.name}: ${res.error || "خوانده نشد"}`);
      if (rest.length) nextFile(rest);
    }
  };
  useEffect(() => {
    if (initial.files?.length) nextFile(initial.files);
    else requestAnimationFrame(() => area.current?.focus());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const analyze = async () => {
    if (!text.trim()) return;
    setBusy(true);
    const res = await previewText(text, { projectId: projectId || undefined });
    setBusy(false);
    if (res.ok && res.result) setCurrent({ result: res.result });
    else toast("error", res.error || "تحلیل انجام نشد");
  };
  const saveAsAction = async () => {
    const title = text.trim().split(/\r?\n/)[0].slice(0, 200);
    if (!title) return;
    setBusy(true);
    const res = await run({ type: "create", collection: "actions", data: { title, ...(projectId ? { projectId } : {}) } }, { okText: "اقدام ثبت شد (مسئول و موعد: نامعلوم)" });
    setBusy(false);
    if (res.ok) onClose();
  };

  return (
    <Modal title={current ? "بازبینی پیش از ثبت" : "ثبت سریع"} onClose={onClose} wide>
      {current ? (
        <>
          {(queue.length > 0 || done > 0) && <p className="muted small">فایل {faDigits(done + 1)} از {faDigits(done + 1 + queue.length)}</p>}
          <Review
            result={current.result}
            fileName={current.fileName}
            onCancel={() => (queue.length ? (setCurrent(null), setDone((d) => d + 1), nextFile(queue)) : onClose())}
            onDone={() => {
              if (queue.length) {
                setCurrent(null);
                setDone((d) => d + 1);
                nextFile(queue);
              } else onClose();
            }}
          />
        </>
      ) : (
        <div className="capture">
          <textarea
            ref={area}
            className="capture-text"
            rows={Math.min(12, Math.max(2, text.split("\n").length))}
            placeholder="یک جمله بنویسید یا گزارش را بچسبانید… مثلاً: «رضا باید پیش‌نویس تفاهم‌نامه را تا ۲۰ آذر بفرستد»"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                saveAsAction();
              } else if (e.key === "Enter" && !e.shiftKey && !text.includes("\n")) {
                e.preventDefault();
                analyze();
              }
            }}
            aria-label="متن ثبت سریع"
          />
          <div className="row gap wrap capture-bar">
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} aria-label="پروژه (اختیاری)">
              <option value="">پروژه: خودکار از متن / سطح شرکت</option>
              {recs("projects").map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <input
              ref={fileInput}
              type="file"
              hidden
              multiple
              accept=".md,.markdown,.txt,.json,.html,.htm,.docx,.pdf"
              onChange={(e) => {
                const files = [...(e.target.files || [])];
                if (files.length) nextFile(files);
              }}
            />
            <Button size="sm" variant="ghost" onClick={() => fileInput.current?.click()} disabled={busy}>
              <Paperclip size={14} /> فایل
            </Button>
            <span className="spacer" />
            <Button size="sm" onClick={saveAsAction} disabled={busy || !text.trim()} title="⌘ Enter — فقط عنوان؛ مسئول و موعد نامعلوم">
              <ListPlus size={14} /> فقط اقدام
            </Button>
            <Button size="sm" variant="primary" onClick={analyze} disabled={busy || !text.trim()} data-testid="capture-analyze">
              <Sparkles size={14} /> {busy ? "در حال تحلیل…" : "تحلیل و پیش‌نمایش"}
            </Button>
          </div>
          <p className="muted small">
            <kbd>Enter</kbd> تحلیل · <kbd>⌘ Enter</kbd> ثبت مستقیم اقدام · <kbd>Shift Enter</kbd> سطر بعد. تحلیل روی همین لپ‌تاپ انجام می‌شود و متن به هیچ سرویس بیرونی ارسال نمی‌شود.
          </p>
        </div>
      )}
    </Modal>
  );
}
