// Resolves authored entries into the artifact consumers actually read. The
// point of resolving here is that neither the app nor the site should have to
// understand the versions array or resolve a relative screenshot path against
// a repo it does not know about.

import { z } from "zod";
import {
  AVAILABILITIES,
  CATEGORIES,
  STATUSES,
  versionSchema,
  type PluginEntry,
} from "./schema";

export const resolvedScreenshotSchema = z
  .object({ url: z.string().url(), alt: z.string().min(1) })
  .strict();

export const resolvedPluginSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    tagline: z.string(),
    description: z.string(),
    category: z.enum(CATEGORIES),
    status: z.enum(STATUSES),
    availability: z.enum(AVAILABILITIES),
    requires_feature: z.string().nullable(),
    icon: z.string(),
    docs: z.string().url(),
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

export type ResolvedPlugin = z.infer<typeof resolvedPluginSchema>;
export type Catalog = z.infer<typeof catalogSchema>;

export interface BuildOptions {
  /** Published root that screenshot paths are joined onto. */
  screenshotBaseUrl: string;
  generatedAt: string;
}

export function buildCatalog(entries: PluginEntry[], opts: BuildOptions): Catalog {
  const base = opts.screenshotBaseUrl.replace(/\/+$/, "");

  const plugins: ResolvedPlugin[] = [...entries]
    .sort((a, b) => a.id.localeCompare(b.id))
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
