"use client";

import { useEffect, type ReactNode } from "react";
import { useLanguage } from "@/lib/language";
import DesktopSidebar from "./DesktopSidebar";
import MobileHeader from "./MobileHeader";
import MobileNavigation from "./MobileNavigation";

interface AppShellProps {
  children: ReactNode;
}

export default function AppShell({ children }: AppShellProps) {
  const { language } = useLanguage();
  useEffect(() => { document.documentElement.lang = language; }, [language]);

  return (
    <div className="min-h-screen lg:flex">
      <DesktopSidebar />

      <div className="min-w-0 flex-1">
        <MobileHeader />

        <main className="mx-auto w-full max-w-7xl px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-8 lg:pb-8">
          {children}
        </main>

        <MobileNavigation />
      </div>
    </div>
  );
}