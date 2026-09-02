import { describe, expect, test } from "bun:test";
import { PLUGIN_ID, pluginEntrySchema } from "../src/schema";

const valid = {
  id: "time-tracker",
  name: "Time Tracker",
  tagline: "Track billable hours and turn them into invoices.",
  description: "Longer markdown description.",
  category: "productivity",
  status: "available",
  availability: "both",
  requires_feature: null,
  icon: "Clock",
  docs: "https://github.com/pigontech/inkvoice/blob/main/docs/features/plugins.md",
  source: "https://github.com/pigontech/inkvoice/tree/main/packages/backend/src/plugins/time-tracker",
  screenshots: [{ file: "screenshots/timer.png", alt: "Live timer" }],
  versions: [{ version: "1.0.0", min_app: "0.2.0", released: "2026-06-08" }],
};

describe("pluginEntrySchema", () => {
  test("accepts a valid entry", () => {
    expect(pluginEntrySchema.parse(valid).id).toBe("time-tracker");
  });

  test("defaults requires_feature and screenshots when omitted", () => {
    const { requires_feature, screenshots, ...rest } = valid;
    const parsed = pluginEntrySchema.parse(rest);
    expect(parsed.requires_feature).toBeNull();
    expect(parsed.screenshots).toEqual([]);
  });

  test("rejects an id with uppercase letters", () => {
    expect(() => pluginEntrySchema.parse({ ...valid, id: "TimeTracker" })).toThrow();
  });

  test("rejects an unknown category", () => {
    expect(() => pluginEntrySchema.parse({ ...valid, category: "misc" })).toThrow();
  });

  test("rejects a non-strict semver version", () => {
    const versions = [{ version: "1.0", min_app: "0.2.0", released: "2026-06-08" }];
    expect(() => pluginEntrySchema.parse({ ...valid, versions })).toThrow();
  });

  test("rejects a prerelease version", () => {
    const versions = [{ version: "1.0.0-beta.1", min_app: "0.2.0", released: "2026-06-08" }];
    expect(() => pluginEntrySchema.parse({ ...valid, versions })).toThrow();
  });

  test("rejects a released date that is not YYYY-MM-DD", () => {
    const versions = [{ version: "1.0.0", min_app: "0.2.0", released: "08/06/2026" }];
    expect(() => pluginEntrySchema.parse({ ...valid, versions })).toThrow();
  });

  test("rejects an unknown top-level key", () => {
    expect(() => pluginEntrySchema.parse({ ...valid, colour: "blue" })).toThrow();
  });

  test("accepts a screenshot file directly inside screenshots/", () => {
    for (const file of ["timer.png", "live-timer.png", "v1_shot.png", "a.png"]) {
      const screenshots = [{ file: `screenshots/${file}`, alt: "Timer" }];
      expect(pluginEntrySchema.parse({ ...valid, screenshots }).screenshots[0]!.file).toBe(
        `screenshots/${file}`,
      );
    }
  });

  // "screenshots/.." names the plugin directory, which exists, so rule 6 would
  // pass it through to a url ending in "/..".
  test("rejects a bare dot or dot-dot as the screenshot file name", () => {
    for (const file of ["screenshots/..", "screenshots/."]) {
      expect(() => pluginEntrySchema.parse({ ...valid, screenshots: [{ file, alt: "A" }] })).toThrow();
    }
  });

  test("rejects a screenshot file outside screenshots/", () => {
    const screenshots = [{ file: "images/shot.png", alt: "Shot" }];
    expect(() => pluginEntrySchema.parse({ ...valid, screenshots })).toThrow();
  });

  test("rejects a screenshot path that tries to traverse out of the plugin", () => {
    for (const file of ["../../README.md", "screenshots/../../README.md", "/etc/passwd"]) {
      expect(() => pluginEntrySchema.parse({ ...valid, screenshots: [{ file, alt: "A" }] })).toThrow();
    }
  });

  test("rejects an empty screenshot alt", () => {
    const screenshots = [{ file: "screenshots/a.png", alt: "" }];
    expect(() => pluginEntrySchema.parse({ ...valid, screenshots })).toThrow();
  });
});

describe("PLUGIN_ID bounds", () => {
  test("accepts a 64-character id and rejects a 65-character one", () => {
    // The site's vote endpoint and sync script both cap ids at 64. An
    // unbounded pattern here would publish ids that fail there at runtime.
    expect(PLUGIN_ID.test(`a${"b".repeat(63)}`)).toBe(true);
    expect(PLUGIN_ID.test(`a${"b".repeat(64)}`)).toBe(false);
  });
});
