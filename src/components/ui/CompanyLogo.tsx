"use client";

import { useState } from "react";
import { COMPANY_DOMAINS } from "@/data/company-domains";

const iconUrl = (domain: string) =>
  `https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${domain}&size=64`;

/** "Goldman Sachs India" → "GS", "Razorpay" → "R". Ignores the bracketed and regional bits. */
function initials(company: string) {
  const words = company
    .replace(/\(.*?\)/g, "")
    .replace(/\b(India|Corporation|Company|Labs|Lifestyle|Products)\b/g, "")
    .trim()
    .split(/[\s&]+/)
    .filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? company).slice(0, 1)).toUpperCase();
}

const SIZES = {
  sm: "size-6 rounded-md p-[3px] text-[10px]",
  md: "size-10 rounded-xl p-1.5 text-[14px]",
  lg: "size-14 rounded-2xl p-2 text-lg",
} as const;

export function CompanyLogo({
  company,
  size = "md",
  className = "",
}: {
  company: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const domain = COMPANY_DOMAINS[company];
  const [failed, setFailed] = useState(false);
  const showImage = domain && !failed;

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-line bg-white font-semibold tracking-[-0.02em] ${SIZES[size]} ${
        showImage ? "" : "bg-accent-soft! text-accent-text"
      } ${className}`}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- tiny remote icons; next/image adds nothing here
        <img
          src={iconUrl(domain)}
          alt=""
          width={64}
          height={64}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="size-full object-contain"
        />
      ) : (
        initials(company)
      )}
    </span>
  );
}
