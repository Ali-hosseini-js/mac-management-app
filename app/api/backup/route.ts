import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { NextResponse } from "next/server";
import { guard } from "@/lib/server/guard";
import { loadDB, publicDB, withLock } from "@/lib/server/store";
import { BACKUP_DIR, DATA_DIR } from "@/lib/server/paths";

export const dynamic = "force-dynamic";

/** خروجی کامل JSON (همه رکوردها، روابط و سوابق) */
export async function GET(req: Request) {
  const g = guard(req, false);
  if (g) return g;
  const db = await loadDB();
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const full = { ...publicDB(db), audit: db.audit };
  return new Response(JSON.stringify(full, null, 1), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="snp-backup-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

/** پشتیبان کامل zip (داده + همه فایل‌ها) در پوشه backups */
export async function POST(req: Request) {
  const g = guard(req, true);
  if (g) return g;
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const name = `full-backup-${stamp}.zip`;
  const out = path.join(BACKUP_DIR, name);
  try {
    await withLock(
      () =>
        new Promise<void>((res, rej) =>
          execFile("/usr/bin/zip", ["-r", "-q", out, "db.json", "files"], { cwd: DATA_DIR }, (e) => (e ? rej(e) : res())),
        ),
    );
    const size = fs.statSync(out).size;
    return NextResponse.json({ ok: true, name, size });
  } catch {
    return NextResponse.json({ ok: false, error: "ساخت پشتیبان کامل انجام نشد." }, { status: 500 });
  }
}
