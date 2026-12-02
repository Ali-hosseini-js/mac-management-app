import { NextResponse } from "next/server";
import { execute } from "@/lib/server/store";
import { guard, noStore } from "@/lib/server/guard";
import type { OpRequest } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const g = guard(req, true);
  if (g) return g;
  let body: OpRequest;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, code: "invalid", error: "بدنه درخواست نامعتبر است." }, { status: 400 });
  }
  if (!body?.op || typeof body.op !== "object") {
    return NextResponse.json({ ok: false, code: "invalid", error: "عملیات مشخص نیست." }, { status: 400 });
  }
  try {
    const res = await execute(body.opId, body.op);
    const status = res.ok ? 200 : res.code === "conflict" ? 409 : res.code === "notfound" ? 404 : res.code === "server" ? 500 : 422;
    return NextResponse.json(res, { status, headers: noStore });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: false, code: "server", error: "ذخیره روی دیسک انجام نشد؛ تغییر ثبت نشد." }, { status: 500 });
  }
}
