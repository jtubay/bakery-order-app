"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  ClipboardList,
  Home,
  PlusCircle,
  Settings,
} from "lucide-react";

const navigation = [
  {
    label: "Today",
    href: "/",
    icon: Home,
  },
  {
    label: "Calendar",
    href: "/calendar",
    icon: CalendarDays,
  },
  {
    label: "Orders",
    href: "/orders",
    icon: ClipboardList,
  },
  {
    label: "New Order",
    href: "/orders/new",
    icon: PlusCircle,
  },
];

export default function DesktopSidebar() {
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === "/") {
      return pathname === "/";
    }

    return pathname === href || (href === "/orders" && pathname.startsWith("/orders/") && pathname !== "/orders/new");
  }

  return (
    <aside className="hidden min-h-screen w-64 shrink-0 border-r border-[var(--border)] bg-white lg:flex lg:flex-col">
      <div className="flex justify-center border-b border-[var(--border)] p-6">
        <Image
          src="/jonnys-bakery-logo.jpg"
          alt="Jonny's Bakery"
          width={150}
          height={150}
          priority
          className="h-auto w-44 rounded-full"
        />
      </div>

      <nav className="flex-1 space-y-2 p-4">
        {navigation.map(({ label, href, icon: Icon }) => {
          const active = isActive(href);

          return (
            <Link
              key={href}
              href={href}
              className={
                active
                  ? "flex items-center gap-3 rounded-xl bg-[var(--navy)] px-4 py-3 font-medium text-white"
                  : "flex items-center gap-3 rounded-xl px-4 py-3 font-medium text-[var(--foreground)] hover:bg-[#f7f0e7]"
              }
            >
              <Icon
                size={21}
                className={active ? "text-[var(--gold)]" : ""}
              />

              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[var(--border)] p-4">
        <div className="mb-4 flex items-center gap-3">
          <Image
            src="/jonnys-bakery-logo.jpg"
            alt="Jonny's Bakery logo"
            width={40}
            height={40}
            className="h-10 w-10 rounded-full object-cover"
          />

          <div>
            <p className="font-medium">Jonny&apos;s Bakery</p>
            <p className="text-sm text-[var(--muted)]">Charlotte, NC</p>
          </div>
        </div>

        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left hover:bg-[#f7f0e7]"
        >
          <Settings size={21} />
          <span>Settings</span>
        </button>
      </div>

      <div className="h-8 bg-[var(--navy)]" />
    </aside>
  );
}