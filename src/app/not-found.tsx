import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageMasthead } from "@/components/layout/PageMasthead";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <div className="bg-bg">
      <PageMasthead
        title="This page has moved on"
        description="The role may have closed, or the link has a typo. Everything still open is in the jobs list."
      />
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <Link
          href="/jobs"
          className="press inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-[15px] font-medium text-accent-ink hover:bg-accent-hover"
        >
          Browse open roles
          <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
