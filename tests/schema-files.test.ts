import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { zodToJsonSchema } from "zod-to-json-schema";
import { catalogPassthroughSchema } from "../src/build";
import { pluginEntrySchema } from "../src/schema";

// These committed files are generated from the Zod source. CI runs
// `bun run gen:schema` then `git diff --exit-code schema/`; these tests catch
// the same drift locally, before you push.
describe("generated JSON Schema files", () => {
  test("plugin.schema.json matches the Zod source", () => {
    const expected = `${JSON.stringify(zodToJsonSchema(pluginEntrySchema, { name: "PluginEntry" }), null, 2)}\n`;
    expect(readFileSync("schema/plugin.schema.json", "utf8")).toBe(expected);
  });

  test("catalog.v1.schema.json matches the Zod source", () => {
    const expected = `${JSON.stringify(zodToJsonSchema(catalogPassthroughSchema, { name: "Catalog" }), null, 2)}\n`;
    expect(readFileSync("schema/catalog.v1.schema.json", "utf8")).toBe(expected);
  });
});

// The published catalog schema is the v1 contract document. v1 promises that
// additive changes stay compatible, so a consumer using this file as a
// validation gate must accept a catalog carrying a field it has not heard of,
// at any depth. This is the guard the version objects were missing.
describe("catalog.v1.schema.json as a v1 contract", () => {
  test("permits unknown properties at every level", () => {
    const doc = JSON.parse(readFileSync("schema/catalog.v1.schema.json", "utf8"));
    const found: [string, unknown][] = [];

    const walk = (node: unknown, at: string): void => {
      if (node === null || typeof node !== "object") return;
      if (Array.isArray(node)) {
        node.forEach((child, i) => walk(child, `${at}[${i}]`));
        return;
      }
      const obj = node as Record<string, unknown>;
      if ("additionalProperties" in obj) found.push([at, obj.additionalProperties]);
      for (const [key, child] of Object.entries(obj)) walk(child, `${at}.${key}`);
    };

    walk(doc.definitions.Catalog, "$.definitions.Catalog");

    expect(found.length).toBeGreaterThan(0);
    expect(found.filter(([, value]) => value !== true)).toEqual([]);
  });
});
