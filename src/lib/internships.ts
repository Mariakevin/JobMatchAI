import type { InternshipDetail } from "../types";

const MAX_TITLE_LENGTH = 200;

/**
 * A posting is analyzable as soon as it has a description. The role title is a
 * label, not evidence, so requiring it would block a perfectly valid posting.
 */
export function isMatchable(item: InternshipDetail): boolean {
  return item.description.trim().length > 0;
}

/**
 * The API requires a non-empty title. When the user pasted only a description,
 * derive a readable label from its first line instead of blocking analysis.
 */
export function matchableTitle(item: InternshipDetail): string {
  const explicit = item.title.replace(/\s+/g, " ").trim();
  if (explicit) return explicit.slice(0, MAX_TITLE_LENGTH).trim();

  const firstLine = item.description
    .split(/\r?\n/)
    .map((line) => line.replace(/^[#>*\-\s]+/, "").replace(/\s+/g, " ").trim())
    .find((line) => line.length > 0);

  const derived = (firstLine ?? "")
    .replace(/[.;:,\s]+$/, "")
    .slice(0, MAX_TITLE_LENGTH)
    .trim();

  return derived || "Untitled role";
}

/** Copy postings with a usable title for the extract/match API. */
export function withMatchableTitles(internships: InternshipDetail[]): InternshipDetail[] {
  return internships.map((item) => (item.title.trim() ? item : { ...item, title: matchableTitle(item) }));
}

export function postingLabel(item: InternshipDetail): string {
  return item.title.trim() ? `“${item.title.trim()}”` : "an untitled role";
}

export function addEditedField(current: string[] | undefined, field: string): string[] {
  if (field === "userEditedFields") return current ?? [];
  return [...new Set([...(current ?? []), field])];
}
