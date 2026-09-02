#!/usr/bin/env bun
// Validates, then writes the published Pages output: the artifact, the pointer
// index page, the JSON Schemas and the screenshots. Refuses to build an
// invalid catalog: publishing a broken one would break the app's Plugins tab
// and the marketing site at the same time.

import path from "node:path";
import { buildCatalog, catalogSchema, emitDist, resolveScreenshotBaseUrl } from "../src/build";
import { loadEntries } from "../src/load";
import { runValidate } from "./validate";

const ROOT = path.resolve(import.meta.dir, "..");
const PLUGINS = path.join(ROOT, "plugins");
const SCHEMA = path.join(ROOT, "schema");
const DIST = path.join(ROOT, "dist");
// Screenshot URLs in the artifact are absolute, so whoever serves the images
// decides this. Default is the Pages deployment; a consumer that mirrors the
// artifact and the images onto its own domain overrides it at build time,
// which is what keeps self-hosted browsers off github.io.
const SCREENSHOT_BASE = resolveScreenshotBaseUrl(process.env.SCREENSHOT_BASE_URL);

if (runValidate() !== 0) {
  console.error("✗ build aborted: catalog is invalid");
  process.exit(1);
}

const { entries } = loadEntries(PLUGINS);
const catalog = buildCatalog(entries, {
  screenshotBaseUrl: SCREENSHOT_BASE,
  generatedAt: new Date().toISOString(),
});

// Parse our own output. A builder bug that produces a shape consumers cannot
// read should fail here, not in someone's browser.
catalogSchema.parse(catalog);

emitDist({ outDir: DIST, catalog, schemaDir: SCHEMA, pluginsDir: PLUGINS });

console.log(
  `✓ dist/ (catalog.v1.json, index.html, schema/, screenshots; ${catalog.plugins.length} plugins)`,
);
