import { cn } from "@niveshghar/ui/lib/utils";

import { LOGO_GHA, LOGO_GHA_TRANSFORM, LOGO_ROOF, LOGO_VIEWBOX } from "@/lib/logo-paths";

/** The NiveshGhar mark in the current text colour, so it follows the theme. Decorative unless given a `label`. */
export function LogoMark({ className, label }: { className?: string; label?: string }) {
  return (
    <svg
      viewBox={LOGO_VIEWBOX}
      className={cn("size-6 shrink-0", className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={LOGO_ROOF} fill="none" stroke="currentColor" strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round" />
      <path d={LOGO_GHA} transform={LOGO_GHA_TRANSFORM} fill="currentColor" />
    </svg>
  );
}

/** The mark with the name beside it. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 leading-none font-semibold tracking-tight", className)}>
      {/* ઘ hangs below the text baseline, so the mark is raised a little to look centred with the name. */}
      <LogoMark className="-translate-y-[6%]" />
      NiveshGhar
    </span>
  );
}
