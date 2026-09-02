// The eight cross-field rules, numbered and listed in README.md. Schema
// validation alone cannot express them because each spans multiple fields or
// multiple entries. Pure and side-effect free: filesystem and icon-list lookups
// arrive as callbacks so the rules are testable without either.

import { RESERVED_PLUGIN_IDS, type PluginEntry } from "./schema";
import { compare } from "./semver";

export interface Violation {
  id: string;
  /** Which of the eight rules failed. Printed as "[rule 4]" by the validate
   *  CLI, so the numbering is part of the contributor-facing output and matches
   *  the numbered list in README.md. Do not renumber. */
  rule: number;
  message: string;
}

export interface ValidateOptions {
  iconAllowlist: ReadonlySet<string>;
  screenshotExists: (id: string, file: string) => boolean;
}

export function checkEntries(entries: PluginEntry[], opts: ValidateOptions): Violation[] {
  const violations: Violation[] = [];
  const seen = new Set<string>();

  for (const e of entries) {
    const versions = e.versions ?? [];

    // Rule 1: planned entries describe something that does not exist yet.
    if (e.status === "planned") {
      if (versions.length > 0) {
        violations.push({ id: e.id, rule: 1, message: "planned entries must not have versions" });
      }
      if (e.source !== undefined) {
        violations.push({ id: e.id, rule: 1, message: "planned entries must not have source" });
      }
    }

    // Rule 2: an available plugin has shipped at least once.
    if (e.status === "available" && versions.length === 0) {
      violations.push({ id: e.id, rule: 2, message: "available entries need at least one version" });
    }

    // Rule 3: newest first, no duplicates.
    for (let i = 1; i < versions.length; i++) {
      const prev = versions[i - 1]!;
      const cur = versions[i]!;
      if (compare(prev.version, cur.version) <= 0) {
        violations.push({
          id: e.id,
          rule: 3,
          message: `versions must be strictly descending: ${prev.version} then ${cur.version}`,
        });
      }
    }

    // Rule 4: reading oldest to newest, the app floor never drops.
    const ascending = [...versions].sort((a, b) => compare(a.version, b.version));
    for (let i = 1; i < ascending.length; i++) {
      const prev = ascending[i - 1]!;
      const cur = ascending[i]!;
      if (compare(cur.min_app, prev.min_app) < 0) {
        violations.push({
          id: e.id,
          rule: 4,
          message: `min_app decreased from ${prev.min_app} (${prev.version}) to ${cur.min_app} (${cur.version})`,
        });
      }
    }

    // Rule 5: the icon must render in every consumer.
    if (!opts.iconAllowlist.has(e.icon)) {
      violations.push({ id: e.id, rule: 5, message: `icon "${e.icon}" is not in icons.json, so every consumer would render a fallback` });
    }

    // Rule 6: screenshots must actually be in the repo.
    for (const shot of e.screenshots) {
      if (!opts.screenshotExists(e.id, shot.file)) {
        violations.push({ id: e.id, rule: 6, message: `screenshot not found: ${shot.file}` });
      }
    }

    // Rule 7: ids address plugins across three repos.
    if (seen.has(e.id)) {
      violations.push({ id: e.id, rule: 7, message: "duplicate id" });
    }
    seen.add(e.id);

    // Rule 8: the app mounts its catalog routes under this segment.
    if ((RESERVED_PLUGIN_IDS as readonly string[]).includes(e.id)) {
      violations.push({ id: e.id, rule: 8, message: `"${e.id}" is a reserved id` });
    }
  }

  return violations;
}
