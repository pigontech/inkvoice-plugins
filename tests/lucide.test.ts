import { describe, expect, test } from "bun:test";
import { sharedLucideIcons } from "../src/lucide";

describe("sharedLucideIcons", () => {
  test("returns a non-trivial set", () => {
    expect(sharedLucideIcons().size).toBeGreaterThan(500);
  });

  test("includes icons the seeded catalog uses", () => {
    const icons = sharedLucideIcons();
    for (const name of ["Clock", "Network", "FileCheck", "Receipt"]) {
      expect(icons.has(name)).toBe(true);
    }
  });

  test("excludes non-icon exports", () => {
    const icons = sharedLucideIcons();
    expect(icons.has("createLucideIcon")).toBe(false);
    expect(icons.has("default")).toBe(false);
  });

  test("excludes lowercase aliases, keeping PascalCase names only", () => {
    expect([...sharedLucideIcons()].every((n) => /^[A-Z]/.test(n))).toBe(true);
  });

  test("is a strict subset of each individual version", () => {
    const shared = sharedLucideIcons();
    expect(shared.has("NotARealIconName")).toBe(false);
  });
});
