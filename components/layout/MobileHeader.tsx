import Image from "next/image";
import { Bell, Menu } from "lucide-react";

export default function MobileHeader() {
  return (
    <header className="flex items-center justify-between border-b border-[var(--border)] bg-white px-5 py-3 lg:hidden">
      <button
        type="button"
        aria-label="Open menu"
        className="rounded-lg p-2 hover:bg-[#f7f0e7]"
      >
        <Menu size={24} />
      </button>

      <Image
        src="/jonnys-bakery-logo.jpg"
        alt="Jonny's Bakery"
        width={64}
        height={64}
        priority
        className="h-14 w-14 rounded-full object-cover"
      />

      <button
        type="button"
        aria-label="Notifications"
        className="relative rounded-lg p-2 hover:bg-[#f7f0e7]"
      >
        <Bell size={24} />

        <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--maroon)] px-1 text-xs text-white">
          3
        </span>
      </button>
    </header>
  );
}