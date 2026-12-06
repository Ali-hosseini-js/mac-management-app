import { NextResponse } from "next/server";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { guard, noStore } from "@/lib/server/guard";
import { mutate, wasProcessed } from "@/lib/server/store";
import { addDocVersion } from "@/lib/server/ops";
import { FILES_DIR, TMP_DIR } from "@/lib/server/paths";
import { MAX_UPLOAD, blockedType, safeName } from "@/lib/server/files";

export const dynamic = "force-dynamic";

/** بارگذاری جریانی: بدنه درخواست مستقیم روی دیسک نوشته می‌شود (بدون بارگذاری کامل در حافظه) */
export async function PUT(req: Request) {
  const g = guard(req, true);
  if (g) return g;
  const q = new URL(req.url).searchParams;
  const opId = q.get("opId") || "";
  const projectId = q.get("projectId") || "";
  const docId = q.get("docId") || undefined;
  const rawName = q.get("name") || "";
  const fileName = safeName(rawName);
  if (!opId || !rawName) return NextResponse.json({ ok: false, error: "اطلاعات بارگذاری ناقص است." }, { status: 400 });
  if (blockedType(fileName)) {
    return NextResponse.json({ ok: false, code: "invalid", error: "ذخیره فایل اجرایی یا نصبی مجاز نیست." }, { status: 422 });
  }
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_UPLOAD) return NextResponse.json({ ok: false, code: "invalid", error: "حجم فایل بیش از ۱ گیگابایت است." }, { status: 413 });

  const replay = await wasProcessed(opId);
  if (replay) return NextResponse.json(replay, { headers: noStore });

  await fsp.mkdir(TMP_DIR, { recursive: true });
  const tmp = path.join(TMP_DIR, `upload-${crypto.randomUUID()}`);
  const hash = crypto.createHash("sha256");
  let size = 0;
  try {
    if (!req.body) throw new Error("empty");
    const out = fs.createWriteStream(tmp);
    const reader = req.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_UPLOAD) throw new Error("too-big");
      hash.update(value);
      if (!out.write(value)) await new Promise((r) => out.once("drain", r));
    }
    await new Promise<void>((res, rej) => out.end((e?: Error | null) => (e ? rej(e) : res())));
  } catch (e) {
    await fsp.rm(tmp, { force: true });
    const msg = (e as Error).message === "too-big" ? "حجم فایل بیش از ۱ گیگابایت است." : "دریافت فایل کامل نشد؛ چیزی ذخیره نشد.";
    return NextResponse.json({ ok: false, code: "invalid", error: msg }, { status: 422 });
  }

  const sha256 = hash.digest("hex");
  const res = await mutate(opId, (db, now) =>
    addDocVersion(db, now, {
      docId,
      projectId: projectId || undefined,
      title: q.get("title") || fileName.replace(/\.[^.]+$/, ""),
      kind: q.get("kind") || undefined,
      confidentiality: q.get("confidentiality") || undefined,
      note: q.get("note") || undefined,
      fileName,
      size,
      mime: req.headers.get("content-type") || "application/octet-stream",
      sha256,
      place: (id, v) => {
        const rel = path.join(projectId || "company", id, `v${v}-${fileName}`);
        const abs = path.join(FILES_DIR, rel);
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.renameSync(tmp, abs);
        return rel;
      },
    }),
  );
  await fsp.rm(tmp, { force: true }); // اگر جابه‌جا نشده باشد (مثلاً فایل تکراری)
  const status = res.ok ? 200 : res.code === "duplicate" ? 409 : res.code === "server" ? 500 : 422;
  return NextResponse.json(res, { status, headers: noStore });
}
