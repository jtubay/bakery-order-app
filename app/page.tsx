import Link from "next/link";
import { Bell, Plus } from "lucide-react";
import DailySummary from "@/components/dashboard/DailySummary";

export default function TodayPage() {
  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-semibold sm:text-4xl">
            Good afternoon, Jean!
          </h1>

          <p className="mt-2 text-[var(--muted)]">
            Here&apos;s what&apos;s happening in the bakery today.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            aria-label="Notifications"
            className="relative hidden rounded-xl p-3 hover:bg-white lg:block"
          >
            <Bell size={25} />

            <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--maroon)] px-1 text-xs text-white">
              3
            </span>
          </button>

          <Link
            href="/orders/new"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--maroon)] px-5 py-3 font-medium text-white hover:opacity-90 sm:w-auto"
          >
            <Plus size={21} />
            New Order
          </Link>
        </div>
      </header>

      <DailySummary
        totalOrders={6}
        dueOrders={4}
        doneOrders={2}
        outstandingBalance={185}
      />

      <section className="rounded-2xl border border-dashed border-[var(--border)] bg-white p-10 text-center">
        <p className="text-[var(--muted)]">
          Today&apos;s due and completed orders will go here next.
        </p>
      </section>
    </div>
  );
}