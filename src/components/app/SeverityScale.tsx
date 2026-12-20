import * as React from "react";
import { cn } from "@/lib/utils";

/** Hue from calm green (1) through amber to red (10). */
function tone(n: number): string {
  const hue = 150 - ((n - 1) / 9) * 125;
  return `oklch(0.7 0.15 ${hue})`;
}

/**
 * A 1–10 severity picker shown as one row of steps. Every step up to the
 * chosen one fills with its colour, so the choice reads as an amount at a
 * glance; arrow keys move it like any slider.
 */
export function SeverityScale({
  value,
  onChange,
  label,
  describe,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
  describe: (n: number) => string;
}) {
  const [hover, setHover] = React.useState<number | null>(null);
  const shown = hover ?? value;
  const onKey = (e: React.KeyboardEvent) => {
    const step =
      e.key === "ArrowRight" || e.key === "ArrowUp"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowDown"
          ? -1
          : 0;
    if (step) {
      e.preventDefault();
      onChange(Math.min(10, Math.max(1, value + step)));
    } else if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      onChange(e.key === "0" ? 10 : Number(e.key));
    }
  };
  return (
    <div>
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={10}
        aria-valuenow={value}
        aria-valuetext={describe(value)}
        onKeyDown={onKey}
        onMouseLeave={() => setHover(null)}
        className="flex gap-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
          const on = n <= shown;
          return (
            <button
              key={n}
              type="button"
              tabIndex={-1}
              onMouseEnter={() => setHover(n)}
              onClick={() => onChange(n)}
              className={cn(
                "press h-8 flex-1 rounded-md text-xs font-medium tabular-nums transition-[background-color,color] duration-[var(--motion-quick)]",
                on ? "text-white" : "bg-muted text-muted-foreground hover:text-foreground",
              )}
              style={on ? { background: tone(n) } : undefined}
            >
              {n}
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">
        <span className="font-medium" style={{ color: tone(shown) }}>
          {describe(shown)}
        </span>
      </p>
    </div>
  );
}
