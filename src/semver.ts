// Strict MAJOR.MINOR.PATCH comparison. The schema forbids prerelease and build
// metadata, so this deliberately handles nothing else. Inputs are assumed to
// have already passed the SEMVER regex.

export function compare(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}
