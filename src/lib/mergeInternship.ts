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
