import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  buildCatalog,
  catalogSchema,
  DEFAULT_SCREENSHOT_BASE_URL,
  emitDist,
  resolveScreenshotBaseUrl,
} from "../src/build";
import type { PluginEntry } from "../src/schema";

const BASE = "https://pigontech.github.io/inkvoice-plugins/plugins";
const opts = { screenshotBaseUrl: BASE, generatedAt: "2026-08-31T09:00:00.000Z" };

const available: PluginEntry = {
  id: "time-tracker",
  name: "Time Tracker",
  tagline: "Track billable hours.",
  description: "Body.",
  category: "productivity",
  status: "available",
  availability: "both",
  requires_feature: null,
  icon: "Clock",
  docs: "https://example.com/docs",
  source: "https://example.com/src",
  screenshots: [{ file: "screenshots/timer.png", alt: "Timer" }],
  versions: [
    { version: "1.1.0", min_app: "0.3.0", released: "2026-09-15", changelog: "Live timer." },
    { version: "1.0.0", min_app: "0.2.0", released: "2026-06-08" },
  ],
};

const planned: PluginEntry = {
  id: "accounts-payable",
  name: "Accounts Payable",
  tagline: "Vendors, bills and purchase orders.",
  description: "Body.",
  category: "billing",
  status: "planned",
  availability: "both",
  requires_feature: null,
  icon: "Receipt",
  docs: "https://example.com/docs/ap",
  screenshots: [],
};

describe("buildCatalog", () => {
  test("emits schema 1 and the given timestamp", () => {
    const cat = buildCatalog([available], opts);
    expect(cat.schema).toBe(1);
    expect(cat.generated_at).toBe("2026-08-31T09:00:00.000Z");
  });

  test("resolves latest to the first version", () => {
    const cat = buildCatalog([available], opts);
    expect(cat.plugins[0]!.latest).toEqual({
      version: "1.1.0",
      min_app: "0.3.0",
      released: "2026-09-15",
      changelog: "Live timer.",
    });
  });

  test("keeps the full version history", () => {
    const cat = buildCatalog([available], opts);
    expect(cat.plugins[0]!.versions.map((v) => v.version)).toEqual(["1.1.0", "1.0.0"]);
  });

  test("a planned entry has null latest and no versions", () => {
    const cat = buildCatalog([planned], opts);
    expect(cat.plugins[0]!.latest).toBeNull();
    expect(cat.plugins[0]!.versions).toEqual([]);
  });

  test("resolves screenshot paths to absolute urls", () => {
    const cat = buildCatalog([available], opts);
    expect(cat.plugins[0]!.screenshots[0]!.url).toBe(
      `${BASE}/time-tracker/screenshots/timer.png`,
    );
    expect(cat.plugins[0]!.screenshots[0]!.alt).toBe("Timer");
  });

  test("normalises optional source to null", () => {
    expect(buildCatalog([planned], opts).plugins[0]!.source).toBeNull();
    expect(buildCatalog([available], opts).plugins[0]!.source).toBe("https://example.com/src");
  });

  test("sorts plugins by id for stable diffs", () => {
    const cat = buildCatalog([available, planned], opts);
    expect(cat.plugins.map((p) => p.id)).toEqual(["accounts-payable", "time-tracker"]);
  });

  test("output validates against catalogSchema", () => {
    expect(() => catalogSchema.parse(buildCatalog([available, planned], opts))).not.toThrow();
  });

  // Guards against a field being added to pluginEntrySchema and then quietly
  // never reaching the artifact because the mapper was not updated.
  test("a resolved plugin has exactly the expected keys", () => {
    const cat = buildCatalog([available], opts);
    expect(Object.keys(cat.plugins[0]!).sort()).toEqual([
      "availability", "category", "description", "docs", "icon", "id", "latest",
      "name", "requires_feature", "screenshots", "source", "status", "tagline",
      "versions",
    ]);
  });

  test("is deterministic for the same inputs", () => {
    const a = JSON.stringify(buildCatalog([available, planned], opts));
    const b = JSON.stringify(buildCatalog([planned, available], opts));
    expect(a).toBe(b);
  });
});

describe("resolveScreenshotBaseUrl", () => {
  test("falls back to the published root when unset", () => {
    expect(resolveScreenshotBaseUrl(undefined)).toBe(DEFAULT_SCREENSHOT_BASE_URL);
  });

  test("uses the override when set", () => {
    expect(resolveScreenshotBaseUrl("https://inkvoice.app/plugins")).toBe(
      "https://inkvoice.app/plugins",
    );
  });

  // A CI variable that is referenced but never defined arrives as "", not
  // undefined. Taking it literally would emit relative, unusable urls.
  test("treats an empty value as unset", () => {
    expect(resolveScreenshotBaseUrl("")).toBe(DEFAULT_SCREENSHOT_BASE_URL);
  });
});

describe("emitDist", () => {
  test("writes the artifact, the index page and both schemas into the out dir", () => {
    const outDir = mkdtempSync(path.join(tmpdir(), "emit-dist-"));
    try {
      const catalog = buildCatalog([available], opts);
      emitDist({
        outDir,
        catalog,
        schemaDir: path.resolve(import.meta.dir, "..", "schema"),
      });
      expect(existsSync(path.join(outDir, "catalog.v1.json"))).toBe(true);
      expect(existsSync(path.join(outDir, "index.html"))).toBe(true);
      expect(existsSync(path.join(outDir, "schema", "catalog.v1.schema.json"))).toBe(true);
      expect(existsSync(path.join(outDir, "schema", "plugin.schema.json"))).toBe(true);
      const html = readFileSync(path.join(outDir, "index.html"), "utf8");
      expect(html).toContain("Inkvoice Plugins");
      expect(html).toContain('href="catalog.v1.json"');
      expect(html).toContain('href="schema/catalog.v1.schema.json"');
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});
