/**
 * Express Jobs mark: a forward-leaning E cut out of a rounded tile, with two speed streaks.
 * One colour (currentColor); the letter is a cut-out, so it works on any background.
 */
export const BRAND_MARK_PATH =
  "M7 0H17A7 7 0 0 1 24 7V17A7 7 0 0 1 17 24H7A7 7 0 0 1 0 17V7A7 7 0 0 1 7 0Z M10 6L19.8 6L19.25 8.5L12.05 8.5L11.55 10.75L16.75 10.75L16.2 13.25L11 13.25L10.51 15.5L17.71 15.5L17.16 18L7.36 18Z M5.6 6L9.7 6L9.15 8.5L5.05 8.5Z M2.96 10.75L8.66 10.75L8.11 13.25L2.41 13.25Z";

export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg className={`shrink-0 ${className}`} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" fillRule="evenodd" d={BRAND_MARK_PATH} />
    </svg>
  );
}

/** Mark plus wordmark. "Jobs" sits a step quieter, echoing the two-tone headlines. */
export function BrandLogo({ markClassName = "size-6", className = "" }: { markClassName?: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <BrandMark className={markClassName} />
      <span className="font-display text-[17px] font-semibold tracking-[-0.025em]">
        Express <span className="opacity-60">Jobs</span>
      </span>
    </span>
  );
}
