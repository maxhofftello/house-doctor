"use client";

import { useEffect, useRef, useState } from "react";

type Hit = { symbol: string; name: string; type: string; exchange: string };

/** Search box that turns "nike" into NKE. Enter adds the top match, or the typed text as a raw ticker. */
export function TickerPicker({ onAdd, disabled, placeholder = "Add a company or ticker (e.g. Nike, TTWO, SPY)" }: {
  onAdd: (symbol: string) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!q.trim()) {
      setHits([]);
      return;
    }
    const ctrl = new AbortController();
    timer.current = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const j = (await r.json()) as { results: Hit[] };
        setHits(j.results);
        setActive(0);
        setOpen(true);
      } catch {
        /* aborted or offline */
      }
    }, 220);
    return () => ctrl.abort();
  }, [q]);

  function pick(symbol: string) {
    const s = symbol.trim().toUpperCase();
    if (!s) return;
    onAdd(s);
    setQ("");
    setHits([]);
    setOpen(false);
  }

  return (
    <div className="relative w-full">
      <input
        value={q}
        disabled={disabled}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => hits.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === "Enter") { e.preventDefault(); pick(hits[active]?.symbol ?? q); }
          if (e.key === "Escape") setOpen(false);
        }}
        placeholder={placeholder}
        aria-label="Search for a company or ticker"
        className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-base outline-none placeholder:text-muted focus:border-accent disabled:opacity-50"
      />
      {open && hits.length > 0 && (
        <ul role="listbox" className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-line bg-elevated shadow-xl">
          {hits.map((h, i) => (
            <li key={h.symbol} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); pick(h.symbol); }}
                onMouseEnter={() => setActive(i)}
                className={`flex w-full items-baseline gap-3 px-3 py-2 text-left text-sm ${i === active ? "bg-line" : ""}`}
              >
                <span className="w-20 shrink-0 font-mono font-semibold">{h.symbol}</span>
                <span className="truncate text-sub">{h.name}</span>
                <span className="ml-auto shrink-0 text-xs text-muted">{h.type === "EQUITY" ? h.exchange : h.type}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
