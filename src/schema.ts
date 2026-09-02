// Zod is the single source of truth for the catalog contract. The committed
// JSON Schema files under schema/ are generated from these definitions
// (scripts/gen-schema.ts), so contributors get editor completion on
// plugin.yaml without anyone hand-maintaining a second copy of the rules.

import { z } from "zod";

/** Strict MAJOR.MINOR.PATCH. No prerelease, no build metadata. */
export const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
export const DATE = /^\d{4}-\d{2}-\d{2}$/;
// Bounded at 64 characters to match the consumers. The marketing site's vote
// endpoint and its sync script both cap ids there, so an unbounded pattern here
// would accept an id that passes catalog CI and is then rejected at runtime by
// the surface it was published for.
export const PLUGIN_ID = /^[a-z][a-z0-9-]{0,63}$/;

/** Screenshots are published by copying plugins/<id>/screenshots/ into dist/,
 *  and the builder turns this path into an absolute URL under that directory.
 *  Anything outside it would validate, get a URL, and 404, so only a plain file
 *  name directly inside screenshots/ is accepted. The leading character must be
 *  alphanumeric, which is what stops a bare "." or ".." from qualifying as the
 *  file name: "screenshots/.." names the plugin directory itself, and the
 *  existence check would happily confirm it. */
export const SCREENSHOT_FILE = /^screenshots\/[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** Ids the app mounts its own routes under, so a plugin may never claim them.
 *  The same list exists as RESERVED_PLUGIN_IDS in the Inkvoice backend's plugin
 *  registry; the two must stay in step. */
export const RESERVED_PLUGIN_IDS = ["catalog"] as const;

export const CATEGORIES = [
  "billing",
  "compliance",
  "productivity",
  "integrations",
  "reporting",
] as const;
export const STATUSES = ["available", "planned"] as const;
export const AVAILABILITIES = ["oss", "cloud", "both"] as const;

export const versionSchema = z
  .object({
    version: z.string().regex(SEMVER, "must be MAJOR.MINOR.PATCH"),
    min_app: z.string().regex(SEMVER, "must be MAJOR.MINOR.PATCH"),
    released: z.string().regex(DATE, "must be YYYY-MM-DD"),
    changelog: z.string().min(1).optional(),
  })
  .strict();

export const screenshotSchema = z
  .object({
    file: z.string().regex(SCREENSHOT_FILE, "must be screenshots/<filename>"),
    alt: z.string().min(1, "alt text is required"),
  })
  .strict();

export const pluginEntrySchema = z
  .object({
    id: z.string().regex(PLUGIN_ID, "must be lowercase kebab-case"),
    name: z.string().min(1),
    tagline: z.string().min(1).max(120),
    description: z.string().min(1),
    category: z.enum(CATEGORIES),
    status: z.enum(STATUSES),
    availability: z.enum(AVAILABILITIES),
    requires_feature: z.string().min(1).nullable().default(null),
    icon: z.string().min(1),
    docs: z.string().url(),
    source: z.string().url().optional(),
    screenshots: z.array(screenshotSchema).default([]),
    versions: z.array(versionSchema).optional(),
  })
  .strict();

export type PluginVersion = z.infer<typeof versionSchema>;
export type Screenshot = z.infer<typeof screenshotSchema>;
export type PluginEntry = z.infer<typeof pluginEntrySchema>;
