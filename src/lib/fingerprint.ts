import type { InternshipDetail, StudentProfile } from "../types";
import { isMatchable } from "./internships";

function normalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      if (record[key] !== undefined) sorted[key] = normalize(record[key]);
    }
    return sorted;
  }
  return value;
}

export function stableStringify(value: unknown): string {
  return JSON.stringify(normalize(value));
}

export function hashString(input: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/** Fingerprint of the inputs that produce a match result (profile + matchable postings). */
export function computeAnalysisFingerprint(
  profile: StudentProfile,
  internships: InternshipDetail[],
): string {
  return hashString(
    stableStringify({ profile, internships: internships.filter(isMatchable) }),
  );
}
