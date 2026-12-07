"use client";
import { useLanguage } from "@/lib/language";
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
  const { t, locale } = useLanguage();
  const formattedOutstandingBalance =
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
    }).format(outstandingBalance);

  return (
    <section
      aria-label={t("Daily order summary")}
      className="grid grid-cols-2 gap-4 xl:grid-cols-4"
    >
      <StatCard
        icon={CakeSlice}
        value={totalOrders}
        label={t("Total Orders")}
        helperText={t("For today")}
        accent="gold"
      />

      <StatCard
        icon={ClipboardList}
        value={dueOrders}
        label={t("Due")}
        helperText={t("Not completed")}
        accent="navy"
      />

      <StatCard
        icon={CheckCircle2}
        value={doneOrders}
        label={t("Done")}
        helperText={t("Completed")}
        accent="gold"
      />

      <StatCard
        icon={DollarSign}
        value={formattedOutstandingBalance}
        label={t("Outstanding")}
        helperText={t("Balance due")}
        accent="maroon"
      />
    </section>
  );
}