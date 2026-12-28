import { payrollCsv, payrollEmail, payrollRecipient, staffReceiptEmail, type EmailReceipt, type Report } from "@/lib/staff-report";

const headers = { "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff" };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
const employeeActions = new Set(["status", "clock_in", "clock_out", "paid_break", "meal_break", "end_break"]);
const managerActions = new Set(["report", "save_employee", "correct_shift", "export", "email_payroll"]);


function payrollEmailTo() {
  return emailEnabled() ? payrollRecipient(process.env.STAFF_PAYROLL_EMAIL_TO) : null;
}

function emailEnabled() {
  return process.env.STAFF_EMAIL_ENABLED === "true" && !!process.env.STAFF_EMAIL_API_KEY && !!process.env.STAFF_EMAIL_FROM;
}

async function sendReceipt(url: string, key: string, eventId: string): Promise<"accepted" | "failed" | "disabled"> {
  if (!emailEnabled()) return "disabled";
  try {
    const response = await fetch(new URL("/rest/v1/rpc/staff_email_receipt", url), {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json", ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify({ p_event_id: eventId }),
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) { console.error("Staff receipt lookup failed", { status: response.status }); return "failed"; }
    const receipt: EmailReceipt | null = await response.json();
    if (!receipt) return "disabled";
    const message = staffReceiptEmail(receipt);
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: {
        Authorization: `Bearer ${process.env.STAFF_EMAIL_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `staff/${new URL(url).hostname}/${eventId}`,
      },
      body: JSON.stringify({ from: process.env.STAFF_EMAIL_FROM, to: [receipt.email], ...message }),
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    });
    if (!sent.ok) { console.error("Staff receipt provider rejected request", { status: sent.status }); return "failed"; }
    return "accepted";
  } catch {
    // The punch was already committed. Never expose or log recipient data, API keys, or provider bodies.
    console.error("Staff receipt delivery could not be confirmed");
    return "failed";
  }
}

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
    if ((action === "report" || action === "export" || action === "email_payroll") && !/^\d{4}-\d{2}-\d{2}$/.test(data.week ?? "")) {
      return reply({ error: "Choose a Monday." }, 400);
    }
    const response = await fetch(new URL("/rest/v1/rpc/staff_command", url), {
      method: "POST", headers: {
        apikey: key, "Content-Type": "application/json",
        // Legacy service-role JWTs also use Bearer auth; new secret keys use apikey only.
        ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}),
      },
      body: JSON.stringify({ p_role: role, p_code: code.toLowerCase(), p_credential: credential, p_action: action === "export" || action === "email_payroll" ? "report" : action, p_data: data }),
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
    if (action === "email_payroll") {
      // The manager was authenticated by the report RPC. Never accept client-supplied payroll data.
      const report = result as Report;
      if (report.shifts.some(s => !s.ended_at)) return reply({ error: "Close open shifts before exporting." }, 409);
      const recipient = payrollEmailTo();
      if (!recipient || recipient !== data.recipient) return reply({ error: "Payroll email recipient is not configured or has changed. Refresh the report." }, 409);
      const message = payrollEmail(report, data.week, data.language === "es" ? "es" : "en");
      try {
        const sent = await fetch("https://api.resend.com/emails", {
          method: "POST", headers: {
            Authorization: `Bearer ${process.env.STAFF_EMAIL_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ from: process.env.STAFF_EMAIL_FROM, to: [recipient], subject: message.subject,
            text: message.text, attachments: [{ filename: message.filename, content: Buffer.from(message.csv, "utf8").toString("base64") }] }),
          cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
        });
        if (!sent.ok) {
          console.error("Payroll email provider rejected request", { status: sent.status });
          return reply({ error: "Payroll email could not be confirmed. Check the email service before retrying." }, 502);
        }
        return reply({ accepted: true });
      } catch {
        console.error("Payroll email delivery could not be confirmed");
        return reply({ error: "Payroll email could not be confirmed. Check the email service before retrying." }, 502);
      }
    }
    if (action === "export") {
      const report = result as Report;
      if (report.shifts.some(s => !s.ended_at)) return reply({ error: "Close open shifts before exporting." }, 409);
      return new Response(payrollCsv(report, data.week), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="payroll-${data.week}.csv"` } });
    }
    if (role === "employee") {
      const eventId = result.receipt_event_id;
      delete result.receipt_event_id;
      if ((action === "clock_in" || action === "clock_out") && typeof eventId === "string" && /^\d{1,19}$/.test(eventId)) {
        result.emailReceipt = await sendReceipt(url, key, eventId);
      }
    } else if (action === "report") {
      result.email_delivery_enabled = emailEnabled();
      result.payroll_email_to = payrollEmailTo();
    }
    return reply(result);
  } catch (error) {
    // Do not log request bodies, secrets, upstream messages or exception stacks.
    const errorType = error instanceof Error && ["TypeError", "SyntaxError", "TimeoutError", "AbortError"].includes(error.name) ? error.name : "unknown";
    console.error("Staff request failed", { type: errorType });
    return reply({ error: "Unable to process time tracking request." }, 400);
  }
}
