import type { Metadata } from "next";
import Link from "next/link";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Logo } from "@/components/logo";
import { Nav } from "@/components/nav";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Underwrite: know the risk before you invest", template: "%s · Underwrite" },
  description: "Analyze rental properties, screen 28,000 US ZIP codes, run bank-style risk reports on stock portfolios, and compare real estate against stocks, bonds and gold with real data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh">
        <header className="sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur-md print:hidden">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight">
              <Logo />
              Underwrite
            </Link>
            <Nav />
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">{children}</main>
        <footer className="border-t border-line print:hidden">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-muted sm:px-6">
            <span className="flex items-center gap-2 font-medium text-sub"><Logo /> Underwrite</span>
            <span className="max-w-2xl">Data: Zillow Home Value &amp; Observed Rent Indexes, Freddie Mac mortgage rates, Yahoo Finance market prices. Estimates for research, not financial advice; verify numbers before you invest.</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
