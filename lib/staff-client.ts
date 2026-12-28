export const panel = "rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-4";
export const input = "block box-border w-full min-w-0 max-w-full rounded-xl border border-[var(--border)] bg-white px-3 py-3";
export const primary = "rounded-xl bg-[var(--navy)] px-4 py-3 font-semibold text-white disabled:opacity-50";
export const secondary = "rounded-xl border border-[var(--border)] bg-white px-4 py-3 font-medium disabled:opacity-50";

export type Credentials = { role: "manager" | "employee"; code: string; credential: string };

export async function command(credentials: Credentials, action: string, data: object = {}) {
  const response = await fetch("/api/staff", {
    method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
    body: JSON.stringify({ ...credentials, action, data }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || "Unable to process time tracking request.");
  }
  return response;
}
