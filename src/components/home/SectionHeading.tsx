import type { ReactNode } from "react";

/**
 * Two-tone heading shared by the home sections, in the same voice as the hero and the
 * sentence builder: the claim in full ink, the follow-through a step quieter.
 */
export function SectionHeading({
  id,
  lead,
  tail,
  tone = "light",
  className = "",
}: {
  id: string;
  lead: ReactNode;
  tail?: ReactNode;
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <h2
      id={id}
      className={`font-display text-balance text-[length:var(--text-section)] font-semibold leading-[1.04] tracking-[-0.04em] ${className}`}
    >
      <span className={`block ${tone === "dark" ? "text-white" : "text-ink"}`}>{lead}</span>
      {tail && (
        <span
          className={`block ${tone === "dark" ? "text-[var(--sky-tint)]" : "text-[color-mix(in_oklch,var(--muted),var(--bg)_20%)]"}`}
        >
          {tail}
        </span>
      )}
    </h2>
  );
}
