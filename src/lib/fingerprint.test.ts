import { describe, expect, it } from "vitest";

import { createEmptyInternship, createEmptyProfile } from "./defaults";
import { computeAnalysisFingerprint, hashString, stableStringify } from "./fingerprint";

function posting(id: string, title: string, description: string) {
  return { ...createEmptyInternship(id), title, description };
}

describe("stableStringify", () => {
  it("is independent of object key order", () => {
    expect(stableStringify({ b: 2, a: 1 })).toBe(stableStringify({ a: 1, b: 2 }));
  });

  it("preserves array order", () => {
    expect(stableStringify([1, 2])).not.toBe(stableStringify([2, 1]));
  });
});

describe("computeAnalysisFingerprint", () => {
  it("is stable for identical inputs", () => {
    const profile = createEmptyProfile();
    const postings = [posting("intern_1", "Backend Intern", "Python and SQL")];
    expect(computeAnalysisFingerprint(profile, postings)).toBe(
      computeAnalysisFingerprint(profile, postings),
    );
  });

  it("changes when the profile changes", () => {
    const postings = [posting("intern_1", "Backend Intern", "Python and SQL")];
    const before = createEmptyProfile();
    const after = { ...createEmptyProfile(), raw_text: "Python" };
    expect(computeAnalysisFingerprint(before, postings)).not.toBe(
      computeAnalysisFingerprint(after, postings),
    );
  });

  it("ignores postings that are not matchable", () => {
    const profile = createEmptyProfile();
    const matchable = posting("intern_1", "Backend Intern", "Python and SQL");
    const draft = createEmptyInternship("intern_draft");
    expect(computeAnalysisFingerprint(profile, [matchable])).toBe(
      computeAnalysisFingerprint(profile, [matchable, draft]),
    );
  });

  it("changes when a matchable posting changes", () => {
    const profile = createEmptyProfile();
    const before = posting("intern_1", "Backend Intern", "Python and SQL");
    const after = posting("intern_1", "Backend Intern", "Python, SQL and React");
    expect(computeAnalysisFingerprint(profile, [before])).not.toBe(
      computeAnalysisFingerprint(profile, [after]),
    );
  });

  it("returns a short hex hash", () => {
    expect(hashString("abc")).toMatch(/^[0-9a-f]{8}$/);
  });
});
