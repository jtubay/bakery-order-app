import type { Metadata } from "next";
import type { ReactNode } from "react";
import AppShell from "@/components/layout/AppHeader";
import "./globals.css";

export const metadata: Metadata = {
  title: "Jonny's Bakery Orders",
  description: "Daily bakery order management system",
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({
  children,
}: Readonly<RootLayoutProps>) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}