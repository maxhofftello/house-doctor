import type { Metadata } from "next";
import Link from "next/link";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Underwrite: know the risk before you invest", template: "%s · Underwrite" },
  description: "Analyze rental properties, screen 28,000 US ZIP codes, run bank-style risk reports on stock portfolios, and compare real estate against stocks, bonds and gold with real data.",
};

const NAV = [
  ["/analyze", "Rental analyzer"],
  ["/markets", "Markets"],
  ["/portfolio", "Portfolio risk"],
  ["/compare", "Compare"],
  ["/deals", "My deals"],
] as const;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh">
        <header className="border-b border-line print:hidden">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 sm:px-6">
            <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <svg aria-hidden width="26" height="26" viewBox="0 0 26 26"><rect width="26" height="26" rx="6" fill="#2fbf71" /><path d="M6 14l7-6 7 6v6H6z" fill="#0b0d10" /><path d="M11 20v-4h4v4" fill="#2fbf71" /></svg>
              Underwrite
            </Link>
            <nav className="-mx-1 flex max-w-full items-center gap-0.5 overflow-x-auto text-sm">
              {NAV.map(([href, label]) => (
                <Link key={href} href={href} className="shrink-0 rounded-md px-2.5 py-1.5 text-sub hover:bg-surface hover:text-fg">{label}</Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
        <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-muted sm:px-6 print:hidden">
          Data: Zillow Home Value &amp; Observed Rent Indexes, Freddie Mac mortgage rates, Yahoo Finance market prices. Estimates for research, not financial advice; verify numbers before you invest.
        </footer>
      </body>
    </html>
  );
}
