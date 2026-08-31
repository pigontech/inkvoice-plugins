import { describe, expect, test } from "bun:test";
import * as lucideApp from "lucide-app";
import * as lucideSite from "lucide-site";
import { iconNames, sharedLucideIcons } from "../src/lucide";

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
    expect(icons.has("Icon")).toBe(false);
  });

  test("excludes lowercase aliases, keeping PascalCase names only", () => {
    expect([...sharedLucideIcons()].every((n) => /^[A-Z]/.test(n))).toBe(true);
  });

  test("the two aliases resolve to different lucide versions", async () => {
    const appPkg = await import("lucide-app/package.json");
    const sitePkg = await import("lucide-site/package.json");
    expect(appPkg.version).not.toBe(sitePkg.version);
  });

  test("the intersection is strictly smaller than each version's own set", () => {
    const shared = sharedLucideIcons();
    const app = iconNames(lucideApp as Record<string, unknown>);
    const site = iconNames(lucideSite as Record<string, unknown>);
    expect(shared.size).toBeLessThan(app.size);
    expect(shared.size).toBeLessThan(site.size);
    expect([...shared].every((n) => app.has(n) && site.has(n))).toBe(true);
  });
});
