"use client";

import { useLanguage } from "@/lib/language";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  Clock,
  ClipboardList,
  Home,
  PlusCircle,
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
    label: "New order",
    href: "/orders/new",
    icon: PlusCircle,
  },
  { label: "Staff", href: "/staff", icon: Clock },
];

export default function MobileNavigation() {
  const { t } = useLanguage();
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === "/") {
      return pathname === "/";
    }

    return pathname === href || (href === "/orders" && pathname.startsWith("/orders/") && pathname !== "/orders/new");
  }

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 bg-[var(--navy)] px-2 pb-[env(safe-area-inset-bottom)] text-white lg:hidden">
      {navigation.map(({ label, href, icon: Icon }) => {
        const active = isActive(href);

        return (
          <Link
            key={href}
            href={href}
            className={
              active
                ? "flex flex-col items-center gap-1 px-2 py-3 text-xs font-medium text-[var(--gold)]"
                : "flex flex-col items-center gap-1 px-2 py-3 text-xs text-white"
            }
          >
            <Icon size={22} />
            <span>{t(label)}</span>
          </Link>
        );
      })}
    </nav>
  );
}