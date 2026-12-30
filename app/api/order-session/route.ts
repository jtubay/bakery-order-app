import { cookieHeader, isOrderSession, newToken, readOrderSession, readToken, sameOrigin, sessionReply, staffRpc, tokenHash, validCredentials } from "@/lib/order-auth";

export async function GET(request: Request) {
  try {
    const user = await readOrderSession(request);
    return user ? sessionReply(user) : sessionReply({ error: "Sign in to access cake orders." }, 401);
  } catch {
    return sessionReply({ error: "Order sign-in is temporarily unavailable." }, 503);
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return sessionReply({ error: "Invalid request." }, 403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return sessionReply({ error: "Invalid request." }, 415);
  try {
    const raw = await request.text();
    if (raw.length > 2048) return sessionReply({ error: "Invalid request." }, 413);
    const input: unknown = JSON.parse(raw);
    if (!validCredentials(input)) return sessionReply({ error: "Invalid credentials or request." }, 400);
    const token = newToken();
    const previous = readToken(request);
    const result = await staffRpc("staff_command", {
      p_role: input.role, p_code: input.code.toLowerCase(), p_credential: input.credential,
      p_action: "order_login", p_data: { token_hash: tokenHash(token), previous_hash: previous ? tokenHash(previous) : null },
    });
    if (result?.error === "Invalid credentials.") return sessionReply({ error: result.error }, 401);
    if (result?.error === "Too many attempts. Try again in 10 minutes.") return sessionReply({ error: result.error }, 429);
    if (!isOrderSession(result)) return sessionReply({ error: "Order sign-in is temporarily unavailable." }, 503);
    return sessionReply({ name: result.name, role: result.role }, 200, cookieHeader(token));
  } catch (error) {
    if (error instanceof SyntaxError) return sessionReply({ error: "Invalid request." }, 400);
    return sessionReply({ error: "Order sign-in is temporarily unavailable." }, 503);
  }
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return sessionReply({ error: "Invalid request." }, 403);
  try {
    const token = readToken(request);
    if (token) await staffRpc("staff_order_session", { p_token_hash: tokenHash(token), p_revoke: true });
    return sessionReply({ ok: true }, 200, cookieHeader("", 0));
  } catch {
    // Keep the sign-in screen locked until logout can be retried.
    return sessionReply({ error: "Unable to sign out. Try again." }, 503);
  }
}
