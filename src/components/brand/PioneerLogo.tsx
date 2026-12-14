import { cn } from "@/lib/utils";

/** PBE "P" monogram with a live rotating globe and gold orbit. Pure SVG + CSS, works offline. */
export function PioneerLogo({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={cn("shrink-0", className)} role="img" aria-label="Pioneer Business Empire logo">
      <defs>
        <radialGradient id="pbe-globe" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="hsl(var(--royal-blue) / 1)" />
          <stop offset="60%" stopColor="hsl(222 75% 28%)" />
          <stop offset="100%" stopColor="hsl(var(--midnight))" />
        </radialGradient>
        <linearGradient id="pbe-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="hsl(42 85% 78%)" />
          <stop offset="50%" stopColor="hsl(var(--gold))" />
          <stop offset="100%" stopColor="hsl(36 60% 40%)" />
        </linearGradient>
        <clipPath id="pbe-clip"><circle cx="50" cy="50" r="34" /></clipPath>
      </defs>
      <circle cx="50" cy="50" r="47" fill="none" stroke="url(#pbe-gold)" strokeWidth="2.5" />
      <circle cx="50" cy="50" r="34" fill="url(#pbe-globe)" />
      <g clipPath="url(#pbe-clip)" stroke="hsl(210 100% 85% / 0.55)" strokeWidth="1" fill="none">
        <ellipse cx="50" cy="50" rx="34" ry="12" />
        <line x1="16" y1="50" x2="84" y2="50" />
        <ellipse cx="50" cy="50" rx="34" ry="26" opacity="0.5" />
        <g className="pbe-spin-meridians">
          {[-68, -51, -34, -17, 0, 17, 34, 51, 68, 85].map((x) => (
            <ellipse key={x} cx={50 + x} cy="50" rx="9" ry="34" />
          ))}
        </g>
      </g>
      <g className="pbe-orbit" style={{ transformOrigin: "50px 50px" }}>
        <ellipse cx="50" cy="50" rx="46" ry="14" fill="none" stroke="url(#pbe-gold)" strokeWidth="2" transform="rotate(-25 50 50)" />
        <circle cx="94" cy="38" r="2.6" fill="hsl(var(--gold))" />
      </g>
      <path d="M38 76 V26 H56 a14 14 0 0 1 0 28 H48 V76 Z M48 35 V45 H55 a5 5 0 0 0 0 -10 Z" fill="url(#pbe-gold)" stroke="hsl(var(--midnight))" strokeWidth="1.2" fillRule="evenodd" />
    </svg>
  );
}

export function PioneerWordmark({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn("leading-tight", className)}>
      <div className="font-display font-bold tracking-wide text-foreground">Pioneer Business Empire</div>
      {!compact && <div className="text-[10px] font-semibold tracking-[0.3em] text-gold">BUILD. MANAGE. GROW.</div>}
    </div>
  );
}
