import type { ReactNode, SVGProps } from "react";
import type { CategorySlug } from "@/types/portal";

/**
 * The track icons, drawn for Express Jobs. Each one is a small picture of the work (a terminal,
 * a network, a pen nib, a megaphone, a 2×2, a rupee coin) rather than a stock icon. Two tones:
 * an outline in currentColor and a tint from --glyph-fill (a wash of currentColor by default),
 * so they work on light and dark grounds. Nothing relies on a background colour to hide lines.
 * The parts marked `g-act` animate in when a sentence-builder tile becomes the chosen one.
 */
const GLYPHS: Record<CategorySlug, ReactNode> = {
  "software-cloud-security": (
    <>
      <path
        d="M2.75 7.25a3 3 0 0 1 3-3h12.5a3 3 0 0 1 3 3v1.5H2.75z"
        className="g-fill"
        stroke="none"
      />
      <rect x="2.75" y="4.25" width="18.5" height="15.5" rx="3" />
      <path d="M2.75 8.75h18.5" />
      <path d="m7 12 2.5 2-2.5 2" />
      <path d="M12 16h4.25" className="g-act" />
    </>
  ),
  "ai-ml-data": (
    <>
      <path d="M4.75 6.5 9.61 10.19M4.75 17.5l4.86-3.69M19.25 6.5l-4.86 3.69M19.25 17.5l-4.86-3.69M4.75 6.5v11M19.25 6.5v11" />
      <g fill="currentColor" stroke="none">
        <circle cx="4.75" cy="6.5" r="2.1" />
        <circle cx="4.75" cy="17.5" r="2.1" />
        <circle cx="19.25" cy="6.5" r="2.1" />
        <circle cx="19.25" cy="17.5" r="2.1" />
      </g>
      <circle cx="12" cy="12" r="3" className="g-fill g-act" />
    </>
  ),
  "product-design": (
    <>
      {/* The vector pen nib, the tool every design app shares. */}
      <path d="M12 21.25 5.25 12.75 8.25 6.5h7.5l3 6.25z" className="g-fill" />
      <path d="M8.75 6.5V3.75a1 1 0 0 1 1-1h4.5a1 1 0 0 1 1 1V6.5" />
      <path d="M12 21.25v-7.25" className="g-act" />
      <circle cx="12" cy="12.25" r="1.75" />
    </>
  ),
  "marketing-sales-growth": (
    <>
      <path
        d="M4 10.25v3.5a1.5 1.5 0 0 0 1.5 1.5H7l7.5 4V4.75L7 8.75H5.5A1.5 1.5 0 0 0 4 10.25z"
        className="g-fill"
      />
      <path d="m7.75 15.25.9 3.6a1.2 1.2 0 0 0 1.16.9h.39a1 1 0 0 0 .97-1.24L10.5 16" />
      <path
        d="M17.5 9.25a3.75 3.75 0 0 1 0 5.5M19.5 7a7 7 0 0 1 0 10"
        className="g-act"
      />
    </>
  ),
  "consulting-ops-hr": (
    <>
      <path
        d="M12 3.5h6a2.5 2.5 0 0 1 2.5 2.5v6H12z"
        className="g-fill g-act"
        stroke="none"
      />
      <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" />
      <path d="M12 3.5v17M3.5 12h17" />
      <circle
        cx="16.25"
        cy="7.75"
        r="1.5"
        fill="currentColor"
        stroke="none"
        className="g-act"
      />
    </>
  ),
  "finance-banking": (
    <>
      {/* A coin with a second one behind it: only the back coin's visible edge is drawn. */}
      <path d="M17.4 7.1A7.5 7.5 0 1 1 7.1 17.4" />
      <circle cx="11" cy="11" r="7.5" className="g-fill" />
      <path
        d="M8.75 7.25h4.5M8.75 9.5h4.5M10 7.25c1.6 0 2.4.8 2.4 2.25s-.8 2.25-2.4 2.25H8.75L12 15"
        className="g-act"
      />
    </>
  ),
  other: (
    <>
      {/* A briefcase: any role outside the six tracks. */}
      <rect x="3" y="7.25" width="18" height="12.5" rx="2.5" className="g-fill" />
      <path d="M8.75 7.25v-1.5a1.75 1.75 0 0 1 1.75-1.75h3a1.75 1.75 0 0 1 1.75 1.75v1.5" />
      <path d="M3 12.5h18" className="g-act" />
    </>
  ),
};

export type TrackGlyphProps = Omit<SVGProps<SVGSVGElement>, "ref"> & {
  slug: CategorySlug;
};

export function TrackGlyph({
  slug,
  className,
  strokeWidth = 1.6,
  ...rest
}: TrackGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
      className={`track-glyph ${className ?? ""}`}
    >
      {GLYPHS[slug]}
    </svg>
  );
}
