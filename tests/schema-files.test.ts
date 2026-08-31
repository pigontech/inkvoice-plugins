import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { zodToJsonSchema } from "zod-to-json-schema";
import { catalogSchema } from "../src/build";
import { pluginEntrySchema } from "../src/schema";

// These committed files are generated from the Zod source. CI runs
// `bun run gen:schema` then `git diff --exit-code schema/`; these tests catch
// the same drift locally, before you push.
describe("generated JSON Schema files", () => {
  test("plugin.schema.json matches the Zod source", () => {
    const expected = `${JSON.stringify(zodToJsonSchema(pluginEntrySchema, { name: "PluginEntry" }), null, 2)}\n`;
    expect(readFileSync("schema/plugin.schema.json", "utf8")).toBe(expected);
  });

  test("catalog.schema.json matches the Zod source", () => {
    const expected = `${JSON.stringify(zodToJsonSchema(catalogSchema, { name: "Catalog" }), null, 2)}\n`;
    expect(readFileSync("schema/catalog.schema.json", "utf8")).toBe(expected);
  });
});
