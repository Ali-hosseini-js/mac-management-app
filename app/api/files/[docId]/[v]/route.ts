import fs from "node:fs";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { guard } from "@/lib/server/guard";
import { loadDB } from "@/lib/server/store";
import { absFile } from "@/lib/server/files";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ docId: string; v: string }> }) {
  const g = guard(req, false);
  if (g) return g;
  const { docId, v } = await ctx.params;
  const db = await loadDB();
  const doc = db.data.documents.find((d) => d.id === docId);
  const ver = doc?.versions?.find((x: { v: number }) => String(x.v) === v);
  if (!doc || !ver) return NextResponse.json({ ok: false, error: "فایل پیدا نشد." }, { status: 404 });
  const abs = absFile(ver.stored);
  if (!abs || !fs.existsSync(abs)) {
    return NextResponse.json({ ok: false, error: "فایل روی دیسک پیدا نشد (ممکن است جابه‌جا یا حذف شده باشد)." }, { status: 404 });
  }
  const stat = fs.statSync(abs);
  const inline = new URL(req.url).searchParams.get("inline") === "1";
  const encoded = encodeURIComponent(ver.fileName);
  const ascii = ver.fileName.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");
  const body = Readable.toWeb(fs.createReadStream(abs)) as ReadableStream;
  return new Response(body, {
    headers: {
      "Content-Type": ver.mime || "application/octet-stream",
      "Content-Length": String(stat.size),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encoded}`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
    },
  });
}
