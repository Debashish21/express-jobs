"use client";

import { useState } from "react";

/**
 * Company domains, used only to fetch each employer's own site icon. Add a line when a new
 * company starts listing; anything missing (or any icon that fails to load) gets a lettered tile.
 */
const DOMAINS: Record<string, string> = {
  "American Express India": "americanexpress.com",
  "Atlassian India": "atlassian.com",
  "Bain Capability Network": "bain.com",
  Blinkit: "blinkit.com",
  BrowserStack: "browserstack.com",
  CRED: "cred.club",
  Chargebee: "chargebee.com",
  "Clear (ClearTax)": "cleartax.in",
  Darwinbox: "darwinbox.com",
  "Deloitte USI": "deloitte.com",
  Dream11: "dream11.com",
  "EY India (SaT)": "ey.com",
  "Flipkart Ekart": "flipkart.com",
  Flipkart: "flipkart.com",
  Freshworks: "freshworks.com",
  "Goldman Sachs India": "goldmansachs.com",
  Groww: "groww.in",
  "Honasa Consumer (Mamaearth)": "mamaearth.in",
  "JPMorgan Chase India": "jpmorganchase.com",
  Juspay: "juspay.in",
  "Kotak Investment Banking": "kotak.com",
  "Krutrim AI": "olakrutrim.com",
  Lenskart: "lenskart.com",
  "McKinsey & Company India": "mckinsey.com",
  Meesho: "meesho.com",
  "Microsoft IDC": "microsoft.com",
  "Motilal Oswal Institutional Equities": "motilaloswal.com",
  Nykaa: "nykaa.com",
  PhonePe: "phonepe.com",
  Postman: "postman.com",
  Razorpay: "razorpay.com",
  "Sarvam AI": "sarvam.ai",
  Smallcase: "smallcase.com",
  Swiggy: "swiggy.com",
  "Tata Consumer Products": "tataconsumer.com",
  "Urban Company": "urbancompany.com",
  Zepto: "zeptonow.com",
  "Zerodha Fund House": "zerodhafundhouse.com",
  Zerodha: "zerodha.com",
  "Zoho AI Labs": "zoho.com",
  "Zoho Corporation": "zoho.com",
  Zomato: "zomato.com",
  "boAt Lifestyle": "boat-lifestyle.com",
};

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
  const domain = DOMAINS[company];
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
