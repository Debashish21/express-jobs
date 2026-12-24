import type { SalaryInfo } from "@/types/portal";

export interface PayRange {
  min?: number | null;
  max?: number | null;
  currency?: string | null;
  /** Unset when the source doesn't say. */
  per?: "year" | "month";
}

const LAKH = 100_000;
const round = (n: number) => Math.round(n * 10) / 10;
const inr = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** Which unit an amount is plainly written in. Recruiters type "2.82" (lakh), "19,700" (a month) or "2,82,000" (a year) in the same box. */
function unitOf(n: number): "lakh" | "month" | "year" | null {
  if (n >= 1 && n < 100) return "lakh";
  if (n >= 5_000 && n < LAKH) return "month";
  if (n >= LAKH) return "year";
  return null;
}

/**
 * A pay range from a hiring system's own fields, in lakh a year. Null whenever the unit isn't plain:
 * a wrong salary hurts trust more than a missing one.
 */
export function statedSalary({ min, max, currency, per }: PayRange): SalaryInfo | null {
  if (currency !== "INR" || !min || !max || max < min || max > min * 5) return null;
  const unit = unitOf(min);
  if (!unit) return null;

  let monthly = unit === "month";
  if (unit === "year") {
    // "₹35,000–1,10,000 a month" can't reach here (its minimum reads as a month); a six-figure month can.
    monthly = per === "month";
  } else if (unit === "month") {
    if (per === "year") return null;
  } else if (per === "month" || unitOf(max) !== "lakh") {
    return null;
  }
  // Past ₹1 lakh the maximum alone looks yearly; only trust that when the source says "month".
  if (unit === "month" && per !== "month" && unitOf(max) !== "month") return null;

  const toLpa = (n: number) => round(unit === "lakh" ? n : (n * (monthly ? 12 : 1)) / LAKH);
  const [minLpa, maxLpa] = [toLpa(min), toLpa(max)];
  if (minLpa < 0.5 || maxLpa > 300) return null;
  return {
    minLpa,
    maxLpa,
    ...(monthly && { structure: `${inr(min)}–${inr(max)} a month` }),
    label: "stated",
    evidence: unit === "lakh" ? `${inr(min)}–${inr(max)} lakh` : `${inr(min)}–${inr(max)}${monthly ? " a month" : ""}`,
  };
}
