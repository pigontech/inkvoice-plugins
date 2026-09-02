// Resolves authored entries into the artifact consumers actually read. The
// point of resolving here is that neither the app nor the site should have to
// understand the versions array or resolve a relative screenshot path against
// a repo it does not know about.

import { cpSync, copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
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

// The Pages deployment is a plain static upload of dist/, so the contract
// documents travel with the artifact: the two JSON Schemas are copied next to
// it and a pointer page makes the deployment root navigable instead of 404.
// Kept here rather than in scripts/build.ts so tests can exercise it against
// a tmpdir without triggering a full build.

const PAGES_INDEX_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Inkvoice Plugins</title>
<meta name="robots" content="noindex" />
</head>
<body>
<h1>Inkvoice Plugins</h1>
<p>First party plugins for the open source Inkvoice invoicing dashboard. This
deployment serves the machine readable catalog and the schemas that define it.</p>
<ul>
<li><a href="catalog.v1.json">catalog.v1.json</a>, the artifact the app and the
marketing site consume</li>
<li><a href="schema/catalog.v1.schema.json">schema/catalog.v1.schema.json</a>, the
catalog envelope schema</li>
<li><a href="schema/plugin.schema.json">schema/plugin.schema.json</a>, the plugin
entry schema</li>
<li><a href="https://github.com/pigontech/inkvoice-plugins">Source repository</a></li>
</ul>
</body>
</html>
`;

export interface EmitDistInput {
  outDir: string;
  catalog: z.infer<typeof catalogSchema>;
  /** Repo schema/ dir holding the generated catalog and plugin schemas. */
  schemaDir: string;
  /** Repo plugins/ dir; when present, screenshots/ subtrees are copied too. */
  pluginsDir?: string;
}

export function emitDist({ outDir, catalog, schemaDir, pluginsDir }: EmitDistInput): void {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(path.join(outDir, "catalog.v1.json"), `${JSON.stringify(catalog, null, 2)}\n`);

  mkdirSync(path.join(outDir, "schema"), { recursive: true });
  for (const file of ["catalog.v1.schema.json", "plugin.schema.json"]) {
    copyFileSync(path.join(schemaDir, file), path.join(outDir, "schema", file));
  }

  // Guarded on plugins/ existing so a checkout without it builds an artifact
  // rather than throwing.
  if (pluginsDir && existsSync(pluginsDir)) {
    for (const dir of readdirSync(pluginsDir, { withFileTypes: true })) {
      if (!dir.isDirectory()) continue;
      const from = path.join(pluginsDir, dir.name, "screenshots");
      if (!existsSync(from)) continue;
      cpSync(from, path.join(outDir, "plugins", dir.name, "screenshots"), { recursive: true });
    }
  }

  writeFileSync(path.join(outDir, "index.html"), PAGES_INDEX_HTML);
}
