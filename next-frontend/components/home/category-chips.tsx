import Link from "next/link"

import { cn } from "@/lib/utils"

type ChipCategory = { slug: string; name: string }

type CategoryChipsProps = {
  categories: ChipCategory[]
  // Slug of the category in the URL; undefined → "All" is active.
  activeSlug?: string
  className?: string
}

const chipClassName = cn(
  "shrink-0 rounded-[var(--radius-2)] bg-secondary px-3 py-1.5 text-label-md text-secondary-foreground whitespace-nowrap transition-colors outline-none",
  "hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
  "aria-[current=page]:bg-foreground aria-[current=page]:text-background"
)

// Home category filter (TabMenu): links to `/` ("All") and `/?category={slug}`.
// Native horizontal scroll with a right-edge fade, no arrow buttons (TD-06).
function CategoryChips({ categories, activeSlug, className }: CategoryChipsProps) {
  const chips = [
    { key: "all", label: "All", href: "/", active: !activeSlug },
    ...categories.map((category) => ({
      key: category.slug,
      label: category.name,
      href: `/?category=${encodeURIComponent(category.slug)}`,
      active: category.slug === activeSlug,
    })),
  ]

  return (
    <nav
      aria-label="Categories"
      data-slot="category-chips"
      className={cn(
        "relative min-w-0",
        "after:pointer-events-none after:absolute after:inset-y-0 after:right-0 after:w-12 after:bg-linear-to-l after:from-background",
        className
      )}
    >
      <ul className="flex gap-3 overflow-x-auto pr-12 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {chips.map((chip) => (
          <li key={chip.key} className="shrink-0">
            <Link
              href={chip.href}
              aria-current={chip.active ? "page" : undefined}
              className={chipClassName}
            >
              {chip.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export { CategoryChips }
export type { CategoryChipsProps, ChipCategory }
