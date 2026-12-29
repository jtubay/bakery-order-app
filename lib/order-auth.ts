// Server-only: imported exclusively by route handlers.
import { createHash, randomBytes } from "node:crypto";

export const sessionCookie = "bakery_order_session";
export const sessionSeconds = 30 * 60;
export type OrderSession = { name: string; role: "employee" | "manager" };
const headers = { "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff" };

export function sessionReply(body: unknown, status = 200, cookie?: string) {
  return Response.json(body, { status, headers: { ...headers, ...(cookie ? { "Set-Cookie": cookie } : {}) } });
}
export function cookieHeader(token: string, maxAge = sessionSeconds) {
  return `${sessionCookie}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}
export function newToken() { return randomBytes(32).toString("hex"); }
export function tokenHash(token: string) { return createHash("sha256").update(token).digest("hex"); }
export function readToken(request: Request) {
  const cookies = (request.headers.get("cookie") || "").split(";").map(v => v.trim());
  const matches = cookies.filter(v => v.startsWith(sessionCookie + "="));
  const token = matches[0]?.slice(sessionCookie.length + 1);
  return matches.length === 1 && token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return request.headers.get("sec-fetch-site") !== "cross-site" && (!origin || origin === new URL(request.url).origin);
}
export function validCredentials(value: unknown): value is { role: OrderSession["role"]; code: string; credential: string } {
  if (!value || typeof value !== "object") return false;
  const { role, code, credential } = value as Record<string, unknown>;
  return typeof code === "string" && /^[a-z0-9_-]{2,32}$/i.test(code) &&
    typeof credential === "string" && (role === "employee" ? /^\d{6,8}$/.test(credential) :
      role === "manager" && /^[\x20-\x7e]{16,72}$/.test(credential));
}
export async function staffRpc(name: "staff_command" | "staff_order_session", input: object) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.STAFF_SUPABASE_SECRET_KEY;
  if (process.env.STAFF_TIME_TRACKING_ENABLED !== "true" || !url || !key) throw new Error("Staff auth unavailable");
  const response = await fetch(new URL(`/rest/v1/rpc/${name}`, url), {
    method: "POST", headers: { apikey: key, "Content-Type": "application/json", ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify(input), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Staff auth unavailable");
  return response.json();
}
export function isOrderSession(value: unknown): value is OrderSession {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.name === "string" && (v.role === "employee" || v.role === "manager");
}
export async function readOrderSession(request: Request): Promise<OrderSession | null> {
  const token = readToken(request);
  if (!token) return null;
  const result = await staffRpc("staff_order_session", { p_token_hash: tokenHash(token), p_revoke: false });
  return isOrderSession(result) ? { name: result.name, role: result.role } : null;
}
export async function requireOrderSession(request: Request): Promise<Response | null> {
  try {
    return await readOrderSession(request) ? null : sessionReply({ error: "Sign in to access cake orders." }, 401);
  } catch {
    return sessionReply({ error: "Order sign-in is temporarily unavailable." }, 503);
  }
}
