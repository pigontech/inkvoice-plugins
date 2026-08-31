import { describe, expect, test } from "bun:test";
import { compare } from "../src/semver";

describe("compare", () => {
  test("orders by major, then minor, then patch", () => {
    expect(compare("1.0.0", "2.0.0")).toBeLessThan(0);
    expect(compare("1.2.0", "1.10.0")).toBeLessThan(0);
    expect(compare("1.0.2", "1.0.10")).toBeLessThan(0);
  });

  test("treats numerically equal versions as equal", () => {
    expect(compare("1.2.3", "1.2.3")).toBe(0);
  });

  test("compares numerically, not lexically", () => {
    expect(compare("0.2.0", "0.10.0")).toBeLessThan(0);
    expect(compare("0.10.0", "0.2.0")).toBeGreaterThan(0);
  });
});
