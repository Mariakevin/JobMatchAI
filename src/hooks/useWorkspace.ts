import { useCallback, useEffect, useRef, useState } from "react";

import type { InternshipDetail, MatchResponse, StudentProfile } from "../types";
import { createEmptyInternship, createEmptyProfile } from "../lib/defaults";
import { isMatchable } from "../lib/internships";
import {
  clearAnalysisCache,
  clearWorkspaceSnapshot,
  loadAnalysisCache,
  loadWorkspaceSnapshot,
  saveAnalysisCache,
  saveWorkspaceSnapshot,
} from "../lib/persistence";
import { computeAnalysisFingerprint } from "../lib/fingerprint";
import { useAnalysis } from "./useAnalysis";
import { useInternships } from "./useInternships";
import { useResumeProfile } from "./useResumeProfile";

export type { ExtractionMeta, SkillCorrectionAction } from "./useAnalysis";

export function useWorkspace() {
  const [restored] = useState(() => loadWorkspaceSnapshot());
  const [restoredAnalysis] = useState(() => {
    const cache = loadAnalysisCache();
    if (!cache || !restored) return null;
    // Only reuse a saved result when the restored inputs still match it.
    const fingerprint = computeAnalysisFingerprint(restored.profile, restored.internships);
    if (cache.inputsFingerprint !== fingerprint) return null;
    return { result: cache.result, fingerprint: cache.inputsFingerprint };
  });
  const [internships, setInternshipsState] = useState<InternshipDetail[]>(
    () => (restored?.internships as InternshipDetail[]) ?? [createEmptyInternship()],
  );
  const internshipsRef = useRef<InternshipDetail[]>(
    (restored?.internships as InternshipDetail[]) ?? [createEmptyInternship()],
  );
  const profileRef = useRef<StudentProfile>(restored?.profile as StudentProfile ?? createEmptyProfile());
  const analysisRef = useRef<MatchResponse | null>(restoredAnalysis?.result ?? null);

  const uploadSeq = useRef(0);
  const uploadAbort = useRef<AbortController | null>(null);
  const parseSeq = useRef(0);
  const parseAbort = useRef<AbortController | null>(null);
  const extractAborts = useRef<Record<string, AbortController>>({});
  const analysisSeq = useRef(0);
  const analysisAbort = useRef<AbortController | null>(null);
  const [persistenceWarning, setPersistenceWarning] = useState<string | null>(null);

  const {
    analysisResult,
    analysisFingerprint,
    analysisStale,
    analyzing,
    reanalyzing,
    error,
    setError,
    statusMessage,
    setStatusMessage,
    resultsFocusToken,
    expandedCards,
    activeTab,
    showComparison,
    editingInternshipId,
    filteredMatches,
    tabCounts,
    invalidateAnalysis,
    runReanalysis,
    analyze,
    toggleExpandCard,
    openComparison,
    closeComparison,
    setActiveTab,
    setEditingInternshipId,
    toggleInternshipEditor,
    extractionMeta,
    extractionMetaRef,
    setExtractionMeta,
    resetAnalysis,
    restoredNoticeCount,
    dismissRestoredNotice,
  } = useAnalysis({
    internshipsRef,
    setInternshipsState,
    profileRef,
    analysisSeq,
    analysisAbort,
    analysisRef,
    restoredAnalysis,
  });

  const {
    removedInternship,
    undoRemoveInternship,
    extractingIds,
    extractionErrors,
    updateInternshipField,
    addInternship,
    removeInternship,
    extractInternshipCriteria,
    applyInternshipExtraction,
    resetInternships,
  } = useInternships({
    invalidateAnalysis,
    internshipsRef,
    setInternshipsState,
    extractionMetaRef,
    setExtractionMeta,
    extractAborts,
    setEditingInternshipId,
    setStatusMessage,
  });

  const {
    resumeText,
    fileName,
    fileSize,
    profile,
    resumeBusy,
    parsingText,
    resumeError,
    parseNotice,
    profileEditorOpen,
    newSkillInput,
    setNewSkillInput,
    setProfileEditorOpen,
    updateResumeText,
    uploadResume,
    updateProfile,
    updateEducation,
    updatePreferences,
    addCustomSkill,
    removeSkill,
    correctSkill,
    resetResume,
  } = useResumeProfile({
    restored,
    invalidateAnalysis,
    runReanalysis,
    analysisRef,
    profileRef,
    setError,
    setStatusMessage,
    uploadSeq,
    uploadAbort,
    parseSeq,
    parseAbort,
  });

  useEffect(() => {
    const saved = saveWorkspaceSnapshot({ resumeText, profile, internships });
    setPersistenceWarning(
      saved
        ? null
        : "Changes could not be saved on this device (storage is unavailable or full). Copy or export anything you need before closing.",
    );
  }, [resumeText, profile, internships]);

  useEffect(() => {
    // The result is cached separately and only reused when the inputs match.
    if (analysisResult && analysisFingerprint) {
      saveAnalysisCache({ inputsFingerprint: analysisFingerprint, result: analysisResult });
    } else {
      clearAnalysisCache();
    }
  }, [analysisResult, analysisFingerprint]);

  const clearInFlight = useCallback(() => {
    analysisSeq.current += 1;
    analysisAbort.current?.abort();
    analysisAbort.current = null;
    parseSeq.current += 1;
    parseAbort.current?.abort();
    parseAbort.current = null;
    uploadSeq.current += 1;
    uploadAbort.current?.abort();
    uploadAbort.current = null;
    for (const controller of Object.values(extractAborts.current)) {
      controller.abort();
    }
    extractAborts.current = {};
  }, []);

  const resetWorkspace = useCallback(() => {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Reset the workspace? This erases your resume, profile, postings, and results.")
    ) {
      return;
    }
    clearWorkspaceSnapshot();
    clearAnalysisCache();
    clearInFlight();

    resetResume();
    resetInternships();
    resetAnalysis();

    setStatusMessage("Workspace reset to an empty state.");
  }, [clearInFlight, resetResume, resetInternships, resetAnalysis, setStatusMessage]);

  const matchableCount = internships.filter(isMatchable).length;
  const hasProfileSignal = resumeText.trim().length > 0 || profile.skills.length > 0;
  const educationMissing = !profile.education.some(
    (item) => (item.degree ?? "").trim().length > 0,
  );
  const isReadyToAnalyze = hasProfileSignal && matchableCount > 0;
  const analyzeBlockedReason = !hasProfileSignal
    ? "Add resume text or at least one skill so there is a profile to evaluate."
    : matchableCount === 0
      ? "Paste a job description for at least one posting."
      : "";

  return {
    resumeText,
    fileName,
    fileSize,
    profile,
    internships,
    analysisResult,
    expandedCards,
    activeTab,
    showComparison,
    editingInternshipId,
    profileEditorOpen,
    newSkillInput,

    resumeBusy,
    parsingText,
    analyzing,
    reanalyzing,
    extractingIds,
    extractionMeta,
    extractionErrors,

    error,
    resumeError,
    parseNotice,
    statusMessage,
    persistenceWarning,

    matchableCount,
    isReadyToAnalyze,
    educationMissing,
    analyzeBlockedReason,
    analysisStale,
    removedInternship,
    undoRemoveInternship,
    resultsFocusToken,
    restoredNoticeCount,
    dismissRestoredNotice,
    filteredMatches,
    tabCounts,

    setActiveTab,
    setNewSkillInput,
    setProfileEditorOpen,
    toggleInternshipEditor,

    uploadResume,
    updateResumeText,
    updateProfile,
    updateEducation,
    updatePreferences,
    addCustomSkill,
    removeSkill,
    correctSkill,
    updateInternshipField,
    addInternship,
    removeInternship,
    extractInternshipCriteria,
    applyInternshipExtraction,
    analyze,
    toggleExpandCard,
    openComparison,
    closeComparison,
    resetWorkspace,
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
