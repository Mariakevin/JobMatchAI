import { describe, expect, it } from "vitest";

import { createEmptyInternship } from "./defaults";
import { isMatchable, matchableTitle, withMatchableTitles } from "./internships";

function posting(overrides: Partial<ReturnType<typeof createEmptyInternship>> = {}) {
  return { ...createEmptyInternship("intern_1"), ...overrides };
}

describe("isMatchable", () => {
  it("accepts a posting with only a description", () => {
    expect(isMatchable(posting({ description: "Python and SQL" }))).toBe(true);
  });

  it("rejects a posting without a description", () => {
    expect(isMatchable(posting({ title: "Backend Intern" }))).toBe(false);
  });
});

describe("matchableTitle", () => {
  it("keeps an explicit title", () => {
    expect(matchableTitle(posting({ title: "  Backend Intern  ", description: "x" }))).toBe(
      "Backend Intern",
    );
  });

  it("derives a title from the first description line", () => {
    const item = posting({
      description: "\n## Backend Software Engineer Intern at Beta Labs.\nRemote. 6 months.",
    });
    expect(matchableTitle(item)).toBe("Backend Software Engineer Intern at Beta Labs");
  });

  it("falls back when the description has no readable line", () => {
    expect(matchableTitle(posting({ description: "  \n\t " }))).toBe("Untitled role");
  });

  it("caps the derived title at the API limit", () => {
    const item = posting({ description: "A".repeat(500) });
    expect(matchableTitle(item)).toHaveLength(200);
  });
});

describe("withMatchableTitles", () => {
  it("fills only the missing titles", () => {
    const titled = posting({ id: "a", title: "Backend Intern", description: "Python" });
    const untitled = posting({ id: "b", title: "", description: "Machine Learning Intern. Munich." });

    const [first, second] = withMatchableTitles([titled, untitled]);

    expect(first).toBe(titled);
    expect(second.title).toBe("Machine Learning Intern. Munich");
    expect(untitled.title).toBe("");
  });
});
