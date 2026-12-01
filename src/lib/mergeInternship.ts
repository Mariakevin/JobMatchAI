import type { InternshipDetail } from "../types";

export type ExtractionMode = "explicit" | "implicit-criteria" | "file";

export type ApplyExtractionInput = {
  base: InternshipDetail;
  extracted: InternshipDetail | null;
  mode: ExtractionMode;
};

export type ApplyExtractionResult = {
  internship: InternshipDetail;
  changedFields: string[];
  preservedUserFields: string[];
  hasExtractedFacts: boolean;
  stale: boolean;
};

/** Identity fields are always taken from the base card, never from extraction. */
const IDENTITY_FIELDS = [
  "id",
  "title",
  "company",
  "description",
  "source_url",
] as const;

/** Fields added when criteria are extracted. */
const CRITERIA_FIELDS = [
  "eligibility_conditions",
  "required_skills",
  "preferred_skills",
  "tools_and_tech",
] as const;

function cloneShallow<T>(value: T): T {
  return Array.isArray(value) ? ([...value] as T) : value;
}

function withFallback<T>(value: T | null | undefined, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (Array.isArray(value) && value.length === 0) return fallback;
  return value;
}

/** Centralized truth table for whether a card already has extracted facts. */
export function hasExtractedFacts(item: InternshipDetail): boolean {
  return (
    item.eligibility_conditions.length > 0 ||
    item.required_skills.length > 0 ||
    item.preferred_skills.length > 0 ||
    item.work_mode !== "any" ||
    item.stipend_amount !== null ||
    item.is_unpaid
  );
}

function changedFields(base: InternshipDetail, next: InternshipDetail): string[] {
  const keys = new Set<string>([...Object.keys(base), ...Object.keys(next)]);
  return [...keys].filter(
    (key) =>
      JSON.stringify((base as Record<string, unknown>)[key]) !==
      JSON.stringify((next as Record<string, unknown>)[key]),
  );
}

/**
 * Merge extracted internship data into an existing card while preserving
 * user-entered identity fields (id, title, company, description, source_url).
 *
 * Modes:
 * - "explicit": full merge minus identity fields (Auto-extract / review).
 * - "file": full merge minus identity fields (posting file upload).
 * - "implicit-criteria": add criteria/skills only; never overwrite practical
 *   terms or identity. Used for Analyze's implicit auto-extract.
 *
 * Pure: never mutates inputs; never throws; extracted null is a no-op.
 */
export function applyExtraction(input: ApplyExtractionInput): ApplyExtractionResult {
  const { base, extracted, mode } = input;
  const preservedUserFields = IDENTITY_FIELDS.filter(
    (field) => field in base || (extracted ? field in extracted : false),
  );

  let internship: InternshipDetail;

  if (extracted === null || extracted === undefined) {
    internship = { ...base };
  } else if (mode === "implicit-criteria") {
    internship = { ...base };
    for (const field of CRITERIA_FIELDS) {
      (internship as unknown as Record<string, unknown>)[field] = withFallback(
        extracted[field],
        base[field],
      );
    }
  } else {
    internship = {
      ...extracted,
      id: base.id,
      title: base.title || extracted.title,
      company: base.company,
      description: base.description,
      source_url: base.source_url ?? extracted.source_url ?? null,
    };
    // Preserve fields the user manually edited; extraction must not overwrite them.
    for (const key of base.userEditedFields ?? []) {
      (internship as unknown as Record<string, unknown>)[key] =
        (base as unknown as Record<string, unknown>)[key];
    }
    internship.userEditedFields = [...(base.userEditedFields ?? [])];
  }

  // Defensive copies so callers can't mutate shared arrays through aliases.
  internship = cloneShallowInternship(internship);

  const stale = hasExtractedFacts(internship);
  return {
    internship,
    changedFields: changedFields(base, internship),
    preservedUserFields,
    hasExtractedFacts: stale,
    stale,
  };
}

function cloneShallowInternship(item: InternshipDetail): InternshipDetail {
  return {
    ...item,
    responsibilities: cloneShallow(item.responsibilities),
    eligibility_conditions: cloneShallow(item.eligibility_conditions),
    required_skills: cloneShallow(item.required_skills),
    preferred_skills: cloneShallow(item.preferred_skills),
    tools_and_tech: cloneShallow(item.tools_and_tech),
    contradiction_details: cloneShallow(item.contradiction_details),
  };
}

/**
 * A posting-description edit is not a merge. Clear only extraction-derived
 * fields; preserve user-entered practical terms and identity.
 */
export function clearDerivedOnDescriptionChange(
  base: InternshipDetail,
  description: string,
): { internship: InternshipDetail; stale: boolean; hasExtractedFacts: boolean } {
  const staleBefore = hasExtractedFacts(base);
  const internship: InternshipDetail = cloneShallowInternship({ ...base, description });

  internship.domain = "";
  internship.responsibilities = [];
  internship.application_deadline = null;
  internship.eligibility_conditions = [];
  internship.required_skills = [];
  internship.preferred_skills = [];
  internship.tools_and_tech = [];
  internship.has_contradictions = false;
  internship.contradiction_details = [];
  internship.stipend_disclosed = true;

  return {
    internship,
    stale: staleBefore,
    hasExtractedFacts: hasExtractedFacts(internship),
  };
}
