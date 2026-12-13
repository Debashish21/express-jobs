"use client";

import type { ComponentPropsWithoutRef } from "react";
import { useInViewOnce } from "@/lib/use-in-view";

/** A <section> that sets data-in-view once it scrolls into view, so server-rendered children can animate with CSS. */
export function InViewSection(props: ComponentPropsWithoutRef<"section">) {
  const { ref, inView } = useInViewOnce<HTMLElement>();
  return <section ref={ref} data-in-view={inView} {...props} />;
}
