import { NextResponse, type NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { authClient, identity, pool, snapshot } from "@/lib/server/database";
import { executeCommand } from "@/lib/server/commands";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const email = z.string().trim().email().max(200);
const password = z.string().min(8).max(200);
const authInput = z.discriminatedUnion("action", [
  z.object({ action: z.literal("login"), email, password, role: z.enum(["customer","vendor","admin","warehouse","pickup"]) }),
  z.object({ action: z.literal("signup"), password, profile: z.object({
    email, name: z.string().trim().min(2).max(150), role: z.enum(["customer","vendor"]),
    phone: z.string().max(40).optional(), shopName: z.string().max(150).optional(),
    businessType: z.string().max(100).optional(), address: z.string().max(500).optional(),
    cacNumber: z.string().max(100).optional(), description: z.string().max(2000).optional(),
  }) }),
  z.object({ action: z.literal("refresh"), refreshToken: z.string().min(1).max(2000) }),
  z.object({ action: z.literal("recover"), email }),
  z.object({ action: z.literal("resend"), email }),
  z.object({ action: z.literal("resetPassword"), password }),
  z.object({ action: z.literal("verify"), tokenHash: z.string().min(1).max(2000), type: z.enum(["signup","recovery","email"]) }),
  z.object({ action: z.literal("logout") }),
]);
const json = (value: unknown, status = 200) => NextResponse.json(value, { status, headers: { "Cache-Control": "no-store" } });
function token(request: NextRequest) { return request.headers.get("authorization")?.replace(/^Bearer /, "") ?? null; }
async function limit(request: NextRequest, lane: string, maximum: number) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const key = createHash("sha256").update(`${ip}:${lane}`).digest("hex");
  const { rows } = await pool.query(`insert into public.mc_rate_limits(key,attempts,expires_at) values($1,1,now()+interval '10 minutes')
    on conflict(key) do update set
    attempts=case when mc_rate_limits.expires_at<now() then 1 else mc_rate_limits.attempts+1 end,
    expires_at=case when mc_rate_limits.expires_at<now() then now()+interval '10 minutes' else mc_rate_limits.expires_at end
    returning attempts`, [key]);
  if (rows[0].attempts > maximum) throw new Error("Too many requests. Please try again in ten minutes.");
}
function failure(error: unknown) {
  if (error instanceof z.ZodError) return json({ error: error.issues.map(i => `${i.path.join(".")}: ${i.message}`).join("; ") }, 400);
  // Only application validation errors are safe for the browser.
  if (error instanceof Error && !("code" in error) && !/fetch|connect|timeout|certificate|postgres|supabase/i.test(error.message)) {
    return json({ error: error.message }, 400);
  }
  return json({ error: "The database service could not complete this request. Please try again." }, 503);
}
export async function GET(request: NextRequest) {
  try { return json(await snapshot(await identity(token(request)))); } catch (error) { return failure(error); }
}
export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("origin");
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    if (origin && new URL(origin).host !== host) return json({ error: "Cross-site requests are not allowed." }, 403);
    const text = await request.text();
    if (Buffer.byteLength(text) > 100000) return json({ error: "Request is too large." }, 413);
    const body = JSON.parse(text);
    const auth = authInput.safeParse(body);
    if (auth.success) {
      await limit(request, "auth", 60);
      const client = authClient();
      const input = auth.data;
      switch (input.action) {
        case "login": {
          const { data, error } = await client.auth.signInWithPassword({ email: input.email, password: input.password });
          if (error || !data.session) return json({ error: "Incorrect email/password, or email not verified." }, 400);
          const who = await identity(data.session.access_token);
          if (who?.user.role !== input.role) return json({ error: "This account belongs to a different role. Choose its correct sign-in page." }, 403);
          return json({ session: data.session });
        }
        case "signup": {
          if (input.profile.email.toLowerCase().endsWith("@demo.com")) return json({ error: "Demo email addresses are reserved. Use your own email." }, 400);
          const flags = await pool.query("select payload from public.mc_config where workspace='live'");
          if (input.profile.role === "vendor" && flags.rows[0]?.payload.settings.allowVendorRegistration === false) {
            return json({ error: "Vendor registration is currently disabled." }, 400);
          }
          const { data, error } = await client.auth.signUp({
            email: input.profile.email, password: input.password,
            options: { data: input.profile, ...(origin ? { emailRedirectTo: `${origin}/verify-email` } : {}) },
          });
          if (error) return json({ error: error.status === 429 ? "Email rate limit reached. Please wait before trying again." : "Account creation failed. Check your details or sign in if you already registered." }, 400);
          return json({ session: data.session, message: "Check your email to verify your account, then sign in. If already registered, sign in or reset your password." });
        }
        case "refresh": {
          const { data, error } = await client.auth.refreshSession({ refresh_token: input.refreshToken });
          if (error || !data.session) return json({ error: "Session expired. Please sign in again." }, 401);
          return json({ session: data.session });
        }
        case "recover": {
          if (input.email.toLowerCase().endsWith("@demo.com")) return json({ error: "Demo passwords are fixed and listed on the sign-in page." }, 400);
          const { error } = await client.auth.resetPasswordForEmail(input.email, origin ? { redirectTo: `${origin}/reset-password` } : {});
          if (error) return json({ error: "Recovery email could not be sent. Check email delivery settings or retry later." }, 400);
          return json({ message: "If the account exists, a recovery email has been requested. Follow its link to reset your password." });
        }
        case "resend": {
          const { error } = await client.auth.resend({ type: "signup", email: input.email });
          if (error) return json({ error: "Verification email could not be requested. Please try again later." }, 400);
          return json({ message: "If your account needs verification, an email has been requested." });
        }
        case "verify": {
          const { data, error } = await client.auth.verifyOtp({ token_hash: input.tokenHash, type: input.type });
          if (error || !data.session) return json({ error: "This email link is invalid or expired. Request a new one." }, 400);
          return json({ session: data.session });
        }
        case "resetPassword": {
          const who = await identity(token(request));
          if (!who || who.workspace === "demo") return json({ error: "Open a valid recovery link for a non-demo account first." }, 403);
          const bearer = token(request)!;
          // Scope the auth client to the verified token; no service-role password changes.
          const scoped = authClient();
          const { error } = await scoped.auth.setSession({ access_token: bearer, refresh_token: String(body.refreshToken ?? "") });
          if (error) return json({ error: "Recovery session expired." }, 401);
          const updated = await scoped.auth.updateUser({ password: input.password });
          if (updated.error) return json({ error: "Password could not be changed. Use a different password or request a fresh recovery link." }, 400);
          return json({ message: "Password updated. Sign in with your new password." });
        }
        case "logout": {
          // Local session is removed by the client even if revocation is unavailable.
          const bearer = token(request);
          if (bearer) {
            const { adminClient } = await import("@/lib/server/database");
            await adminClient().auth.admin.signOut(bearer, "local");
          }
          return json({ ok: true });
        }
      }
    }
    await limit(request, body?.action === "sendMessage" ? "contact" : "write", body?.action === "sendMessage" ? 10 : 300);
    const who = await identity(token(request));
    const result = await executeCommand(who, body);
    return json({ result, snapshot: await snapshot(await identity(token(request))) });
  } catch (error) { return failure(error); }
}
