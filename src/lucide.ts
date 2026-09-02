// The icon allowlist is the intersection of the lucide-react versions the
// consumers actually run: the app frontend is on 1.7.x and the marketing site
// is on 0.468.x. lucide 1.0 was a major release that renamed and removed
// exports, so an icon valid in one is not automatically valid in the other.
// Both versions are installed here under aliases purely to compute this set.

import * as lucideApp from "lucide-app";
import * as lucideSite from "lucide-site";
import rendered from "../icons.json";

/** Icon components are the PascalCase exports. Everything else (helpers such as
 *  createLucideIcon, lowercase aliases, default) is filtered out. "Icon" is also
 *  excluded even though it is PascalCase: it is lucide's generic base renderer,
 *  not a glyph, and takes an iconNode prop rather than rendering anything on its
 *  own, so a catalog entry naming it would pass validation and render blank. */
export function iconNames(mod: Record<string, unknown>): Set<string> {
  return new Set(
    Object.keys(mod).filter((name) => /^[A-Z][A-Za-z0-9]*$/.test(name) && name !== "Icon"),
  );
}

export function sharedLucideIcons(): Set<string> {
  const app = iconNames(lucideApp as Record<string, unknown>);
  const site = iconNames(lucideSite as Record<string, unknown>);
  return new Set([...app].filter((name) => site.has(name)));
}

/**
 * The set an entry's icon must belong to: names lucide exports in BOTH consumer
 * versions AND that both consumers actually render.
 *
 * The lucide intersection alone is not the real constraint. Both consumers
 * resolve an icon through a small curated map and fall back to a puzzle piece,
 * so an icon that clears the intersection but is missing from those maps passes
 * validation and then renders as a fallback in every surface, silently. The
 * intersection is still applied, so icons.json cannot name something lucide
 * does not export.
 */
export function renderableIcons(): Set<string> {
  const shared = sharedLucideIcons();
  const declared: string[] = rendered.icons;
  const missing = declared.filter((name) => !shared.has(name));
  if (missing.length > 0) {
    throw new Error(
      `icons.json names icons that are not shared lucide exports: ${missing.join(", ")}`,
    );
  }
  return new Set(declared);
}
