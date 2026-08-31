// The icon allowlist is the intersection of the lucide-react versions the
// consumers actually run: the app frontend is on 1.7.x and the marketing site
// is on 0.468.x. lucide 1.0 was a major release that renamed and removed
// exports, so an icon valid in one is not automatically valid in the other.
// Both versions are installed here under aliases purely to compute this set.

import * as lucideApp from "lucide-app";
import * as lucideSite from "lucide-site";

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
