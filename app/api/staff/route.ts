import { payrollCsv, type Report } from "@/lib/staff-report";

const headers = { "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff" };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
const employeeActions = new Set(["status", "clock_in", "clock_out", "paid_break", "meal_break", "end_break"]);
const managerActions = new Set(["report", "save_employee", "correct_shift", "export"]);

export async function POST(request: Request) {
  // Credentials are sent on each operation, never in URLs or cookies.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply({ error: "Invalid request." }, 415);
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return reply({ error: "Invalid request." }, 403);
  const url = process.env.SUPABASE_URL;
  const key = process.env.STAFF_SUPABASE_SECRET_KEY;
  if (process.env.STAFF_TIME_TRACKING_ENABLED !== "true" || !url || !key) return reply({ error: "Time tracking is not configured." }, 503);
  try {
    const raw = await request.text();
    if (raw.length > 50000) return reply({ error: "Invalid request." }, 413);
    const input = JSON.parse(raw);
    if (!input || typeof input !== "object") return reply({ error: "Invalid request." }, 400);
    const { role, code, credential, action, data = {} } = input;
    if (typeof code !== "string" || !/^[a-z0-9_-]{2,32}$/i.test(code) ||
      typeof credential !== "string" ||
      !(role === "employee" ? /^\d{6,8}$/.test(credential) : role === "manager" && /^[\x20-\x7e]{16,72}$/.test(credential)) ||
      !(role === "employee" ? employeeActions : managerActions).has(action) ||
      !data || typeof data !== "object" || Array.isArray(data)) {
      return reply({ error: "Invalid credentials or request." }, 400);
    }
    if ((action === "report" || action === "export") && !/^\d{4}-\d{2}-\d{2}$/.test(data.week ?? "")) {
      return reply({ error: "Choose a Monday." }, 400);
    }
    const response = await fetch(new URL("/rest/v1/rpc/staff_command", url), {
      method: "POST", headers: {
        apikey: key, "Content-Type": "application/json",
        // Legacy service-role JWTs also use Bearer auth; new secret keys use apikey only.
        ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}),
      },
      body: JSON.stringify({ p_role: role, p_code: code.toLowerCase(), p_credential: credential, p_action: action === "export" ? "report" : action, p_data: data }),
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      const problem = await response.json().catch(() => null);
      const upstreamCode = typeof problem?.code === "string" && /^(?:PGRST\d{3}|[0-9A-Z]{5})$/.test(problem.code) ? problem.code : "unknown";
      console.error("Staff RPC failed", { status: response.status, code: upstreamCode });
      return reply({ error: "Unable to process time tracking request." }, 503);
    }
    const result = await response.json();
    if (result.error) return reply({ error: result.error }, result.error === "Invalid credentials." ? 401 : result.error.startsWith("Too many attempts") ? 429 : 409);
    if (action === "export") {
      const report = result as Report;
      if (report.shifts.some(s => !s.ended_at)) return reply({ error: "Close open shifts before exporting." }, 409);
      return new Response(payrollCsv(report, data.week), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="payroll-${data.week}.csv"` } });
    }
    return reply(result);
  } catch (error) {
    // Do not log request bodies, secrets, upstream messages or exception stacks.
    const errorType = error instanceof Error && ["TypeError", "SyntaxError", "TimeoutError", "AbortError"].includes(error.name) ? error.name : "unknown";
    console.error("Staff request failed", { type: errorType });
    return reply({ error: "Unable to process time tracking request." }, 400);
  }
}
