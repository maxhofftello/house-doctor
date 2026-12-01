import { GRADE_COLOR, type Finding, type Grade, type Health } from "@/lib/health";

/** Semicircle dial: colored bands for each grade, a filled arc to the score, the score in the middle. */
export function Gauge({ health, size = 240, label = "Health score" }: { health: Health; size?: number; label?: string }) {
  const W = 240, H = 140, cx = 120, cy = 124, r = 100;
  const pt = (v: number, rr = r) => {
    const a = Math.PI * (1 - v / 100);
    return [cx + rr * Math.cos(a), cy - rr * Math.sin(a)];
  };
  const arc = (from: number, to: number, rr = r) => {
    const [x0, y0] = pt(from, rr);
    const [x1, y1] = pt(to, rr);
    return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${rr} ${rr} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
  };
  const bands: [number, number, string][] = [[0, 35, GRADE_COLOR.Critical], [35, 55, GRADE_COLOR.Watch], [55, 75, GRADE_COLOR.Stable], [75, 100, GRADE_COLOR.Healthy]];
  const color = GRADE_COLOR[health.grade];
  const [nx, ny] = pt(health.score, r);
  return (
    <figure className="m-0" style={{ width: size }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={size} height={(size * H) / W} role="img" aria-label={`${label}: ${health.score} of 100, ${health.grade}`}>
        {bands.map(([a, b, c]) => <path key={a} d={arc(a + 0.8, b - 0.8, r + 13)} stroke={c} strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.55" />)}
        <path d={arc(0, 100)} stroke="var(--color-elevated)" strokeWidth="16" fill="none" strokeLinecap="round" />
        {health.score > 0 && <path d={arc(0, Math.max(1, health.score))} stroke={color} strokeWidth="16" fill="none" strokeLinecap="round" />}
        <circle cx={nx} cy={ny} r="10" fill="var(--color-surface)" stroke={color} strokeWidth="4" />
        <text x={cx} y={cy - 22} textAnchor="middle" style={{ font: "700 54px var(--font-display)", fill: "var(--color-fg)", letterSpacing: "-0.03em" }}>{health.score}</text>
        <text x={cx} y={cy + 2} textAnchor="middle" style={{ font: "600 15px var(--font-sans)", fill: color }}>{health.grade}</text>
      </svg>
    </figure>
  );
}

export function Findings({ items, max = 5 }: { items: Finding[]; max?: number }) {
  const icon = { bad: "!", warn: "~", good: "✓" };
  const cls = { bad: "bg-down/12 text-down", warn: "bg-warn/15 text-warn", good: "bg-up/12 text-up" };
  return (
    <ul className="space-y-2.5">
      {items.slice(0, max).map((f) => (
        <li key={f.text} className="flex items-start gap-3 text-[15px] leading-snug">
          <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-xs font-bold ${cls[f.tone]}`} aria-hidden>{icon[f.tone]}</span>
          <span>{f.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Heartbeat trace for monitor headers and the hero. */
export function Ecg({ className = "", color = "var(--color-screen)", width = 220, height = 40, animate = true }: { className?: string; color?: string; width?: number; height?: number; animate?: boolean }) {
  const d = "M0 26 H52 L60 26 L66 10 L74 38 L80 20 L85 26 H122 L128 26 L134 4 L142 40 L148 18 L153 26 H220";
  return (
    <svg className={className} width={width} height={height} viewBox="0 0 220 44" preserveAspectRatio="none" aria-hidden>
      <path d={d} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" className={animate ? "ecg" : ""} style={{ ["--len" as string]: 360 }} />
    </svg>
  );
}

export type Vital = { label: string; value: string; sub?: string; status?: "ok" | "warn" | "bad"; tip?: string };

/** Dark patient-monitor panel of readouts. */
export function Monitor({ title = "Vital signs", vitals }: { title?: string; vitals: Vital[] }) {
  const color = { ok: "var(--color-screen)", warn: "#fbbf24", bad: "#ff6b6b" };
  return (
    <section className="overflow-hidden rounded-2xl bg-monitor text-white shadow-[var(--shadow-lg)]">
      <div className="flex items-center justify-between gap-4 border-b border-monitor-line px-5 py-3">
        <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-[#8fb0c6]">
          <span className="blip h-2 w-2 rounded-full bg-pulse" />{title}
        </span>
        <Ecg width={140} height={26} />
      </div>
      <div className="grid grid-cols-2 gap-px bg-monitor-line sm:grid-cols-3">
        {vitals.map((v) => (
          <div key={v.label} className="bg-monitor px-5 py-4" title={v.tip}>
            <span className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#7f97ab]">{v.label}</span>
            <b className="mt-1 block font-mono text-2xl font-semibold tabular-nums" style={{ color: color[v.status ?? "ok"] }}>{v.value}</b>
            {v.sub && <span className="block text-xs text-[#7f97ab]">{v.sub}</span>}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Section heading with an eyebrow label. */
export function Head({ eyebrow, title, sub, right }: { eyebrow: string; title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="max-w-3xl">
        <span className="eyebrow">{eyebrow}</span>
        <h2 className="mt-1.5 text-2xl font-bold">{title}</h2>
        {sub && <p className="mt-1 text-sub">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

/** Small score + grade badge for tables and cards. */
export function HealthPill({ score, grade }: { score: number; grade: string }) {
  const c = GRADE_COLOR[grade as Grade] ?? "var(--color-muted)";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold" style={{ color: c, borderColor: `color-mix(in srgb, ${c} 35%, transparent)`, background: `color-mix(in srgb, ${c} 9%, transparent)` }}>
      <span className="font-mono text-[13px] tabular-nums">{score}</span>{grade}
    </span>
  );
}

