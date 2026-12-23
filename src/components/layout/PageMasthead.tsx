import Link from "next/link";
import { CATEGORY_ICONS } from "@/data/category-icons";
import type { CategorySlug } from "@/types/portal";
import { ChevronRight, LayoutGrid } from "lucide-react";
import type { ReactNode } from "react";

interface Crumb {
  href?: string;
  label: string;
}

interface PageMastheadProps {
  crumbs?: Crumb[];
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
  /** Phones: keep a small aside beside the title instead of on its own row below. */
  asideBeside?: boolean;
  children?: ReactNode;
}

export function PageMasthead({ crumbs, eyebrow, title, description, aside, asideBeside = false, children }: PageMastheadProps) {
  return (
    <section className="sky-masthead on-dark text-white">
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-24 sm:px-6 sm:pb-10 sm:pt-28">
        {crumbs && crumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-5">
            <ol className="flex min-w-0 items-center gap-1 text-[13px] text-white/78">
              {crumbs.map((crumb, i) => {
                const last = i === crumbs.length - 1;
                return (
                  <li key={crumb.label} className={`flex items-center gap-1 ${last ? "min-w-0" : "shrink-0"}`}>
                    {crumb.href && !last ? (
                      <Link href={crumb.href} className="transition-colors hover:text-white">
                        {crumb.label}
                      </Link>
                    ) : (
                      <span aria-current={last ? "page" : undefined} className="truncate text-white/90">
                        {crumb.label}
                      </span>
                    )}
                    {!last && <ChevronRight className="size-3.5 shrink-0 text-white/40" aria-hidden="true" />}
                  </li>
                );
              })}
            </ol>
          </nav>
        )}
        <div
          className={`flex md:flex-row md:items-end md:justify-between ${asideBeside ? "flex-row items-start justify-between gap-3 md:gap-5" : "flex-col gap-5"}`}
        >
          <div className="min-w-0 max-w-3xl">
            {eyebrow && <div className="mb-2 text-sm text-white/75">{eyebrow}</div>}
            <h1 className="font-display text-balance [overflow-wrap:anywhere] text-[length:var(--text-h2)] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[2.5rem]">
              {title}
            </h1>
            {description && (
              <p className="mt-3 max-w-2xl text-pretty text-base leading-relaxed text-white/80">{description}</p>
            )}
          </div>
          {aside && <div className="shrink-0 empty:hidden">{aside}</div>}
        </div>
        {children}
      </div>
    </section>
  );
}

export function TrackNav({
  items,
}: {
  items: { href: string; label: string; count: number; active: boolean; slug?: CategorySlug }[];
}) {
  return (
    <nav
      aria-label="Tracks"
      className="-mx-4 mt-7 overflow-x-auto px-4 [mask-image:linear-gradient(to_right,black_calc(100%-40px),transparent)] [scrollbar-width:none] sm:mx-0 sm:px-0 lg:overflow-visible lg:[mask-image:none] [&::-webkit-scrollbar]:hidden"
    >
      {/* Narrow screens scroll the row (the fade hints at more); wide screens wrap it, so no track is hidden. */}
      <ul className="flex w-max items-center gap-1.5 pe-8 lg:w-auto lg:flex-wrap lg:pe-0">
        {items.map((item) => {
          const Icon = item.slug ? CATEGORY_ICONS[item.slug] : LayoutGrid;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={`press inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium ${
                  item.active ? "bg-white text-ink" : "text-white/80 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="size-4 shrink-0 opacity-75" strokeWidth={1.75} aria-hidden="true" />
                {item.label}
                <span className={`tabular-nums ${item.active ? "text-muted" : "text-white/75"}`}>{item.count}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
