export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="9" fill="rgb(var(--brand))" />
      <path d="M10 22.5c0-7.2 4.9-12.2 12.5-12.5-.2 7.7-5.2 12.6-12.5 12.5Z" fill="white" opacity=".95" />
      <path d="M10.5 22c3-3.2 5.6-5.4 9-7.4" stroke="rgb(var(--brand))" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark />
      <span className="text-[17px] font-semibold tracking-tight">FuelWell</span>
    </span>
  );
}
