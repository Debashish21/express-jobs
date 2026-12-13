"use client";

import { Bookmark } from "lucide-react";
import { usePortalState } from "@/components/providers/PortalStateProvider";

interface SaveJobButtonProps {
  jobId: string;
  jobTitle: string;
  /** `icon` is the compact row control; `full` shows a text label. */
  variant?: "icon" | "full";
  tone?: "light" | "dark";
  className?: string;
}

export function SaveJobButton({
  jobId,
  jobTitle,
  variant = "icon",
  tone = "light",
  className = "",
}: SaveJobButtonProps) {
  const { isJobSaved, toggleSaveJob } = usePortalState();
  const saved = isJobSaved(jobId);

  const toneClass =
    tone === "dark"
      ? saved
        ? "border-white/40 bg-white/20 text-white"
        : "border-white/25 text-white hover:bg-white/10"
      : saved
        ? "border-[color-mix(in_oklch,var(--accent),transparent_65%)] bg-accent-soft text-accent-text"
        : "border-line bg-surface text-muted hover:border-[color-mix(in_oklch,var(--line),var(--ink)_20%)] hover:text-ink";

  const icon = (
    <Bookmark
      className="size-4 shrink-0 transition-[fill] duration-200"
      fill={saved ? "currentColor" : "none"}
      strokeWidth={1.75}
      aria-hidden="true"
    />
  );

  if (variant === "full") {
    return (
      <button
        type="button"
        onClick={() => toggleSaveJob(jobId, jobTitle)}
        aria-pressed={saved}
        className={`press inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium ${toneClass} ${className}`}
      >
        {icon}
        <span>{saved ? "Saved" : "Save"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => toggleSaveJob(jobId, jobTitle)}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${jobTitle} from saved` : `Save ${jobTitle}`}
      className={`press hit-area relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border ${toneClass} ${className}`}
    >
      {icon}
    </button>
  );
}
