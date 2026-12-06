import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { guard, noStore } from "@/lib/server/guard";
import { loadDB } from "@/lib/server/store";
import { extract } from "@/lib/extract/extract";
import { todayIso } from "@/lib/jalali";

export const dynamic = "force-dynamic";

/** پیش‌نمایش استخراج از متن چسبانده‌شده یا یادداشت یک‌خطی. چیزی ذخیره نمی‌شود. */
export async function POST(req: Request) {
  const g = guard(req, true);
  if (g) return g;
  let body: { text?: unknown; title?: unknown; kind?: unknown; projectId?: unknown; documentDate?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "بدنه درخواست نامعتبر است." }, { status: 400 });
  }
  const text = typeof body.text === "string" ? body.text : "";
  if (!text.trim()) return NextResponse.json({ ok: false, error: "متنی وارد نشده است." }, { status: 422 });
  if (text.length > 2_000_000) return NextResponse.json({ ok: false, error: "متن بیش از حد طولانی است (حداکثر ۲ میلیون نویسه)." }, { status: 413 });
  const db = await loadDB();
  const sha256 = crypto.createHash("sha256").update(text, "utf8").digest("hex");
  const firstLine = text.trim().split(/\r?\n/)[0].replace(/^#+\s*/, "").slice(0, 80);
  const result = extract(db, {
    text,
    sourceKind: typeof body.kind === "string" && body.kind ? body.kind : text.length < 300 && !text.includes("\n") ? "یادداشت" : "متن چسبانده",
    sourceTitle: typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 150) : firstLine || "یادداشت",
    sha256,
    capture: todayIso(),
    documentDate: typeof body.documentDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.documentDate) ? body.documentDate : undefined,
    projectId: typeof body.projectId === "string" && body.projectId ? body.projectId : undefined,
  });
  return NextResponse.json({ ok: true, result }, { headers: noStore });
}
