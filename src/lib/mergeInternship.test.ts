import { describe, expect, test } from "vitest";

import { createEmptyInternship } from "./defaults";
import {
  applyExtraction,
  clearDerivedOnDescriptionChange,
  hasExtractedFacts,
} from "./mergeInternship";
import type { EligibilityCondition, InternshipDetail } from "../types";

function internship(overrides: Partial<InternshipDetail> = {}): InternshipDetail {
  return { ...createEmptyInternship("x"), ...overrides };
}

const cond: EligibilityCondition = {
  condition_id: "c1",
  condition_type: "degree",
  operator: "in",
  value: "CS",
  logic_group: "and",
  is_mandatory: true,
  original_text: "CS required",
  source_reference: "",
  extraction_confidence: 1,
};

describe("applyExtraction", () => {
  test("extracted null is a no-op", () => {
    const base = internship({ title: "A", work_mode: "remote", location: "Berlin" });
    const result = applyExtraction({ base, extracted: null, mode: "explicit" });
    expect(result.internship).toEqual(base);
    expect(result.changedFields).toEqual([]);
  });

  test("implicit-criteria adds only criteria/skills and never overwrites practical terms or identity", () => {
    const base = internship({
      id: "keep-id",
      title: "User title",
      company: "User co",
      description: "user description",
      source_url: "https://example.com/keep",
      work_mode: "remote",
      location: "Berlin",
      duration_months: 3,
      weekly_hours: 40,
      stipend_amount: 100,
      stipend_currency: "EUR",
      stipend_period: "monthly",
      is_unpaid: true,
    });
    const extracted = internship({
      id: "other",
      title: "Extracted title",
      company: "Extracted co",
      description: "extracted description",
      source_url: "https://example.com/other",
      work_mode: "on-site",
      location: "Singapore",
      duration_months: 6,
      weekly_hours: 20,
      stipend_amount: 999,
      stipend_currency: "SGD",
      is_unpaid: false,
      eligibility_conditions: [cond],
      required_skills: ["python"],
      preferred_skills: ["typescript"],
      tools_and_tech: ["react"],
    });

    const result = applyExtraction({ base, extracted, mode: "implicit-criteria" });
    const out = result.internship;

    expect(out.eligibility_conditions).toEqual([cond]);
    expect(out.required_skills).toEqual(["python"]);
    expect(out.preferred_skills).toEqual(["typescript"]);
    expect(out.tools_and_tech).toEqual(["react"]);
    // practical terms untouched
    expect(out.work_mode).toBe("remote");
    expect(out.location).toBe("Berlin");
    expect(out.duration_months).toBe(3);
    expect(out.weekly_hours).toBe(40);
    expect(out.stipend_amount).toBe(100);
    expect(out.stipend_currency).toBe("EUR");
    expect(out.stipend_period).toBe("monthly");
    expect(out.is_unpaid).toBe(true);
    // identity untouched
    expect(out.id).toBe("keep-id");
    expect(out.title).toBe("User title");
    expect(out.company).toBe("User co");
    expect(out.description).toBe("user description");
    expect(out.source_url).toBe("https://example.com/keep");
  });

  test("implicit-criteria keeps base criteria when extracted omits them", () => {
    const base = internship({ eligibility_conditions: [cond], required_skills: ["go"] });
    const result = applyExtraction({
      base,
      extracted: internship({ title: "t" }),
      mode: "implicit-criteria",
    });
    expect(result.internship.eligibility_conditions).toEqual([cond]);
    expect(result.internship.required_skills).toEqual(["go"]);
  });

  test("explicit/file: full merge minus identity; base title preserved over extracted; source_url base ?? extracted", () => {
    const base = internship({
      id: "id1",
      title: "Keep me",
      company: "Keep co",
      description: "keep description",
      source_url: null,
      work_mode: "hybrid",
    });
    const extracted = internship({
      id: "nope",
      title: "Extracted",
      company: "Nope",
      description: "nope",
      source_url: "https://extracted.example",
      work_mode: "on-site",
      location: "Tokyo",
      eligibility_conditions: [cond],
    });

    for (const mode of ["explicit", "file"] as const) {
      const out = applyExtraction({ base, extracted, mode }).internship;
      expect(out.id).toBe("id1");
      expect(out.title).toBe("Keep me"); // base.title || extracted.title
      expect(out.company).toBe("Keep co");
      expect(out.description).toBe("keep description");
      expect(out.source_url).toBe("https://extracted.example"); // base ?? extracted
      expect(out.work_mode).toBe("on-site"); // extracted replaces non-identity
      expect(out.location).toBe("Tokyo");
      expect(out.eligibility_conditions).toEqual([cond]);
    }
  });

  test("explicit uses extracted.title when base.title is empty; preserves base.source_url when set", () => {
    const base = internship({ title: "", source_url: "https://base.example" });
    const extracted = internship({ title: "Filled", source_url: "https://extracted.example" });
    const out = applyExtraction({ base, extracted, mode: "explicit" }).internship;
    expect(out.title).toBe("Filled");
    expect(out.source_url).toBe("https://base.example");
  });

  test("does not mutate inputs", () => {
    const base = internship({ eligibility_conditions: [cond], required_skills: ["a"] });
    const extracted = internship({ required_skills: ["b"], eligibility_conditions: [] });
    const snapshot = JSON.stringify({ base, extracted });
    applyExtraction({ base, extracted, mode: "explicit" });
    expect(JSON.stringify({ base, extracted })).toBe(snapshot);
  });

  test("hasExtractedFacts flag is exposed", () => {
    const out = applyExtraction({
      base: internship(),
      extracted: internship({ work_mode: "remote" }),
      mode: "explicit",
    });
    expect(out.hasExtractedFacts).toBe(true);
    expect(out.stale).toBe(true);
  });
});

