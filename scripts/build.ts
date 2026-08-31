#!/usr/bin/env bun
// Validates, then writes the published artifact. Refuses to build an invalid
// catalog: publishing a broken one would break the app's Plugins tab and the
// marketing site at the same time.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildCatalog, catalogSchema } from "../src/build";
import { loadEntries } from "../src/load";
import { runValidate } from "./validate";

const ROOT = path.resolve(import.meta.dir, "..");
const PLUGINS = path.join(ROOT, "plugins");
const DIST = path.join(ROOT, "dist");
// Screenshot URLs in the artifact are absolute, so whoever serves the images
// decides this. Default is the Pages deployment; a consumer that mirrors the
// artifact and the images onto its own domain overrides it at build time,
// which is what keeps self-hosted browsers off github.io.
const SCREENSHOT_BASE =
  process.env.SCREENSHOT_BASE_URL ?? "https://pigontech.github.io/inkvoice-plugins/plugins";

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

mkdirSync(DIST, { recursive: true });
writeFileSync(path.join(DIST, "catalog.v1.json"), `${JSON.stringify(catalog, null, 2)}\n`);

// Screenshots are served from Pages and hotlinked by both consumers. Guarded on
// plugins/ existing so a checkout without it builds an artifact rather than
// throwing.
if (existsSync(PLUGINS)) {
  for (const dir of readdirSync(PLUGINS, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const from = path.join(PLUGINS, dir.name, "screenshots");
    if (!existsSync(from)) continue;
    cpSync(from, path.join(DIST, "plugins", dir.name, "screenshots"), { recursive: true });
  }
}

console.log(`✓ dist/catalog.v1.json (${catalog.plugins.length} plugins)`);
