import { cents } from "@/lib/order-domain";
import type { BakeryOrder } from "@/types/order";

const noCache = { "Cache-Control": "no-store" };
const pageSize = 500;

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: noCache });
}

async function database(query: URLSearchParams, init?: RequestInit) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (process.env.NEXT_PUBLIC_ORDERS_STORAGE !== "supabase" || !url || !key) {
    throw new Error("Shared order storage is unavailable.");
  }
  const response = await fetch(new URL(`/rest/v1/orders?${query}`, url), {
    ...init,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    headers: {
      apikey: key,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
  });
  if (!response.ok) {
    const error = await response.clone().json().catch(() => null);
    const code = typeof error?.code === "string" && /^[A-Z0-9_]{1,32}$/.test(error.code)
      ? error.code
      : undefined;
    console.error("Supabase orders request failed", { status: response.status, code });
  }
  return response;
}

function orderFields(input: Record<string, unknown>) {
  function field(name: string, max = 250, required = true) {
    const value = input[name];
    if (!required && (value === undefined || value === null || value === "")) return null;
    if (typeof value !== "string" || !value.trim() || value.length > max) {
      throw new Error(`Invalid ${name}.`);
    }
    return value;
  }

  const pickupDate = field("pickupDate", 10) ?? "";
  const pickupTime = field("pickupTime", 5) ?? "";
  const date = new Date(pickupDate + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(pickupDate) || !Number.isFinite(date.getTime())
    || date.toISOString().slice(0, 10) !== pickupDate || pickupDate.startsWith("0000")) {
    throw new Error("Invalid pickup date.");
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(pickupTime)) throw new Error("Invalid pickup time.");
  const completionStatus = input.completionStatus;
  if (completionStatus !== "due" && completionStatus !== "done") throw new Error("Invalid completion status.");

  const total = cents(String(input.totalPrice));
  const paid = cents(String(input.amountPaid));
  if (paid > total) throw new Error("Amount paid cannot exceed total price.");
  return {
    customer_name: field("customerName"),
    phone: field("phone"),
    email: field("email", 250, false),
    order_name: field("orderName"),
    description: field("description", 4000),
    pickup_date: pickupDate,
    pickup_time: pickupTime,
    total_price: total / 100,
    amount_paid: paid / 100,
    completion_status: completionStatus as BakeryOrder["completionStatus"],
    allergy_notes: field("allergyNotes", 4000, false),
    internal_notes: field("internalNotes", 4000, false),
  };
}

type OrderRow = ReturnType<typeof orderFields> & {
  id: string;
  payment_status: BakeryOrder["paymentStatus"];
  created_at: string;
  updated_at: string;
};

function toOrder(row: OrderRow): BakeryOrder {
  return {
    id: row.id,
    customerName: row.customer_name ?? "",
    phone: row.phone ?? "",
    email: row.email ?? undefined,
    orderName: row.order_name ?? "",
    description: row.description ?? "",
    pickupDate: row.pickup_date,
    pickupTime: row.pickup_time.slice(0, 5),
    totalPrice: row.total_price,
    amountPaid: row.amount_paid,
    paymentStatus: row.payment_status,
    completionStatus: row.completion_status,
    allergyNotes: row.allergy_notes ?? undefined,
    internalNotes: row.internal_notes ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function GET() {
  try {
    const query = new URLSearchParams({ order: "id.asc", limit: String(pageSize) });
    const orders: BakeryOrder[] = [];
    for (;;) {
      const response = await database(query);
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        const code = typeof problem?.code === "string" && /^[A-Z0-9_]{1,32}$/.test(problem.code)
          ? problem.code
          : undefined;
        return reply({ error: "Unable to load shared orders.", upstreamStatus: response.status, code }, 502);
      }
      const rows: OrderRow[] = await response.json();
      orders.push(...rows.map(toOrder));
      if (rows.length < pageSize) return reply(orders);
      query.set("id", `gt.${rows[rows.length - 1].id}`);
    }
  } catch {
    return reply({ error: "Unable to load shared orders." }, 503);
  }
}

export async function POST(request: Request) {
  if (request.headers.get("Sec-Fetch-Site") === "cross-site") {
    return reply({ error: "Invalid request origin." }, 403);
  }
  if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json") {
    return reply({ error: "Expected a JSON order." }, 415);
  }

  let fields: ReturnType<typeof orderFields>;
  let id: string;
  let expectedUpdatedAt: string | undefined;
  try {
    const { order, expectedUpdatedAt: version } = await request.json();
    id = order.id;
    if (typeof id !== "string" || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$|^[\da-f]{32}$/i.test(id)) {
      throw new Error("Invalid order ID.");
    }
    if (version !== undefined && (typeof version !== "string"
      || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(version)
      || !Number.isFinite(Date.parse(version)))) {
      throw new Error("Invalid order version.");
    }
    expectedUpdatedAt = version;
    fields = orderFields(order);
  } catch (error) {
    return reply({ error: error instanceof Error && !(error instanceof TypeError) && !(error instanceof SyntaxError)
      ? error.message : "Invalid order." }, 400);
  }

  try {
    const query = new URLSearchParams();
    const isUpdate = expectedUpdatedAt !== undefined;
    if (isUpdate) {
      query.set("id", `eq.${id}`);
      query.set("updated_at", `eq.${expectedUpdatedAt}`);
    }
    const updatedAt = new Date(Math.max(Date.now(), expectedUpdatedAt ? Date.parse(expectedUpdatedAt) + 1 : 0)).toISOString();
    const response = await database(query, {
      method: isUpdate ? "PATCH" : "POST",
      body: JSON.stringify(isUpdate
        ? { ...fields, updated_at: updatedAt }
        : { ...fields, id }),
    });
    if (response.status === 409) return reply({ error: "This order already exists. Reopen it before saving." }, 409);
    if (!response.ok) return reply({ error: "Unable to save the shared order." }, 502);
    const [saved]: OrderRow[] = await response.json();
    if (!saved) return reply({ error: "Order changed. Reopen it before saving." }, 409);
    return reply(toOrder(saved), isUpdate ? 200 : 201);
  } catch {
    return reply({ error: "Unable to save the shared order." }, 503);
  }
}
