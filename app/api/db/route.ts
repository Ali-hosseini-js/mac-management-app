import { NextResponse } from "next/server";
import { loadDB, publicDB } from "@/lib/server/store";
import { guard, noStore } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const g = guard(req, false);
  if (g) return g;
  const db = await loadDB();
  return NextResponse.json(publicDB(db), { headers: noStore });
}
