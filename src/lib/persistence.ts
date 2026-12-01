// Local-first workspace persistence. Saved in localStorage on this device.
// This module does not transmit data; the app may POST profile/resume data to /api.

import type { InternshipDetail, StudentProfile } from "../types";

export const WORKSPACE_STORAGE_KEY = "jobmatch-workspace-v1";
const SNAPSHOT_VERSION = 1;

export type WorkspaceSnapshot = {
  version: number;
  resumeText: string;
  profile: StudentProfile;
  internships: InternshipDetail[];
  savedAt: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function isStudentProfile(value: unknown): value is StudentProfile {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.raw_text === "string" &&
    isArray(value.education) &&
    isArray(value.skills) &&
    isArray(value.projects) &&
    isArray(value.experience) &&
    isArray(value.certifications) &&
    isArray(value.coursework) &&
    isRecord(value.preferences)
  );
}

function isInternshipDetail(value: unknown): value is InternshipDetail {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.company === "string" &&
    typeof value.description === "string" &&
    typeof value.work_mode === "string" &&
    typeof value.location === "string" &&
    typeof value.stipend_currency === "string" &&
    typeof value.stipend_period === "string" &&
    typeof value.stipend_disclosed === "boolean" &&
    typeof value.is_unpaid === "boolean" &&
    typeof value.has_contradictions === "boolean" &&
    isArray(value.responsibilities) &&
    isArray(value.eligibility_conditions) &&
    isArray(value.required_skills) &&
    isArray(value.preferred_skills) &&
    isArray(value.tools_and_tech) &&
    isArray(value.contradiction_details)
  );
}

function getStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage; // can itself throw SecurityError
  } catch {
    return null;
  }
}

export function loadWorkspaceSnapshot(): WorkspaceSnapshot | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    if (parsed.version !== SNAPSHOT_VERSION) return null; // unknown/future/corrupt -> safe fallback
    if (typeof parsed.resumeText !== "string") return null;
    if (typeof parsed.savedAt !== "string") return null;
    if (!isStudentProfile(parsed.profile)) return null;
    if (!isArray(parsed.internships)) return null;
    if (!parsed.internships.every(isInternshipDetail)) return null;
    return {
      version: SNAPSHOT_VERSION,
      resumeText: parsed.resumeText,
      profile: parsed.profile,
      internships: parsed.internships as InternshipDetail[],
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

export function saveWorkspaceSnapshot(
  snapshot: Omit<WorkspaceSnapshot, "version" | "savedAt">,
): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    const full: WorkspaceSnapshot = {
      version: SNAPSHOT_VERSION,
      savedAt: new Date().toISOString(),
      ...snapshot,
    };
    storage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(full));
    return true;
  } catch {
    return false; // QuotaExceededError / SecurityError / cyclic JSON -> not saved
  }
}

export function clearWorkspaceSnapshot(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(WORKSPACE_STORAGE_KEY);
  } catch {
    // ignore
  }
}