describe("clearDerivedOnDescriptionChange", () => {
  test("preserves user-entered practical terms; clears only derived; description replaced", () => {
    const base = internship({
      description: "old",
      work_mode: "remote",
      location: "Berlin",
      duration_months: 3,
      weekly_hours: 40,
      stipend_amount: 100,
      is_unpaid: true,
      domain: "tech",
      responsibilities: ["x"],
      application_deadline: "2026-01-01",
      eligibility_conditions: [cond],
      required_skills: ["python"],
      preferred_skills: ["react"],
      tools_and_tech: ["node"],
      has_contradictions: true,
      contradiction_details: ["d"],
      stipend_disclosed: false,
      title: "T",
      company: "C",
      source_url: "https://x.example",
    });

    const { internship: out, stale, hasExtractedFacts: still } =
      clearDerivedOnDescriptionChange(base, "new description");

    expect(out.description).toBe("new description");
    // user-edited practical terms preserved
    expect(out.work_mode).toBe("remote");
    expect(out.location).toBe("Berlin");
    expect(out.duration_months).toBe(3);
    expect(out.weekly_hours).toBe(40);
    expect(out.stipend_amount).toBe(100);
    expect(out.is_unpaid).toBe(true);
    // identity preserved
    expect(out.title).toBe("T");
    expect(out.company).toBe("C");
    expect(out.source_url).toBe("https://x.example");
    // derived cleared
    expect(out.domain).toBe("");
    expect(out.responsibilities).toEqual([]);
    expect(out.application_deadline).toBeNull();
    expect(out.eligibility_conditions).toEqual([]);
    expect(out.required_skills).toEqual([]);
    expect(out.preferred_skills).toEqual([]);
    expect(out.tools_and_tech).toEqual([]);
    expect(out.has_contradictions).toBe(false);
    expect(out.contradiction_details).toEqual([]);
    expect(out.stipend_disclosed).toBe(true);
    // stale because there were extracted facts before; none required after
    expect(stale).toBe(true);
    expect(still).toBe(true); // work_mode remote / stipend / unpaid remain -> has facts
    // input not mutated
    expect(base.eligibility_conditions).toEqual([cond]);
    expect(base.description).toBe("old");
  });

  test("stale is false when nothing was extracted before", () => {
    const base = internship({ work_mode: "any", stipend_amount: null, is_unpaid: false });
    const result = clearDerivedOnDescriptionChange(base, "new");
    expect(result.stale).toBe(false);
    expect(result.hasExtractedFacts).toBe(false);
  });
});

describe("hasExtractedFacts", () => {
  test("exact truth table", () => {
    expect(hasExtractedFacts(internship())).toBe(false);
    expect(hasExtractedFacts(internship({ eligibility_conditions: [cond] }))).toBe(true);
    expect(hasExtractedFacts(internship({ required_skills: ["x"] }))).toBe(true);
    expect(hasExtractedFacts(internship({ preferred_skills: ["x"] }))).toBe(true);
    expect(hasExtractedFacts(internship({ work_mode: "hybrid" }))).toBe(true);
    expect(hasExtractedFacts(internship({ stipend_amount: 0 }))).toBe(true);
    expect(hasExtractedFacts(internship({ is_unpaid: true }))).toBe(true);
    // NOT considered extracted facts (matches incumbent behaviour)
    expect(hasExtractedFacts(internship({ location: "Berlin" }))).toBe(false);
    expect(hasExtractedFacts(internship({ duration_months: 3 }))).toBe(false);
    expect(hasExtractedFacts(internship({ stipend_currency: "EUR" }))).toBe(false);
    expect(hasExtractedFacts(internship({ work_mode: "any" }))).toBe(false);
    expect(hasExtractedFacts(internship({ stipend_amount: null }))).toBe(false);
  });
});
