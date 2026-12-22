import Link from "next/link";
import { Lock } from "lucide-react";
import { CATEGORIES } from "@/data/categories";
import { BrandLogo } from "@/components/ui/BrandMark";
import { LIVE } from "@/lib/jobs/source";

const BROWSE_LINKS = [
  { href: "/jobs", label: "All jobs" },
  {
    href: "/jobs?experience=Intern+%2F+Fresher",
    label: "Fresher and intern roles",
  },
  { href: "/jobs?workMode=Remote", label: "Remote roles" },
  // Real listings don't state notice terms yet (S0.9), so this link waits for them.
  ...(LIVE ? [] : [{ href: "/jobs?noticePeriod=Immediate", label: "Immediate joiners" }]),
  { href: "/ats-scanner", label: "Resume check" },
  { href: "/mcp", label: "Use with AI (MCP)" },
];

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="no-print on-dark bg-band text-white">
      <div className="mx-auto max-w-6xl px-4 pb-10 pt-14 sm:px-6">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <Link
              href="/"
              className="inline-flex text-white"
              aria-label="Express Jobs home"
            >
              <BrandLogo />
            </Link>
            <p className="mt-3 max-w-[34ch] text-sm leading-relaxed text-white/80">
              Open roles across India, a free resume check, and your search
              inside your AI app.
            </p>
          </div>

          <div>
            <h2 className="text-sm font-medium text-white">Tracks</h2>
            <ul className="mt-3 space-y-2.5">
              {CATEGORIES.map((category) => (
                <li key={category.slug}>
                  <Link
                    href={`/jobs/${category.slug}`}
                    className="text-sm text-white/78 transition-colors duration-150 hover:text-white"
                  >
                    {category.shortName}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-medium text-white">Browse</h2>
            <ul className="mt-3 space-y-2.5">
              {BROWSE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-white/78 transition-colors duration-150 hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-[13px] text-white/75 sm:flex-row sm:items-center sm:justify-between">
          <p className="tabular-nums">© {year} Express Jobs</p>
          <p className="inline-flex items-center gap-1.5">
            <Lock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            Resume checks run in your browser. Your resume is never uploaded.
          </p>
        </div>
      </div>
    </footer>
  );
}
