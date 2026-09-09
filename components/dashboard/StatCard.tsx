import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  icon: LucideIcon;
  value: string | number;
  label: string;
  helperText?: string;
  accent: "gold" | "navy" | "maroon";
}

const accentStyles = {
  gold: {
    iconBackground: "bg-[#f9df8a]",
    iconColor: "text-[#8a5a00]",
    border: "border-b-[var(--gold)]",
  },
  navy: {
    iconBackground: "bg-[#dce8f7]",
    iconColor: "text-[var(--navy)]",
    border: "border-b-[var(--navy)]",
  },
  maroon: {
    iconBackground: "bg-[#f7dfe1]",
    iconColor: "text-[var(--maroon)]",
    border: "border-b-[var(--maroon)]",
  },
};

export default function StatCard({
  icon: Icon,
  value,
  label,
  helperText,
  accent,
}: StatCardProps) {
  const styles = accentStyles[accent];

  return (
    <article
      className={`rounded-2xl border border-[var(--border)] border-b-4 bg-white p-5 shadow-sm ${styles.border}`}
    >
      <div className="flex items-center gap-4">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${styles.iconBackground}`}
        >
          <Icon className={styles.iconColor} size={24} />
        </div>

        <div className="min-w-0">
          <p className="font-serif text-3xl font-semibold">{value}</p>
          <p className="font-medium">{label}</p>

          {helperText ? (
            <p className="mt-1 text-sm text-[var(--muted)]">
              {helperText}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}