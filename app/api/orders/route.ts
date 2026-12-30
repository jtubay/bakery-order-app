import { requireOrderSession, sameOrigin } from "@/lib/order-auth";
import { isDesignPhoto } from "@/lib/design-photo";
import { cents } from "@/lib/order-domain";
import type { BakeryOrder } from "@/types/order";

const noCache = { "Cache-Control": "no-store, private" };
const pageSize = 500;
const orderColumns = [
  "id", "customer_name", "phone", "email", "order_name", "description", "pickup_date",
  "pickup_time", "total_price", "amount_paid", "completion_status", "payment_status",
  "cake_size", "flavor", "internal_notes", "created_at", "updated_at",
].join(",");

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
  const photo = input.designPhoto;
  if (photo !== undefined && photo !== null && !isDesignPhoto(photo)) {
    throw new Error("Unable to prepare this photo.");
  }
  return {
    customer_name: field("customerName"),
    phone: field("phone"),
    email: field("email", 250, false),
    order_name: field("orderName"),
    description: field("description", 4000),
    cake_size: input.cakeSize === undefined ? undefined : field("cakeSize", 80, false),
    flavor: input.flavor === undefined ? undefined : field("flavor", 120, false),
    pickup_date: pickupDate,
    pickup_time: pickupTime,
    total_price: total / 100,
    amount_paid: paid / 100,
    completion_status: completionStatus as BakeryOrder["completionStatus"],
    design_photo: photo,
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
    cakeSize: row.cake_size ?? undefined,
    flavor: row.flavor ?? undefined,
    pickupDate: row.pickup_date,
    pickupTime: row.pickup_time.slice(0, 5),
    totalPrice: row.total_price,
    amountPaid: row.amount_paid,
    paymentStatus: row.payment_status,
    completionStatus: row.completion_status,
    designPhoto: isDesignPhoto(row.design_photo) ? row.design_photo : undefined,
    internalNotes: row.internal_notes ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function GET(request: Request) {
  const denied = await requireOrderSession(request);
  if (denied) return denied;
  const photoId = new URL(request.url).searchParams.get("photo");
  try {
    if (photoId !== null) {
      if (!validId(photoId)) return reply({ error: "Invalid order ID." }, 400);
      const query = new URLSearchParams({ id: `eq.${photoId}`, select: "design_photo" });
      const response = await database(query);
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        if (problem?.code === "42703") return reply({ photo: null });
        return reply({ error: "Unable to load the photo." }, 502);
      }
      const [row] = await response.json();
      if (!row) return reply({ error: "Order not found." }, 404);
      return reply({ photo: isDesignPhoto(row.design_photo) ? row.design_photo : null });
    }
    const query = new URLSearchParams({ select: orderColumns, order: "id.asc", limit: String(pageSize) });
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

function validId(id: unknown): id is string {
  return typeof id === "string" && /^(?:[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}|[\da-f]{32})$/i.test(id);
}

function validVersion(version: unknown): version is string {
  return typeof version === "string"
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(version)
    && Number.isFinite(Date.parse(version));
}

export async function POST(request: Request) {
  const denied = await requireOrderSession(request);
  if (denied) return denied;
  if (!sameOrigin(request)) {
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
    if (!validId(id)) throw new Error("Invalid order ID.");
    if (version !== undefined && !validVersion(version)) throw new Error("Invalid order version.");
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
    if (!response.ok) {
      if (fields.design_photo !== undefined) {
        const problem = await response.json().catch(() => null);
        if (problem?.code === "PGRST204") return reply({ error: "Photo storage is unavailable." }, 503);
      }
      return reply({ error: "Unable to save the shared order." }, 502);
    }
    const [saved]: OrderRow[] = await response.json();
    if (!saved) return reply({ error: "Order changed. Reopen it before saving." }, 409);
    return reply(toOrder(saved), isUpdate ? 200 : 201);
  } catch {
    return reply({ error: "Unable to save the shared order." }, 503);
  }
}

export async function DELETE(request: Request) {
  const denied = await requireOrderSession(request);
  if (denied) return denied;
  if (!sameOrigin(request)) {
    return reply({ error: "Invalid request origin." }, 403);
  }
  if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json") {
    return reply({ error: "Expected a JSON order." }, 415);
  }

  const input = await request.json().catch(() => null);
  if (!validId(input?.id) || !validVersion(input?.expectedUpdatedAt)) {
    return reply({ error: "Invalid order." }, 400);
  }

  try {
    const query = new URLSearchParams({
      id: `eq.${input.id}`,
      updated_at: `eq.${input.expectedUpdatedAt}`,
      completion_status: "eq.due",
      select: "id",
    });
    const response = await database(query, { method: "DELETE" });
    if (!response.ok) return reply({ error: "Unable to delete order." }, 502);
    const [deleted] = await response.json();
    if (!deleted) return reply({ error: "Order is no longer pending or has changed. Refresh and try again." }, 409);
    return new Response(null, { status: 204, headers: noCache });
  } catch {
    return reply({ error: "Unable to delete order." }, 503);
  }
}
