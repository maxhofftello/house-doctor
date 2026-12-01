import type { Metadata } from "next";
import Link from "next/link";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Underwrite: rental property analysis with real risk", template: "%s · Underwrite" },
  description: "Analyze any rental property deal in the US: cash flow, returns, stress tests and the chance it loses money, using real local rent, price and mortgage-rate data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh">
        <header className="border-b border-line print:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <svg aria-hidden width="26" height="26" viewBox="0 0 26 26"><rect width="26" height="26" rx="6" fill="#2fbf71" /><path d="M6 14l7-6 7 6v6H6z" fill="#0b0d10" /><path d="M11 20v-4h4v4" fill="#2fbf71" /></svg>
              Underwrite
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              <Link href="/analyze" className="rounded-md px-3 py-1.5 text-sub hover:bg-surface hover:text-fg">Analyze a deal</Link>
              <Link href="/deals" className="rounded-md px-3 py-1.5 text-sub hover:bg-surface hover:text-fg">My deals</Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
        <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-muted sm:px-6 print:hidden">
          Data: Zillow Home Value &amp; Observed Rent Indexes, Freddie Mac mortgage rates. Estimates for research, not financial advice; verify numbers before you buy.
        </footer>
      </body>
    </html>
  );
}
