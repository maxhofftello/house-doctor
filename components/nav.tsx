"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  ["/analyze", "Rental analyzer"],
  ["/markets", "Markets"],
  ["/portfolio", "Portfolio risk"],
  ["/compare", "Compare"],
  ["/deals", "My deals"],
] as const;

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="-mx-1 flex max-w-full items-center gap-1 overflow-x-auto text-sm [scrollbar-width:none]">
      {NAV.map(([href, label]) => {
        const active = path === href || path.startsWith(href + "/");
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-full px-3.5 py-1.5 font-medium transition-colors ${active ? "bg-fg text-bg" : "text-sub hover:bg-elevated hover:text-fg"}`}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
