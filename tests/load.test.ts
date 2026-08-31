import { describe, expect, test } from "bun:test";
import { loadEntries } from "../src/load";

describe("loadEntries", () => {
  test("loads every plugin.yaml under the directory, sorted by id", () => {
    const res = loadEntries("tests/fixtures/good");
    expect(res.errors).toEqual([]);
    expect(res.entries.map((e) => e.id)).toEqual(["alpha", "beta"]);
  });

  test("applies schema defaults", () => {
    const res = loadEntries("tests/fixtures/good");
    const alpha = res.entries.find((e) => e.id === "alpha")!;
    expect(alpha.requires_feature).toBeNull();
    expect(alpha.screenshots).toEqual([]);
  });

  test("reports malformed YAML as an error instead of throwing", () => {
    const res = loadEntries("tests/fixtures/bad-yaml");
    expect(res.entries).toEqual([]);
    expect(res.errors).toHaveLength(1);
    expect(res.errors[0]!.dir).toBe("broken");
    expect(res.errors[0]!.message).toContain("invalid YAML");
  });

  test("reports a directory whose id does not match its folder name", () => {
    const res = loadEntries("tests/fixtures/mismatched");
    expect(res.entries).toEqual([]);
    expect(res.errors).toHaveLength(1);
    expect(res.errors[0]!.dir).toBe("wrong-folder");
    expect(res.errors[0]!.message).toContain("must match its folder name");
  });

  test("reports a directory with no plugin.yaml", () => {
    const res = loadEntries("tests/fixtures/no-manifest");
    expect(res.errors).toHaveLength(1);
    expect(res.errors[0]!.message).toBe("missing plugin.yaml");
  });

  test("returns empty for a directory that does not exist", () => {
    const res = loadEntries("tests/fixtures/does-not-exist");
    expect(res.entries).toEqual([]);
    expect(res.errors).toEqual([]);
  });

  // Only .gitkeep lives in that fixture, so the directory is real but holds no
  // plugin directories. Distinct from the missing-directory case above.
  test("returns empty for an existing directory with no plugin directories", () => {
    const res = loadEntries("tests/fixtures/truly-empty");
    expect(res.entries).toEqual([]);
    expect(res.errors).toEqual([]);
  });

  test("returns empty when given a file path instead of directory", () => {
    const res = loadEntries("tests/fixtures/good/alpha/plugin.yaml");
    expect(res.entries).toEqual([]);
    expect(res.errors).toEqual([]);
  });

  test("reports schema violations as errors", () => {
    const res = loadEntries("tests/fixtures/bad-schema");
    expect(res.entries).toEqual([]);
    expect(res.errors).toHaveLength(1);
    expect(res.errors[0]!.dir).toBe("bad-category");
    expect(res.errors[0]!.message).toContain("category");
  });
});
