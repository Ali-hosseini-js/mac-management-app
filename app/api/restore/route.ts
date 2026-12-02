import { NextResponse } from "next/server";
import { guard } from "@/lib/server/guard";
import { restoreDB } from "@/lib/server/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const g = guard(req, true);
  if (g) return g;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "فایل JSON قابل خواندن نیست." }, { status: 400 });
  }
  const res = await restoreDB(body);
  return NextResponse.json(res, { status: res.ok ? 200 : 422 });
}
