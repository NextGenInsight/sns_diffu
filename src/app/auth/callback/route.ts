import { NextRequest, NextResponse } from "next/server";
import { session } from "@/server/service";
import { authClient, cookieOptions } from "@/server/auth";
export async function GET(req: NextRequest) {
  const origin = process.env.APP_ORIGIN || req.nextUrl.origin;
  const v = req.cookies.get("verifier")?.value,
    code = req.nextUrl.searchParams.get("code");
  if (!v || !code) return NextResponse.redirect(origin + "/?auth=error");
  const { client: sup } = authClient(v);
  const { data, error } = await sup.auth.exchangeCodeForSession(code);
  if (error || !data.user?.email_confirmed_at)
    return NextResponse.redirect(origin + "/?auth=error");
  const r = NextResponse.redirect(origin + "/?profile=1");
  r.cookies.delete("verifier");
  r.cookies.set("session", await session(data.user.id), cookieOptions);
  return r;
}
