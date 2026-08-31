import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { buildCatalog, catalogSchema } from "../src/build";
import { loadEntries } from "../src/load";
import { sharedLucideIcons } from "../src/lucide";
import { SEMVER } from "../src/schema";
import { compare } from "../src/semver";
import { checkEntries } from "../src/validate";
import { runValidate } from "../scripts/validate";

const PLUGINS = path.resolve(import.meta.dir, "..", "plugins");
const { entries, errors } = loadEntries(PLUGINS);

/** The released Inkvoice version, from inkvoice/package.json (currently 0.2.0).
 *  Bump it when the app releases. A plugin may not require an app that does not
 *  exist yet, but it is free to require any version up to this one. */
const CURRENT_APP_VERSION = "0.2.0";

describe("the real catalog", () => {
  test("loads with no schema errors", () => {
    expect(errors).toEqual([]);
  });

  test("passes every cross-field rule", () => {
    const violations = checkEntries(entries, {
      iconAllowlist: sharedLucideIcons(),
      screenshotExists: (id, file) => existsSync(path.join(PLUGINS, id, file)),
    });
    expect(violations).toEqual([]);
  });

  test("contains the three shipped plugins and at least one planned entry", () => {
    const ids = entries.map((e) => e.id);
    expect(ids).toContain("time-tracker");
    expect(ids).toContain("peppol");
    expect(ids).toContain("france");
    expect(entries.some((e) => e.status === "planned")).toBe(true);
  });

  test("feature gates match what the overlay registers", () => {
    const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
    expect(byId["peppol"]!.requires_feature).toBe("peppol");
    expect(byId["france"]!.requires_feature).toBe("france");
    expect(byId["time-tracker"]!.requires_feature).toBeNull();
  });

  test("every shipped release requires an app version that exists", () => {
    for (const e of entries.filter((x) => x.status === "available")) {
      for (const v of e.versions ?? []) {
        expect(v.min_app).toMatch(SEMVER);
        expect(compare(v.min_app, CURRENT_APP_VERSION)).toBeLessThanOrEqual(0);
      }
    }
  });

  test("builds without throwing", () => {
    const cat = buildCatalog(entries, {
      screenshotBaseUrl: "https://example.com/s",
      generatedAt: "2026-08-31T00:00:00.000Z",
    });
    expect(cat.plugins).toHaveLength(entries.length);
  });
});

// End-to-end coverage of the two CLIs. It lives here, next to the real catalog,
// because that is the only data that exercises them the way CI does.
describe("the CLIs against the real catalog", () => {
  test("validate exits 0", async () => {
    const proc = Bun.spawn(["bun", "run", "scripts/validate.ts"], {
      stdout: "pipe",
      stderr: "pipe",
    });
    const code = await proc.exited;
    if (code !== 0) console.error(await new Response(proc.stderr).text());
    expect(code).toBe(0);
  });

  test("build writes a catalog holding every entry", async () => {
    const proc = Bun.spawn(["bun", "run", "scripts/build.ts"], {
      stdout: "pipe",
      stderr: "pipe",
    });
    expect(await proc.exited).toBe(0);

    const written = JSON.parse(readFileSync("dist/catalog.v1.json", "utf8"));
    expect(() => catalogSchema.parse(written)).not.toThrow();
    expect(written.schema).toBe(1);
    expect(written.plugins).toHaveLength(entries.length);
    expect(written.plugins.map((p: { id: string }) => p.id)).toContain("time-tracker");
  });
});

// Deliberately exercises the failure path, so a green run still prints one
// "✗ no plugin entries found under plugins/" and "1 problem found." to stderr.
// That output is the assertion passing, not a broken suite.
describe("validate on an empty catalog", () => {
  test("fails rather than reporting zero entries as valid", () => {
    const missing = path.resolve(import.meta.dir, "fixtures", "no-such-directory");
    expect(runValidate(missing)).toBe(1);
  });
});
