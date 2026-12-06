import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { guard, noStore } from "@/lib/server/guard";
import { loadDB } from "@/lib/server/store";
import { extract } from "@/lib/extract/extract";
import { IMPORT_MAX_BYTES, readImportFile } from "@/lib/server/readers";
import { safeName } from "@/lib/server/files";
import { todayIso } from "@/lib/jalali";

export const dynamic = "force-dynamic";

/** پیش‌نمایش استخراج از فایل (MD، TXT، DOCX، PDF، خروجی تلگرام). فایل در این مرحله ذخیره نمی‌شود. */
export async function PUT(req: Request) {
  const g = guard(req, true);
  if (g) return g;
  const q = new URL(req.url).searchParams;
  const name = safeName(q.get("name") || "");
  if (!name) return NextResponse.json({ ok: false, error: "نام فایل مشخص نیست." }, { status: 400 });
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > IMPORT_MAX_BYTES) return NextResponse.json({ ok: false, error: "حجم فایل بیش از ۲۰ مگابایت است." }, { status: 413 });
  const buf = Buffer.from(await req.arrayBuffer());
  const read = readImportFile(name, buf);
  if (!read.ok) return NextResponse.json({ ok: false, error: read.error }, { status: 422 });
  const db = await loadDB();
  // اثر منبع از محتوای خام فایل: ورود دوباره همان فایل تشخیص داده می‌شود
  const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
  const result = extract(db, {
    text: read.text,
    lines: read.lines,
    sourceKind: read.kind,
    sourceTitle: read.title,
    sha256,
    capture: todayIso(),
    projectId: q.get("projectId") || undefined,
  });
  result.warnings.unshift(...read.warnings);
  return NextResponse.json({ ok: true, result, fileName: name }, { headers: noStore });
}
