import * as React from "react";
import { cn } from "@/lib/utils";

export type SegmentedOption<T extends string | number | null> = {
  value: T;
  label: React.ReactNode;
};

type Box = { x: number; y: number; w: number; h: number };

/**
 * One-of-N switch whose highlight slides to the chosen option instead of
 * jumping. The thumb is measured off the active button (so labels of any
 * width, and rows that wrap, just work) and placed with a transform; the
 * first placement is instant, later ones glide on the base clock.
 */
export function Segmented<T extends string | number | null>({
  value,
  onChange,
  options,
  label,
  fill,
  className,
  itemClassName,
}: {
  value: T;
  onChange: (value: T) => void;
  options: SegmentedOption<T>[];
  /** Accessible name of the group. */
  label?: string;
  /** Stretch options to share the full width. */
  fill?: boolean;
  className?: string;
  itemClassName?: string;
}) {
  const root = React.useRef<HTMLDivElement>(null);
  const items = React.useRef(new Map<T, HTMLButtonElement>());
  const [box, setBox] = React.useState<Box | null>(null);
  const [animate, setAnimate] = React.useState(false);

  const measure = React.useCallback(() => {
    const el = items.current.get(value);
    if (!el) return setBox(null);
    setBox({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
  }, [value]);

  React.useLayoutEffect(() => {
    measure();
  }, [measure]);

  React.useEffect(() => {
    const id = requestAnimationFrame(() => setAnimate(true));
    const el = root.current;
    if (!el) return () => cancelAnimationFrame(id);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(id);
      ro.disconnect();
    };
  }, [measure]);

  const move = (dir: 1 | -1) => {
    const i = options.findIndex((o) => o.value === value);
    const next = options[(i + dir + options.length) % options.length];
    onChange(next.value);
    items.current.get(next.value)?.focus();
  };

  return (
    <div
      ref={root}
      role="radiogroup"
      aria-label={label}
      className={cn(
        "relative isolate flex rounded-lg border p-0.5",
        fill ? "w-full" : "w-fit",
        className,
      )}
    >
      {box && (
        <span
          aria-hidden
          className={cn(
            "absolute left-0 top-0 -z-10 rounded-md bg-secondary shadow-xs",
            animate &&
              "transition-[transform,width,height] duration-[var(--motion-base)] ease-out-soft",
          )}
          style={{
            width: box.w,
            height: box.h,
            transform: `translate(${box.x}px, ${box.y}px)`,
          }}
        />
      )}
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            ref={(el) => {
              if (el) items.current.set(o.value, el);
              else items.current.delete(o.value);
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                e.preventDefault();
                move(1);
              } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                e.preventDefault();
                move(-1);
              }
            }}
            className={cn(
              "press inline-flex h-7 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              !box && active && "bg-secondary",
              fill && "flex-1",
              itemClassName,
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
