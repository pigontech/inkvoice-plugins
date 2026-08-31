import { describe, expect, test } from "bun:test";
import { pluginEntrySchema } from "../src/schema";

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

  test("rejects an empty screenshot alt", () => {
    const screenshots = [{ file: "screenshots/a.png", alt: "" }];
    expect(() => pluginEntrySchema.parse({ ...valid, screenshots })).toThrow();
  });
});
