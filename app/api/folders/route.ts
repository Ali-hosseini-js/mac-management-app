import crypto from "node:crypto";
import fsp from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { guard, noStore } from "@/lib/server/guard";
import { loadDB, mutate } from "@/lib/server/store";
import { FolderError, safeFolderFile, scanFolder, validateFolderPath } from "@/lib/server/folders";
import { readImportFile } from "@/lib/server/readers";
import { extract } from "@/lib/extract/extract";
import { todayIso } from "@/lib/jalali";
import type { AuditEvent } from "@/lib/types";
import { OpError } from "@/lib/server/ops";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const g = guard(req, false);
  if (g) return g;
  const db = await loadDB();
  return NextResponse.json({ ok: true, folders: db.settings.folders }, { headers: noStore });
}

/**
 * action: add {path,label} | remove {id} | scan {id} | preview {id, rel}
 * پوشه‌ها فقط خوانده می‌شوند؛ هیچ فایلی تغییر نمی‌کند.
 */
export async function POST(req: Request) {
  const g = guard(req, true);
  if (g) return g;
  let body: { action?: string; path?: string; label?: string; id?: string; rel?: string; opId?: string; projectId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "بدنه نامعتبر" }, { status: 400 });
  }
  const opId = typeof body.opId === "string" && body.opId ? body.opId : crypto.randomUUID();
  const audit = (db: { audit: AuditEvent[]; settings: { userName: string } }, now: string, summary: string) =>
    db.audit.push({ id: crypto.randomUUID(), at: now, by: db.settings.userName, op: "settings", collection: "settings", summary });
  try {
    if (body.action === "add") {
      const real = await validateFolderPath(body.path || "");
      const res = await mutate(opId, (db, now) => {
        if (db.settings.folders.some((f) => f.path === real)) throw new OpError("invalid", "این پوشه قبلاً اضافه شده است.");
        if (db.settings.folders.length >= 20) throw new OpError("invalid", "حداکثر ۲۰ پوشه.");
        const label = (body.label || path.basename(real)).trim().slice(0, 80);
        db.settings.folders.push({ id: crypto.randomUUID(), label, path: real, addedAt: now, files: {} });
        audit(db, now, `پیوند فقط‌خواندنی به پوشه «${label}» (${real})`);
        return { ok: true, settings: db.settings };
      });
      return NextResponse.json(res, { headers: noStore });
    }
    if (body.action === "remove") {
      const res = await mutate(opId, (db, now) => {
        const f = db.settings.folders.find((x) => x.id === body.id);
        if (!f) throw new OpError("invalid", "پوشه پیدا نشد.");
        db.settings.folders = db.settings.folders.filter((x) => x.id !== f.id);
        audit(db, now, `حذف پیوند پوشه «${f.label}» (فایل‌های پوشه دست‌نخورده‌اند)`);
        return { ok: true, settings: db.settings };
      });
      return NextResponse.json(res, { headers: noStore });
    }
    if (body.action === "scan") {
      const db0 = await loadDB();
      const f0 = db0.settings.folders.find((x) => x.id === body.id);
      if (!f0) throw new FolderError("پوشه پیدا نشد.");
      let scan: Awaited<ReturnType<typeof scanFolder>> | null = null;
      let scanError: string | undefined;
      try {
        scan = await scanFolder(f0);
      } catch (e) {
        scanError = (e as Error).message;
      }
      const res = await mutate(opId, (db, now) => {
        const f = db.settings.folders.find((x) => x.id === body.id);
        if (!f) throw new OpError("invalid", "پوشه پیدا نشد.");
        f.lastScanAt = now;
        f.lastScanError = scanError ? "پوشه قابل خواندن نیست؛ ممکن است جابه‌جا یا حذف شده باشد." : undefined;
        if (scan) f.files = scan.files;
        return { ok: true, settings: db.settings };
      });
      return NextResponse.json({ ...res, scan: scan && { scanned: scan.scanned, added: scan.added, changed: scan.changed, unchanged: scan.unchanged, removed: scan.removed, hashed: scan.hashed, truncated: scan.truncated }, scanError }, { headers: noStore });
    }
    if (body.action === "preview") {
      const db = await loadDB();
      const f = db.settings.folders.find((x) => x.id === body.id);
      if (!f) throw new FolderError("پوشه پیدا نشد.");
      const abs = await safeFolderFile(f, body.rel || "");
      const buf = await fsp.readFile(abs);
      const read = readImportFile(path.basename(abs), buf);
      if (!read.ok) return NextResponse.json({ ok: false, error: read.error }, { status: 422 });
      const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
      const result = extract(db, { text: read.text, lines: read.lines, sourceKind: "فایل پوشه محلی", sourceTitle: read.title, sha256, capture: todayIso(), projectId: body.projectId || undefined });
      result.warnings.unshift(...read.warnings);
      return NextResponse.json({ ok: true, result, fileName: path.basename(abs), folderRef: { folderId: f.id, rel: body.rel } }, { headers: noStore });
    }
    return NextResponse.json({ ok: false, error: "عملیات ناشناخته" }, { status: 400 });
  } catch (e) {
    if (e instanceof FolderError) return NextResponse.json({ ok: false, error: e.message }, { status: 422 });
    console.error(e);
    return NextResponse.json({ ok: false, error: "خطای داخلی" }, { status: 500 });
  }
}
