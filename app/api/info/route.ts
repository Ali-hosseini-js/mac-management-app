import { NextResponse } from "next/server";
import fsp from "node:fs/promises";
import path from "node:path";
import { BACKUP_DIR, DATA_DIR, FILES_DIR } from "@/lib/server/paths";
import { guard, noStore } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

async function dirSize(dir: string): Promise<{ files: number; bytes: number }> {
  let files = 0, bytes = 0;
  try {
    for (const e of await fsp.readdir(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { const s = await dirSize(p); files += s.files; bytes += s.bytes; }
      else { files += 1; bytes += (await fsp.stat(p)).size; }
    }
  } catch { /* پوشه هنوز ساخته نشده */ }
  return { files, bytes };
}

export async function GET(req: Request) {
  const g = guard(req, false);
  if (g) return g;
  let backups: { name: string; size: number; at: string }[] = [];
  try {
    const names = await fsp.readdir(BACKUP_DIR);
    backups = await Promise.all(names.filter((n) => !n.startsWith(".")).map(async (n) => {
      const s = await fsp.stat(path.join(BACKUP_DIR, n));
      return { name: n, size: s.size, at: s.mtime.toISOString() };
    }));
    backups.sort((a, b) => b.at.localeCompare(a.at));
  } catch { /* */ }
  return NextResponse.json({ dataDir: DATA_DIR, files: await dirSize(FILES_DIR), backups: backups.slice(0, 50) }, { headers: noStore });
}
