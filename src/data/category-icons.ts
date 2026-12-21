import { createElement, type ComponentType, type SVGProps } from "react";
import { TrackGlyph } from "@/components/ui/TrackGlyph";
import type { CategorySlug } from "@/types/portal";

export type TrackIconComponent = ComponentType<
  Omit<SVGProps<SVGSVGElement>, "ref">
>;

function glyphFor(slug: CategorySlug): TrackIconComponent {
  const Icon = (props: Omit<SVGProps<SVGSVGElement>, "ref">) =>
    createElement(TrackGlyph, { ...props, slug });
  Icon.displayName = `TrackIcon(${slug})`;
  return Icon;
}

/** One icon per track (the Express Jobs glyphs), shared by the nav, track pages, tabs and the sentence builder. */
export const CATEGORY_ICONS: Record<CategorySlug, TrackIconComponent> = {
  "software-cloud-security": glyphFor("software-cloud-security"),
  "ai-ml-data": glyphFor("ai-ml-data"),
  "product-design": glyphFor("product-design"),
  "marketing-sales-growth": glyphFor("marketing-sales-growth"),
  "consulting-ops-hr": glyphFor("consulting-ops-hr"),
  "finance-banking": glyphFor("finance-banking"),
  other: glyphFor("other"),
};
