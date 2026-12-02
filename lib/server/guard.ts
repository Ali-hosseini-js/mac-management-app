import { NextResponse } from "next/server";

const ALLOWED_HOSTS = /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/;

/**
 * سرور فقط روی 127.0.0.1 گوش می‌دهد. علاوه بر آن:
 *  - Host باید محلی باشد (جلوگیری از DNS rebinding)
 *  - درخواست‌های تغییردهنده باید سرآیند x-vetbi داشته باشند؛ سایت‌های دیگر
 *    نمی‌توانند بدون اجازه CORS این سرآیند را بفرستند.
 */
export function guard(req: Request, mutating: boolean): NextResponse | null {
  const host = req.headers.get("host") || "";
  if (!ALLOWED_HOSTS.test(host)) return NextResponse.json({ ok: false, error: "دسترسی فقط از همین رایانه مجاز است." }, { status: 403 });
  if (mutating) {
    if (req.headers.get("x-vetbi") !== "1") return NextResponse.json({ ok: false, error: "درخواست نامعتبر" }, { status: 403 });
    const origin = req.headers.get("origin");
    if (origin) {
      try {
        if (!ALLOWED_HOSTS.test(new URL(origin).host)) throw new Error();
      } catch {
        return NextResponse.json({ ok: false, error: "مبدأ درخواست مجاز نیست." }, { status: 403 });
      }
    }
  }
  return null;
}

export const noStore = { "Cache-Control": "no-store" };
