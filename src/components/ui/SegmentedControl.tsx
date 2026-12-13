"use client";

import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Accessible name when `label` is not plain text. */
  ariaLabel?: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  size?: "sm" | "md";
  tone?: "light" | "dark";
  fullWidth?: boolean;
  className?: string;
}

/**
 * Single-choice control (radiogroup) with a sliding thumb.
 * Arrow keys move the selection; only the selected option is in the tab order.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  size = "md",
  tone = "light",
  fullWidth = false,
  className = "",
}: SegmentedControlProps<T>) {
  const listRef = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null);
  const [animate, setAnimate] = useState(false);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const active = list.querySelector<HTMLElement>('[aria-checked="true"]');
      if (active) setThumb({ x: active.offsetLeft, w: active.offsetWidth });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [value, options.length]);

  useLayoutEffect(() => {
    // Skip the slide on first paint; animate only real changes.
    const id = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useLayoutEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (list && active && list.scrollWidth > list.clientWidth) {
      const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
      const left = active.offsetLeft - 16;
      const right = active.offsetLeft + active.offsetWidth + 16 - list.clientWidth;
      if (list.scrollLeft > left) list.scrollTo({ left, behavior });
      else if (list.scrollLeft < right) list.scrollTo({ left: right, behavior });
    }
  }, [value]);

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const idx = options.findIndex((o) => o.value === value);
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (idx + 1) % options.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (idx - 1 + options.length) % options.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = options.length - 1;
    if (next < 0) return;
    e.preventDefault();
    onChange(options[next].value);
    requestAnimationFrame(() => {
      listRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    });
  }

  const dark = tone === "dark";
  const height = size === "sm" ? "h-8" : "h-9";
  const text = size === "sm" ? "text-[13px]" : "text-sm";

  return (
    <div
      ref={listRef}
      role="radiogroup"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className={`relative isolate inline-flex max-w-full items-center overflow-x-auto rounded-full p-[3px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
        fullWidth ? "flex w-full" : ""
      } ${dark ? "bg-white/10" : "border border-line bg-surface-subtle"} ${className}`}
    >
      {thumb && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-[3px] start-0 -z-10 rounded-full ${
            dark ? "bg-white/20" : "bg-surface shadow-[0_1px_2px_oklch(0.2_0.02_260/0.1),0_0_0_0.5px_oklch(0.2_0.02_260/0.06)]"
          }`}
          style={{
            width: thumb.w,
            transform: `translateX(${thumb.x}px)`,
            transition: animate
              ? "transform 280ms var(--ease-in-out), width 280ms var(--ease-in-out)"
              : "none",
          }}
        />
      )}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.ariaLabel}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={`relative inline-flex ${height} shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 ${text} font-medium transition-colors duration-200 ${
              fullWidth ? "flex-1" : ""
            } ${
              selected
                ? dark
                  ? "text-white"
                  : "text-ink"
                : dark
                  ? "text-white/80 hover:text-white"
                  : "text-muted hover:text-ink"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
