// Local-first workspace persistence. No data leaves the device; saved in localStorage.

export const WORKSPACE_STORAGE_KEY = "jobmatch-workspace-v1";
const SNAPSHOT_VERSION = 1;

export type WorkspaceSnapshot = {
  version: number;
  resumeText: string;
  profile: unknown;
  internships: unknown[];
  savedAt: string;
};

export function loadWorkspaceSnapshot(): WorkspaceSnapshot | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkspaceSnapshot;
    if (parsed.version !== SNAPSHOT_VERSION) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveWorkspaceSnapshot(snapshot: Omit<WorkspaceSnapshot, "version" | "savedAt">): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    const full: WorkspaceSnapshot = { version: SNAPSHOT_VERSION, savedAt: new Date().toISOString(), ...snapshot };
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(full));
  } catch {
    // Quota / privacy mode: ignore.
  }
}

export function clearWorkspaceSnapshot(): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
  } catch {
    // ignore
  }
}
