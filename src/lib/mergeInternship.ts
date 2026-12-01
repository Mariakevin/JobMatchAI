import type { InternshipDetail } from "../types";

/**
 * Merge extracted internship data into an existing card while preserving
 * user-entered identity fields (id, title, company, description, source_url).
 * Mirrors the existing auto-extract merge behaviour.
 */
export function mergeExtraction(
  base: InternshipDetail,
  extracted: InternshipDetail,
): InternshipDetail {
  return {
    ...extracted,
    id: base.id,
    title: base.title || extracted.title,
    company: base.company,
    description: base.description,
    source_url: base.source_url ?? extracted.source_url ?? null,
  };
}

/**
 * Add extracted criteria/skills to an existing card without overwriting
 * user-entered posting terms. Used for Analyze's implicit auto-extract.
 */
export function mergeExtractionCriteria(
  base: InternshipDetail,
  extracted: InternshipDetail,
): InternshipDetail {
  return {
    ...base,
    eligibility_conditions: extracted.eligibility_conditions ?? base.eligibility_conditions,
    required_skills: extracted.required_skills ?? base.required_skills,
    preferred_skills: extracted.preferred_skills ?? base.preferred_skills,
    tools_and_tech: extracted.tools_and_tech ?? base.tools_and_tech,
  };
}
