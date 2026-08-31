#!/usr/bin/env bun
// Validates every plugins/<id>/plugin.yaml: schema first (via the loader),
// then the eight cross-field rules. Reports every problem in one run and exits
// non-zero on any, because a malformed catalog reaches two production
// consumers.

import { existsSync } from "node:fs";
import path from "node:path";
import { loadEntries } from "../src/load";
import { sharedLucideIcons } from "../src/lucide";
import { checkEntries } from "../src/validate";

const ROOT = path.resolve(import.meta.dir, "..");
const PLUGINS = path.join(ROOT, "plugins");

export function runValidate(pluginsDir: string = PLUGINS): number {
  const { entries, errors } = loadEntries(pluginsDir);

  for (const e of errors) {
    console.error(`✗ ${e.dir}: ${e.message}`);
  }

  const violations = checkEntries(entries, {
    iconAllowlist: sharedLucideIcons(),
    screenshotExists: (id, file) => existsSync(path.join(pluginsDir, id, file)),
  });

  for (const v of violations) {
    console.error(`✗ ${v.id}: [rule ${v.rule}] ${v.message}`);
  }

  // An empty catalog is never correct, and the loader reports an unreadable
  // plugins/ as zero entries and zero errors. Without this, a bad path would
  // publish a catalog with no plugins and blank the Plugins tab in both
  // consumers.
  const empty = entries.length === 0;
  if (empty) {
    console.error("✗ no plugin entries found under plugins/");
  }

  const total = errors.length + violations.length + (empty ? 1 : 0);
  if (total > 0) {
    console.error(`\n${total} problem${total === 1 ? "" : "s"} found.`);
    return 1;
  }

  console.log(`✓ ${entries.length} plugin entr${entries.length === 1 ? "y" : "ies"} valid.`);
  return 0;
}

if (import.meta.main) process.exit(runValidate());
