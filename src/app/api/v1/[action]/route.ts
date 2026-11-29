import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { service, session, hash, Fault } from "@/server/service";
import { store } from "@/server/db";
import { authClient, cookieOptions } from "@/server/auth";
import { isPrivateNetworkHost } from "@/server/local-network";
import { withBase } from "@/config/app";
import { features } from "@/config/features";
export const runtime = "nodejs";
const actions = new Set(
  "home demo register logout assessment applyAssessment email google verify guestAnswer shared settings preferences manual daily vote pollResult person journal remove links share revoke post feed engage ai decide birthday".split(
    " ",
  ),
);
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ action: string }> },
) {
  try {
    const { action } = await params;
    const origin =
      (process.env.APP_ORIGIN ? new URL(process.env.APP_ORIGIN).origin : "") ||
      (process.env.NODE_ENV === "development"
        ? "http://" + req.headers.get("host")
        : req.nextUrl.origin);
    if (!actions.has(action)) throw new Fault("invalid", 404);
    const bearer = req.headers
      .get("authorization")
      ?.match(/^Bearer (.+)$/i)?.[1];
    if (
      req.headers.get("origin") !== origin &&
      !(bearer && !req.headers.has("origin") && !req.cookies.has("session"))
    )
      throw new Fault("invalid", 403);
    if (
      features.demo &&
      process.env.ALLOW_PUBLIC_DEMO !== "true" &&
      !isPrivateNetworkHost(new URL(origin).hostname)
    )
      throw new Fault("invalid", 403);
    const raw = await req.text();
    if (raw.length > 9000) throw new Fault("invalid", 413);
    const d = z.record(z.string(), z.unknown()).parse(JSON.parse(raw));
    const key = req.cookies.get("session")?.value ?? "";
    const db = await store();
    const [row] = key
      ? await db.q(
          "select subject from sessions where token=$1 and expires>now()",
          [hash(key)],
        )
      : [];
    let identity = row?.subject ?? null;
    if (bearer) {
      if (!process.env.SUPABASE_URL) throw new Fault("auth", 401);
      const { data, error } = await authClient().client.auth.getUser(bearer);
      if (error || !data.user?.email_confirmed_at) throw new Fault("auth", 401);
      identity = data.user.id;
    }
    const header = process.env.TRUSTED_CLIENT_IP_HEADER;
    const network = header
      ? req.headers.get(header)?.trim() || "unknown"
      : "local";
    const bucket = hash(
      (action === "guestAnswer" || !identity
        ? "network:" + network
        : identity) +
        ":" +
        action,
    );
    const [rate] = await db.q(
      "insert into request_limits values($1,now()+interval '1 minute',1) on conflict(bucket) do update set n=case when request_limits.expires<=now() then 1 else request_limits.n+1 end,expires=case when request_limits.expires<=now() then excluded.expires else request_limits.expires end returning n",
      [bucket],
    );
    if (
      Number(rate.n) >
      (["email", "verify", "google", "demo", "guestAnswer"].includes(action)
        ? 10
        : 120)
    )
      throw new Fault("limit", 429);
    if (Math.random() < 0.02)
      await db.q(
        "delete from request_limits where expires<now()-interval '5 minutes'",
      );
    const result = (value: unknown) =>
      NextResponse.json(value, { headers: { "Cache-Control": "no-store" } });
    if (action === "logout") {
      await db.q("delete from sessions where token=$1", [hash(key)]);
      const r = result({});
      r.cookies.delete("session");
      return r;
    }
    if (action === "demo") {
      if (!features.demo) throw new Fault("offline", 404);
      if (d.adult !== true) throw new Fault("adult");
      const subject = "demo:" + randomUUID();
      await service("register", d, subject);
      const r = result({});
      r.cookies.set("session", await session(subject), cookieOptions);
      return r;
    }
    if (action === "guestAnswer" && !identity) {
      const subject = "guest:" + randomUUID();
      const value = await service(action, d, subject);
      const r = result(value);
      r.cookies.set("session", await session(subject), cookieOptions);
      return r;
    }
    if (action === "email" || action === "google" || action === "verify") {
      if (!process.env.SUPABASE_URL) throw new Fault("offline", 503);
      if (d.adult !== true) throw new Fault("adult");
      const { client: sup, getVerifier } = authClient();
      if (action === "email") {
        const { error } = await sup.auth.signInWithOtp({
          email: z.email().parse(d.email),
        });
        if (error) throw new Fault("auth");
        return result({});
      }
      if (action === "verify") {
        const { data, error } = await sup.auth.verifyOtp({
          email: z.email().parse(d.email),
          token: z
            .string()
            .regex(/^\d{6,8}$/)
            .parse(d.code),
          type: "email",
        });
        if (error || !data.user?.email_confirmed_at) throw new Fault("auth");
        const r = result({});
        r.cookies.set("session", await session(data.user.id), cookieOptions);
        return r;
      }
      const { data, error } = await sup.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: origin + withBase("/auth/callback"),
          skipBrowserRedirect: true,
        },
      });
      if (error || !data.url) throw new Fault("auth");
      const r = result({ url: data.url });
      const verifier = getVerifier();
      if (!verifier) throw new Fault("auth");
      r.cookies.set("verifier", verifier, { ...cookieOptions, maxAge: 600 });
      return r;
    }
    const subject = identity;
    if (subject?.startsWith("guest:") && action !== "guestAnswer")
      return result(await service(action, d, null));
    return result(await service(action, d, subject));
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof Fault
            ? e.code
            : e instanceof z.ZodError || e instanceof SyntaxError
              ? "invalid"
              : "unavailable",
      },
      {
        status:
          e instanceof Fault
            ? e.status
            : e instanceof z.ZodError || e instanceof SyntaxError
              ? 400
              : 503,
      },
    );
  }
}
