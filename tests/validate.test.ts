import { describe, expect, test } from "bun:test";
import type { PluginEntry } from "../src/schema";
import { checkEntries } from "../src/validate";

const ALLOWED = new Set(["Clock", "Wallet"]);
const opts = { iconAllowlist: ALLOWED, screenshotExists: () => true };

function entry(over: Partial<PluginEntry> = {}): PluginEntry {
  return {
    id: "alpha",
    name: "Alpha",
    tagline: "A plugin.",
    description: "Description.",
    category: "productivity",
    status: "available",
    availability: "both",
    requires_feature: null,
    icon: "Clock",
    docs: "https://example.com/docs",
    screenshots: [],
    versions: [{ version: "1.0.0", min_app: "0.2.0", released: "2026-01-01" }],
    ...over,
  } as PluginEntry;
}

const rules = (v: ReturnType<typeof checkEntries>) => v.map((x) => x.rule).sort();

describe("checkEntries", () => {
  test("a valid entry produces no violations", () => {
    expect(checkEntries([entry()], opts)).toEqual([]);
  });

  test("rule 1: a planned entry must not carry versions", () => {
    const planned = entry({ status: "planned" });
    expect(rules(checkEntries([planned], opts))).toContain(1);
  });

  test("rule 1: a planned entry must not carry source", () => {
    const planned = entry({ status: "planned", versions: undefined, source: "https://example.com/src" });
    expect(rules(checkEntries([planned], opts))).toContain(1);
  });

  test("rule 1: a planned entry with neither versions nor source passes", () => {
    const planned = entry({ status: "planned", versions: undefined });
    expect(checkEntries([planned], opts)).toEqual([]);
  });

  test("rule 2: available entries need at least one version", () => {
    expect(rules(checkEntries([entry({ versions: [] })], opts))).toContain(2);
    expect(rules(checkEntries([entry({ versions: undefined })], opts))).toContain(2);
  });

  test("rule 3: versions must be strictly descending", () => {
    const bad = entry({
      versions: [
        { version: "1.0.0", min_app: "0.2.0", released: "2026-01-01" },
        { version: "1.1.0", min_app: "0.2.0", released: "2026-02-01" },
      ],
    });
    expect(rules(checkEntries([bad], opts))).toContain(3);
  });

  test("rule 3: duplicate versions are rejected", () => {
    const bad = entry({
      versions: [
        { version: "1.0.0", min_app: "0.2.0", released: "2026-02-01" },
        { version: "1.0.0", min_app: "0.2.0", released: "2026-01-01" },
      ],
    });
    expect(rules(checkEntries([bad], opts))).toContain(3);
  });

  test("rule 4: min_app must not decrease as version increases", () => {
    const bad = entry({
      versions: [
        { version: "1.1.0", min_app: "0.1.0", released: "2026-02-01" },
        { version: "1.0.0", min_app: "0.2.0", released: "2026-01-01" },
      ],
    });
    expect(rules(checkEntries([bad], opts))).toContain(4);
  });

  test("rule 4: an unchanged min_app across versions is allowed", () => {
    const ok = entry({
      versions: [
        { version: "1.1.0", min_app: "0.2.0", released: "2026-02-01" },
        { version: "1.0.0", min_app: "0.2.0", released: "2026-01-01" },
      ],
    });
    expect(checkEntries([ok], opts)).toEqual([]);
  });

  test("rule 5: unknown icons are rejected", () => {
    expect(rules(checkEntries([entry({ icon: "NotAnIcon" })], opts))).toContain(5);
  });

  test("rule 6: a missing screenshot file is rejected", () => {
    const withShot = entry({ screenshots: [{ file: "screenshots/a.png", alt: "A" }] });
    const missing = { iconAllowlist: ALLOWED, screenshotExists: () => false };
    expect(rules(checkEntries([withShot], missing))).toContain(6);
  });

  test("rule 7: duplicate ids are rejected", () => {
    expect(rules(checkEntries([entry(), entry()], opts))).toContain(7);
  });

  test("rule 8: reserved ids are rejected", () => {
    expect(rules(checkEntries([entry({ id: "catalog" })], opts))).toContain(8);
  });
});
