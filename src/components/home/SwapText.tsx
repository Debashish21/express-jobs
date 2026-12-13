"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

interface SwapTextProps {
  /** Changing this key triggers the crossfade. */
  swapKey: string;
  children: ReactNode;
  className?: string;
}

/**
 * Blur-bridge crossfade: the outgoing content blurs out while the incoming content blurs in
 * in the same grid cell, and the wrapper width eases to the new content.
 */
export function SwapText({ swapKey, children, className = "" }: SwapTextProps) {
  const [items, setItems] = useState<{ key: string; node: ReactNode; leaving: boolean; animate: boolean }[]>([
    { key: swapKey, node: children, leaving: false, animate: false },
  ]);
  const [width, setWidth] = useState<number | undefined>(undefined);
  const currentRef = useRef<HTMLSpanElement>(null);
  const firstRender = useRef(true);

  useLayoutEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setItems((prev) => {
      if (prev[prev.length - 1]?.key === swapKey) {
        return prev.map((i) => (i.key === swapKey ? { ...i, node: children } : i));
      }
      return [
        ...prev.filter((i) => !i.leaving).map((i) => ({ ...i, leaving: true })),
        { key: swapKey, node: children, leaving: false, animate: true },
      ];
    });
    const timer = setTimeout(() => setItems((prev) => prev.filter((i) => !i.leaving)), 130);
    return () => clearTimeout(timer);
    // `children` is intentionally read only when the key changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swapKey]);

  useLayoutEffect(() => {
    if (currentRef.current) setWidth(currentRef.current.offsetWidth);
  }, [items]);

  return (
    <span
      className={`swap-stack ${className}`}
      style={{
        width,
        transition: width === undefined ? undefined : "width 190ms var(--ease-out)",
      }}
    >
      {items.map((item) => (
        <span
          key={item.key}
          ref={item.leaving ? undefined : currentRef}
          className={item.leaving ? "swap-out" : item.animate ? "swap-in" : undefined}
          aria-hidden={item.leaving || undefined}
        >
          {item.node}
        </span>
      ))}
    </span>
  );
}
