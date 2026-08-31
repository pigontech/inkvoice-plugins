#!/usr/bin/env bun
// Regenerates the committed JSON Schema files from the Zod definitions. They
// exist so contributors get editor completion and inline errors on plugin.yaml
// (via the yaml-language-server $schema comment). CI regenerates and fails on
// any diff, so the committed copies can never drift from the Zod source.

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { zodToJsonSchema } from "zod-to-json-schema";
import { catalogPassthroughSchema } from "../src/build";
import { pluginEntrySchema } from "../src/schema";

const ROOT = path.resolve(import.meta.dir, "..");
const OUT = path.join(ROOT, "schema");

function emit(file: string, json: unknown): void {
  writeFileSync(path.join(OUT, file), `${JSON.stringify(json, null, 2)}\n`);
  console.log(`  wrote schema/${file}`);
}

mkdirSync(OUT, { recursive: true });
emit("plugin.schema.json", zodToJsonSchema(pluginEntrySchema, { name: "PluginEntry" }));
emit("catalog.v1.schema.json", zodToJsonSchema(catalogPassthroughSchema, { name: "Catalog" }));
