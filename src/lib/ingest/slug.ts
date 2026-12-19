import { createHash } from "node:crypto";

export function slugify(text: string, maxLength = 60): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength)
    .replace(/-+$/g, "");
}

/**
 * "senior-backend-engineer-razorpay-k3x9q2". The short hash of the job's source identity
 * keeps slugs unique when two companies post the same title.
 */
export function jobSlug(title: string, company: string, sourceKey: string): string {
  const hash = BigInt(`0x${createHash("sha1").update(sourceKey).digest("hex").slice(0, 12)}`)
    .toString(36)
    .slice(0, 6);
  return [slugify(title), slugify(company, 30), hash].filter(Boolean).join("-");
}
