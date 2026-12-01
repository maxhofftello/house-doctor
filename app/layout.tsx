import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/onest";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/jetbrains-mono";
import { Wordmark } from "@/components/logo";
import { Nav } from "@/components/nav";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "House Doctor: a checkup for every investment", template: "%s · House Doctor" },
  description: "Give any rental property, stock portfolio or investment a full checkup: health score, vital signs, stress tests and a prognosis from thousands of simulated futures, using real data for 28,000 US ZIP codes.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur-md print:hidden">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
            <Link href="/" aria-label="House Doctor home"><Wordmark /></Link>
            <Nav />
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">{children}</main>
        <footer className="mt-10 bg-monitor text-[#9fb3c4] print:hidden">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:grid-cols-[1fr_2fr] sm:px-6">
            <div className="text-white"><Wordmark /><p className="mt-3 text-sm text-[#9fb3c4]">A checkup for every investment.</p></div>
            <p className="text-sm leading-relaxed">
              Data: Zillow Home Value and Observed Rent Indexes (28,023 ZIP codes), Freddie Mac weekly mortgage rates, Yahoo Finance market prices.
              Health scores and simulations are estimates for research and education, not financial advice. Verify every number before you invest.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
