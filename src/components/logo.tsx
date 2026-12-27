import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <rect width="64" height="64" rx="16" fill="var(--primary)" />
      <path
        d="M22 46V18h12.5a9.5 9.5 0 0 1 0 19H22"
        fill="none"
        stroke="var(--primary-foreground)"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="45" cy="45" r="4" fill="var(--chart-2)" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="font-display text-2xl leading-none tracking-tight">Pocketwise</span>
    </span>
  );
}