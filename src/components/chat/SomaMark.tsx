import * as React from "react";
import { cn } from "@/lib/utils";

const PETALS = [
  { angle: 0, color: "#3fd3b6" },
  { angle: 120, color: "#8ff0d8" },
  { angle: 240, color: "#ff9a7d" },
];

/**
 * Soma AI's mark: the nucleus of the Soma logo — three overlapping cells in
 * the brand's teal, mint and coral inside a thin membrane, around a white core. Idle, it breathes and turns slowly;
 * thinking, it turns faster and a satellite circles it. Pure SVG and CSS, so it
 * stays crisp at any size and stops moving when the user prefers less motion.
 */
export function SomaMark({
  size = 48,
  state = "idle",
  className,
}: {
  size?: number;
  state?: "idle" | "thinking";
  className?: string;
}) {
  const id = React.useId().replace(/:/g, "");
  const thinking = state === "thinking";
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      aria-hidden
      className={cn("shrink-0 overflow-visible", className)}
      data-state={state}
    >
      <defs>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0%" stopColor="oklch(0.74 0.13 172)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="oklch(0.74 0.13 172)" stopOpacity="0" />
        </radialGradient>
        {PETALS.map((p, i) => (
          <radialGradient key={i} id={`${id}-p${i}`} cx="50%" cy="35%" r="65%">
            <stop offset="0%" stopColor={p.color} stopOpacity="0.95" />
            <stop offset="100%" stopColor={p.color} stopOpacity="0.75" />
          </radialGradient>
        ))}
      </defs>
      <circle
        cx="24"
        cy="24"
        r="23"
        fill={`url(#${id}-glow)`}
        className={cn("soma-mark-breathe", thinking && "soma-mark-fast")}
      />
      <circle
        cx="24"
        cy="24"
        r="21"
        fill="currentColor"
        fillOpacity="0.05"
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="1"
      />
      <g className={cn("soma-mark-spin", thinking && "soma-mark-fast")}>
        {PETALS.map((p, i) => (
          <circle
            key={i}
            cx="24"
            cy="17.2"
            r="10"
            fill={`url(#${id}-p${i})`}
            transform={`rotate(${p.angle} 24 24)`}
          />
        ))}
      </g>
      <circle
        cx="24"
        cy="24"
        r="3.4"
        fill="white"
        fillOpacity="0.92"
        className={cn("soma-mark-core", thinking && "soma-mark-fast")}
      />
      {thinking && (
        <g className="soma-mark-orbit">
          <circle cx="24" cy="3" r="2" fill="#ff9a7d" />
        </g>
      )}
    </svg>
  );
}
