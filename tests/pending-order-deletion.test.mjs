import test from "node:test";
import assert from "node:assert/strict";

const version = "2026-12-28T07:00:00.000Z";
function order(id, status, updatedAt = version) {
  return { id, customerName: "Test", orderName: "Test", pickupDate: "2026-12-28", pickupTime: "07:00", totalPrice: 10, amountPaid: 0, completionStatus: status, updatedAt };
}

test("local deletion allows the confirmed pending version, not completed or stale orders", async (t) => {
  const originalMode = process.env.NEXT_PUBLIC_ORDERS_STORAGE;
  delete process.env.NEXT_PUBLIC_ORDERS_STORAGE;
  let data = JSON.stringify([order("pending", "due"), order("complete", "done"), { ...order("legacy", "due"), updatedAt: undefined }]);
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: () => data, setItem: (_key, value) => { data = value; } } });
  t.after(() => { if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor); else delete globalThis.localStorage; });
  t.after(() => { if (originalMode === undefined) delete process.env.NEXT_PUBLIC_ORDERS_STORAGE; else process.env.NEXT_PUBLIC_ORDERS_STORAGE = originalMode; });
  const { deleteOrder } = await import("../lib/order-store.ts");
  await assert.rejects(deleteOrder("complete", version), /Only pending orders/);
  await assert.rejects(deleteOrder("pending", "stale"), /Order changed/);
  assert.equal(JSON.parse(data).length, 3);
  await deleteOrder("pending", version);
  await deleteOrder("legacy", undefined);
  assert.deepEqual(JSON.parse(data).map(item => item.id), ["complete"]);
});
