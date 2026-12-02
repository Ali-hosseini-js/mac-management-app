import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { NextResponse } from "next/server";
import { guard } from "@/lib/server/guard";
import { loadDB } from "@/lib/server/store";
import { absFile } from "@/lib/server/files";
import { BACKUP_DIR, DATA_DIR } from "@/lib/server/paths";

export const dynamic = "force-dynamic";

function openMac(args: string[]) {
  return new Promise<void>((res, rej) => execFile("/usr/bin/open", args, (e) => (e ? rej(e) : res())));
}

/** نمایش فایل در Finder یا باز کردن با برنامه پیش‌فرض macOS */
export async function POST(req: Request) {
  const g = guard(req, true);
  if (g) return g;
  const body = await req.json().catch(() => ({}));
  try {
    if (body.action === "revealData") {
      await openMac([DATA_DIR]);
      return NextResponse.json({ ok: true });
    }
    if (body.action === "revealBackup") {
      const name = path.basename(String(body.name || ""));
      const p = path.join(BACKUP_DIR, name);
      if (!name || !fs.existsSync(p)) return NextResponse.json({ ok: false, error: "فایل پشتیبان پیدا نشد." }, { status: 404 });
      await openMac(["-R", p]);
      return NextResponse.json({ ok: true });
    }
    const db = await loadDB();
    const doc = db.data.documents.find((d) => d.id === body.docId);
    const ver = doc?.versions?.find((x: { v: number }) => x.v === Number(body.v));
    const abs = ver && absFile(ver.stored);
    if (!abs || !fs.existsSync(abs)) return NextResponse.json({ ok: false, error: "فایل روی دیسک پیدا نشد." }, { status: 404 });
    if (body.action === "reveal") await openMac(["-R", abs]);
    else if (body.action === "open") await openMac([abs]);
    else return NextResponse.json({ ok: false, error: "عمل نامعتبر" }, { status: 400 });
    return NextResponse.json({ ok: true, path: abs });
  } catch {
    return NextResponse.json({ ok: false, error: "macOS نتوانست فایل را باز کند." }, { status: 500 });
  }
}
