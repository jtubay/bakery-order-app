"use client";

import { setLanguage, useLanguage } from "@/lib/language";

export default function LanguageToggle() {
  const { language } = useLanguage();
  const next = language === "es" ? "en" : "es";

  return (
    <button
      type="button"
      lang={next}
      onClick={() => setLanguage(next)}
      className="rounded-lg border border-[var(--border)] px-4 py-2 font-medium"
    >
      {next === "es" ? "Español" : "English"}
    </button>
  );
}
