import {
  CakeSlice,
  CheckCircle2,
  ClipboardList,
  DollarSign,
} from "lucide-react";
import StatCard from "./StatCard";

interface DailySummaryProps {
  totalOrders: number;
  dueOrders: number;
  doneOrders: number;
  outstandingBalance: number;
}

export default function DailySummary({
  totalOrders,
  dueOrders,
  doneOrders,
  outstandingBalance,
}: DailySummaryProps) {
  const formattedOutstandingBalance =
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(outstandingBalance);

  return (
    <section
      aria-label="Daily order summary"
      className="grid grid-cols-2 gap-4 xl:grid-cols-4"
    >
      <StatCard
        icon={CakeSlice}
        value={totalOrders}
        label="Total Orders"
        helperText="For today"
        accent="gold"
      />

      <StatCard
        icon={ClipboardList}
        value={dueOrders}
        label="Due"
        helperText="Not completed"
        accent="navy"
      />

      <StatCard
        icon={CheckCircle2}
        value={doneOrders}
        label="Done"
        helperText="Completed"
        accent="gold"
      />

      <StatCard
        icon={DollarSign}
        value={formattedOutstandingBalance}
        label="Outstanding"
        helperText="Balance due"
        accent="maroon"
      />
    </section>
  );
}