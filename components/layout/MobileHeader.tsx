import Image from "next/image";
import LanguageToggle from "./LanguageToggle";

export default function MobileHeader() {
  return (
    <header className="flex items-center justify-between border-b border-[var(--border)] bg-white px-5 py-3 lg:hidden">
      <Image
        src="/jonnys-bakery-logo.jpg"
        alt="Jonny's Bakery"
        width={64}
        height={64}
        priority
        className="h-14 w-14 rounded-full object-cover"
      />
      <LanguageToggle />
    </header>
  );
}
