// Reads plugins/<id>/plugin.yaml off disk and parses each through the entry
// schema. Never throws: a malformed file becomes a LoadError so the CLI can
// report every problem in one run rather than dying on the first.

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { pluginEntrySchema, type PluginEntry } from "./schema";

export interface LoadError {
  /** Directory name under the plugins root, e.g. "time-tracker". */
  dir: string;
  message: string;
}

export interface LoadResult {
  entries: PluginEntry[];
  errors: LoadError[];
}

export function loadEntries(pluginsDir: string): LoadResult {
  const entries: PluginEntry[] = [];
  const errors: LoadError[] = [];

  let dirents;
  try {
    dirents = readdirSync(pluginsDir, { withFileTypes: true });
  } catch {
    // Missing or not a directory: no entries, and no error to report.
    // A caller pointing at the wrong path gets an empty catalog, not a crash.
    return { entries, errors };
  }

  // Default sort: UTF-16 code unit order, the same ordinal comparison the
  // builder uses. Locale-aware collation would make the output depend on the
  // machine it was built on.
  const dirs = dirents
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  for (const dir of dirs) {
    const file = path.join(pluginsDir, dir, "plugin.yaml");

    let fileContent: string;
    try {
      fileContent = readFileSync(file, "utf8");
    } catch (err) {
      const msg = (err as Error).message;
      if (msg.includes("ENOENT")) {
        errors.push({ dir, message: "missing plugin.yaml" });
      } else {
        errors.push({ dir, message: `invalid YAML: ${msg}` });
      }
      continue;
    }

    let raw: unknown;
    try {
      raw = parseYaml(fileContent);
    } catch (err) {
      errors.push({ dir, message: `invalid YAML: ${(err as Error).message}` });
      continue;
    }

    const parsed = pluginEntrySchema.safeParse(raw);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const at = issue.path.length > 0 ? issue.path.join(".") : "(root)";
        errors.push({ dir, message: `${at}: ${issue.message}` });
      }
      continue;
    }

    if (parsed.data.id !== dir) {
      errors.push({ dir, message: `id "${parsed.data.id}" must match its folder name` });
      continue;
    }

    entries.push(parsed.data);
  }

  // No sort here: dirs is already ordered, and an entry is only kept when its
  // id equals its directory name, so entries comes out ordered by id.
  return { entries, errors };
}
