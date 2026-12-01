/** House Doctor mark: a house with a heartbeat inside and a stethoscope over it. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 48 48">
      <rect width="48" height="48" rx="12" fill="#0F766E" />
      <path d="M10 22.5 24 11l14 11.5V37H10z" fill="#fff" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M13 27.5h5l2.2-4.5 3.4 9 2.6-6.5 1.6 2h7" fill="none" stroke="#E5484D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19 5.5v3.2a5 5 0 0 0 10 0V5.5" fill="none" stroke="#B9F3E4" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M24 13.7c6 2 15.5 4 15.5 13.3v4.5" fill="none" stroke="#B9F3E4" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="39.5" cy="35.2" r="4" fill="#0F766E" stroke="#B9F3E4" strokeWidth="2.2" />
      <circle cx="39.5" cy="35.2" r="1.3" fill="#B9F3E4" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <Logo />
      <span className="font-display text-[19px] font-bold tracking-tight">House<span className="text-accent">Doctor</span></span>
    </span>
  );
}
