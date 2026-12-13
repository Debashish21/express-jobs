import { ChevronDown } from "lucide-react";
import type { SelectHTMLAttributes } from "react";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
}

/** Native select (keeps the OS picker on mobile) with consistent styling across browsers. */
export function Select({ className = "", wrapperClassName = "", children, ...props }: SelectProps) {
  return (
    <div className={`relative ${wrapperClassName}`}>
      <select
        {...props}
        className={`h-11 w-full appearance-none truncate rounded-xl border border-line bg-surface pe-9 ps-3.5 text-base text-ink transition-colors hover:border-[color-mix(in_oklch,var(--line),var(--ink)_18%)] focus:border-accent focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 sm:h-10 sm:text-sm ${className}`}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    </div>
  );
}
