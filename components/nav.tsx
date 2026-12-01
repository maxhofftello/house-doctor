"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  ["/analyze", "Property checkup"],
  ["/markets", "Market scan"],
  ["/portfolio", "Portfolio checkup"],
  ["/compare", "Second opinion"],
  ["/deals", "My patients"],
] as const;

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="-mx-1 flex max-w-full items-center gap-1 overflow-x-auto text-sm [scrollbar-width:none]">
      {NAV.map(([href, label]) => {
        const active = path === href || path.startsWith(href + "/");
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-lg px-3 py-2 font-medium transition-colors ${active ? "bg-accent-soft text-accent" : "text-sub hover:bg-elevated hover:text-fg"}`}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
