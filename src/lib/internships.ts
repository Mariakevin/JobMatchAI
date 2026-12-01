import type { InternshipDetail } from "../types";

export function isMatchable(item: InternshipDetail): boolean {
  return item.title.trim().length > 0 && item.description.trim().length > 0;
}

export function postingLabel(item: InternshipDetail): string {
  return item.title.trim() ? `“${item.title.trim()}”` : "an untitled role";
}

export function addEditedField(current: string[] | undefined, field: string): string[] {
  if (field === "userEditedFields") return current ?? [];
  return [...new Set([...(current ?? []), field])];
}
