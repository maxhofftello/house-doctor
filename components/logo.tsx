export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 28 28">
      <rect width="28" height="28" rx="8" fill="var(--color-fg)" />
      <path d="M7 15.5 14 9l7 6.5V21H7z" fill="var(--color-bg)" />
      <path d="M9.5 18.5l3-3 2.2 2 3.8-4" stroke="var(--color-accent)" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
