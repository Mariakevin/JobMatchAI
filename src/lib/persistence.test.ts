import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MatchResponse } from "../types";
import { createEmptyProfile } from "./defaults";
import {
  ANALYSIS_STORAGE_KEY,
  clearAnalysisCache,
  loadAnalysisCache,
  saveAnalysisCache,
} from "./persistence";

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) as string) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

function matchResult(): MatchResponse {
  return {
    profile: createEmptyProfile(),
    matches: [],
    scoring_weights: { required_skills: 0.3 },
  };
}

let storage: Storage;

beforeEach(() => {
  storage = memoryStorage();
  vi.stubGlobal("window", { localStorage: storage });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("analysis cache", () => {
  it("round-trips a result", () => {
    const result = matchResult();
    expect(saveAnalysisCache({ inputsFingerprint: "abc123", result })).toBe(true);
    expect(loadAnalysisCache()).toEqual({
      version: 1,
      inputsFingerprint: "abc123",
      result,
    });
  });

  it("rejects malformed JSON", () => {
    storage.setItem(ANALYSIS_STORAGE_KEY, "{not json");
    expect(loadAnalysisCache()).toBeNull();
  });

  it("rejects an unknown cache version", () => {
    storage.setItem(
      ANALYSIS_STORAGE_KEY,
      JSON.stringify({ version: 99, inputsFingerprint: "x", result: matchResult() }),
    );
    expect(loadAnalysisCache()).toBeNull();
  });

  it("rejects a result with the wrong shape", () => {
    storage.setItem(
      ANALYSIS_STORAGE_KEY,
      JSON.stringify({ version: 1, inputsFingerprint: "x", result: { matches: [{}] } }),
    );
    expect(loadAnalysisCache()).toBeNull();
  });

  it("clears the cache", () => {
    saveAnalysisCache({ inputsFingerprint: "abc123", result: matchResult() });
    clearAnalysisCache();
    expect(loadAnalysisCache()).toBeNull();
  });

  it("returns null when storage is unavailable", () => {
    vi.stubGlobal("window", undefined);
    expect(loadAnalysisCache()).toBeNull();
    expect(saveAnalysisCache({ inputsFingerprint: "abc", result: matchResult() })).toBe(false);
  });
});
