// Resolves authored entries into the artifact consumers actually read. The
// point of resolving here is that neither the app nor the site should have to
// understand the versions array or resolve a relative screenshot path against
// a repo it does not know about.

import { z } from "zod";
import { pluginEntrySchema, versionSchema, type PluginEntry } from "./schema";

export const resolvedScreenshotSchema = z
  .object({ url: z.string().url(), alt: z.string().min(1) })
  .strict();

// Derived from the entry schema rather than restated, so a field added to
// pluginEntrySchema shows up here (and in the artifact's type) instead of being
// silently dropped. Only the fields the build actually transforms are
// overridden: the optional ones are normalised to explicit nulls or empty
// arrays so consumers never branch on "absent versus null", and latest is
// computed.
export const resolvedPluginSchema = pluginEntrySchema
  .omit({ source: true, screenshots: true, versions: true })
  .extend({
    // Same value, minus the authoring default: the artifact always writes this
    // key, so it must stay required in the published contract.
    requires_feature: z.string().min(1).nullable(),
    source: z.string().url().nullable(),
    screenshots: z.array(resolvedScreenshotSchema),
    latest: versionSchema.nullable(),
    versions: z.array(versionSchema),
  })
  .strict();

export const catalogSchema = z
  .object({
    schema: z.literal(1),
    generated_at: z.string(),
    plugins: z.array(resolvedPluginSchema),
  })
  .strict();

// The schemas above are strict because they gate our own builder: a key we did
// not mean to emit is a bug and should fail the build. The published contract
// document is the opposite. v1 promises that additive changes stay on v1 and
// consumers ignore fields they do not know, so a consumer using the emitted
// JSON Schema as a validation gate must not reject a catalog that gained an
// optional field. These passthrough variants are derived from the strict ones,
// so they cannot drift, and are used only for schema generation. Every level of
// the artifact needs one, including the version objects: an optional field
// added to a version entry is as ordinary an additive v1 change as any other.
// versionSchema itself stays strict, because pluginEntrySchema validates
// hand-authored input where an unknown key is a typo.
const resolvedScreenshotPassthroughSchema = resolvedScreenshotSchema.passthrough();
const versionPassthroughSchema = versionSchema.passthrough();

const resolvedPluginPassthroughSchema = resolvedPluginSchema
  .extend({
    screenshots: z.array(resolvedScreenshotPassthroughSchema),
    latest: versionPassthroughSchema.nullable(),
    versions: z.array(versionPassthroughSchema),
  })
  .passthrough();

export const catalogPassthroughSchema = catalogSchema
  .extend({ plugins: z.array(resolvedPluginPassthroughSchema) })
  .passthrough();

export type ResolvedPlugin = z.infer<typeof resolvedPluginSchema>;
export type Catalog = z.infer<typeof catalogSchema>;

export const DEFAULT_SCREENSHOT_BASE_URL =
  "https://pigontech.github.io/inkvoice-plugins/plugins";

/** Resolves the published root for screenshot urls. An empty value counts as
 *  unset: a CI variable wired in but never defined arrives as "", and taking it
 *  literally would emit relative urls that no consumer can resolve. */
export function resolveScreenshotBaseUrl(value: string | undefined): string {
  return value || DEFAULT_SCREENSHOT_BASE_URL;
}

export interface BuildOptions {
  /** Published root that screenshot paths are joined onto. */
  screenshotBaseUrl: string;
  generatedAt: string;
}

export function buildCatalog(entries: PluginEntry[], opts: BuildOptions): Catalog {
  const base = opts.screenshotBaseUrl.replace(/\/+$/, "");

  const plugins: ResolvedPlugin[] = [...entries]
    // Ordinal, not localeCompare: collation is locale-dependent (under da-DK
    // "aa" sorts after "z"), and the artifact must be byte-identical wherever
    // it is built.
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((e) => {
      const versions = e.versions ?? [];
      return {
        id: e.id,
        name: e.name,
        tagline: e.tagline,
        description: e.description,
        category: e.category,
        status: e.status,
        availability: e.availability,
        requires_feature: e.requires_feature,
        icon: e.icon,
        docs: e.docs,
        source: e.source ?? null,
        screenshots: e.screenshots.map((s) => ({
          url: `${base}/${e.id}/${s.file.replace(/^\/+/, "")}`,
          alt: s.alt,
        })),
        latest: versions[0] ?? null,
        versions,
      };
    });

  return { schema: 1, generated_at: opts.generatedAt, plugins };
}
