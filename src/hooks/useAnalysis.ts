import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";

import type { InternshipDetail, MatchResponse, StudentProfile } from "../types";
import { isMatchable, matchableTitle, postingLabel, withMatchableTitles } from "../lib/internships";
import { applyExtraction } from "../lib/mergeInternship";
import { extractInternship, match as matchApi, reanalyze as reanalyzeApi, getErrorMessage, isAbortError } from "../lib/api";
import { filterMatches, countMatches, type MatchTab } from "../lib/matchFilters";
import { computeAnalysisFingerprint } from "../lib/fingerprint";

export type ExtractionMeta = {
  attempted: boolean;
  stale: boolean;
};

export type SkillCorrectionAction = "self_report" | "confirm_gap";

type RestoredAnalysis = {
  result: MatchResponse;
  fingerprint: string;
};

type UseAnalysisDeps = {
  internshipsRef: MutableRefObject<InternshipDetail[]>;
  setInternshipsState: Dispatch<SetStateAction<InternshipDetail[]>>;
  profileRef: MutableRefObject<StudentProfile>;
  analysisSeq: MutableRefObject<number>;
  analysisAbort: MutableRefObject<AbortController | null>;
  analysisRef: MutableRefObject<MatchResponse | null>;
  restoredAnalysis: RestoredAnalysis | null;
};

export function useAnalysis({
  internshipsRef,
  setInternshipsState,
  profileRef,
  analysisSeq,
  analysisAbort,
  analysisRef,
  restoredAnalysis,
}: UseAnalysisDeps) {
  const [extractionMeta, setExtractionMeta] = useState<Record<string, ExtractionMeta>>({});
  const extractionMetaRef = useRef<Record<string, ExtractionMeta>>({});

  const [analysisResult, setAnalysisResultState] = useState<MatchResponse | null>(
    () => restoredAnalysis?.result ?? null,
  );
  const [analysisFingerprint, setAnalysisFingerprint] = useState<string | null>(
    () => restoredAnalysis?.fingerprint ?? null,
  );
  const [analysisStale, setAnalysisStale] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState(() =>
    restoredAnalysis
      ? `Restored your last saved analysis — ${restoredAnalysis.result.matches.length} posting${
          restoredAnalysis.result.matches.length === 1 ? "" : "s"
        }.`
      : "",
  );
  const [restoredNoticeCount, setRestoredNoticeCount] = useState<number | null>(() =>
    restoredAnalysis ? restoredAnalysis.result.matches.length : null,
  );
  const [resultsFocusToken, setResultsFocusToken] = useState(0);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>(() => {
    const firstId = restoredAnalysis?.result.matches?.[0]?.internship_id;
    return firstId ? { [firstId]: true } : {};
  });
  const [activeTab, setActiveTab] = useState<MatchTab>("all");
  const [showComparison, setShowComparison] = useState(false);
  const [editingInternshipId, setEditingInternshipId] = useState<string | null>(null);

  useEffect(() => {
    if (!analysisResult) setShowComparison(false);
  }, [analysisResult]);

  const invalidateAnalysis = useCallback(() => {
    analysisSeq.current += 1;
    analysisAbort.current?.abort();
    analysisAbort.current = null;
    setAnalysisStale(true);
    setAnalyzing(false);
    setReanalyzing(false);
    setError("");
    setRestoredNoticeCount(null);
  }, [analysisSeq, analysisAbort]);

  const dismissRestoredNotice = useCallback(() => setRestoredNoticeCount(null), []);

  const runReanalysis = useCallback(
    async (nextProfile: StudentProfile) => {
      const postings = internshipsRef.current.filter(isMatchable);
      if (postings.length === 0) return;

      const requestId = ++analysisSeq.current;
      analysisAbort.current?.abort();
      const controller = new AbortController();
      analysisAbort.current = controller;

      setReanalyzing(true);
      setError("");
      setRestoredNoticeCount(null);
      setStatusMessage("Re-analyzing with your skill correction…");

      try {
        const data = await reanalyzeApi(
          { profile: nextProfile, internships: withMatchableTitles(postings) },
          controller.signal,
        );
        if (requestId !== analysisSeq.current) return;
        analysisRef.current = data;
        setAnalysisResultState(data);
        setAnalysisFingerprint(computeAnalysisFingerprint(nextProfile, postings));
        setAnalysisStale(false);
        setExpandedCards((prev) => {
          const firstId = data.matches?.[0]?.internship_id;
          if (!firstId || prev[firstId]) return prev;
          return { ...prev, [firstId]: true };
        });
        setStatusMessage(
          `Re-analysis complete — ${data.matches.length} posting${
            data.matches.length === 1 ? "" : "s"
          } re-evaluated.`,
        );
      } catch (err) {
        if (requestId !== analysisSeq.current || isAbortError(err)) return;
        setError(getErrorMessage(err));
        setStatusMessage("Re-analysis failed.");
      } finally {
        if (requestId === analysisSeq.current) setReanalyzing(false);
      }
    },
    [
      internshipsRef,
      analysisSeq,
      analysisAbort,
      analysisRef,
      setAnalysisResultState,
      setAnalysisStale,
      setExpandedCards,
      setStatusMessage,
      setError,
      setReanalyzing,
    ],
  );

  const analyze = useCallback(async () => {
    const currentInternships = internshipsRef.current;
    const actionable = currentInternships.filter(isMatchable);

    if (actionable.length === 0) {
      setError("Add a job description for at least one posting before analyzing.");
      return;
    }

    const requestId = ++analysisSeq.current;
    analysisAbort.current?.abort();
    const controller = new AbortController();
    analysisAbort.current = controller;

    setAnalyzing(true);
    setError("");
    setRestoredNoticeCount(null);
    analysisAbort.current = controller;
    setAnalysisStale(true);
    setStatusMessage(`Analyzing ${actionable.length} posting${actionable.length === 1 ? "" : "s"}…`);

    const failures: string[] = [];
    const autoExtracted: string[] = [];
    const structuredMap = new Map<string, InternshipDetail>();

    try {
      await Promise.all(
        actionable.map(async (item) => {
          if (item.eligibility_conditions.length > 0 || item.required_skills.length > 0) {
            structuredMap.set(item.id, item);
            return;
          }
          try {
            const data = await extractInternship(
              {
                title: matchableTitle(item),
                company: item.company,
                description: item.description,
                source_url: item.source_url ?? null,
              },
              controller.signal,
            );
            if (data.internship) {
              structuredMap.set(
                item.id,
                applyExtraction({ base: item, extracted: data.internship as InternshipDetail, mode: "implicit-criteria" }).internship,
              );
              autoExtracted.push(item.id);
            } else {
              structuredMap.set(item.id, item);
            }
          } catch (err) {
            if (isAbortError(err)) throw err;
            failures.push(postingLabel(item));
            structuredMap.set(item.id, item);
          }
        }),
      );

      if (requestId !== analysisSeq.current) return;

      const nextInternships = currentInternships.map(
        (item) => structuredMap.get(item.id) ?? item,
      );
      internshipsRef.current = nextInternships;
      setInternshipsState(nextInternships);

      if (autoExtracted.length > 0) {
        const nextMeta = { ...extractionMetaRef.current };
        for (const id of autoExtracted) {
          nextMeta[id] = { attempted: true, stale: false };
        }
        extractionMetaRef.current = nextMeta;
        setExtractionMeta(nextMeta);
      }

      const postings = nextInternships.filter(isMatchable);
      const data = await matchApi(
        { profile: profileRef.current, internships: withMatchableTitles(postings) },
        controller.signal,
      );

      if (requestId !== analysisSeq.current) return;

      analysisRef.current = data;
      setAnalysisResultState(data);
      setAnalysisFingerprint(computeAnalysisFingerprint(profileRef.current, postings));
      setAnalysisStale(false);
      setActiveTab("all");
      setExpandedCards(data.matches?.[0] ? { [data.matches[0].internship_id]: true } : {});
      setEditingInternshipId(null);
      setResultsFocusToken((token) => token + 1);

      if (failures.length > 0) {
        setError(
          `Could not auto-extract criteria for ${failures.join(", ")}. Those postings were matched from the description as entered.`,
        );
        setStatusMessage(
          `Analysis complete with ${failures.length} extraction issue${failures.length === 1 ? "" : "s"}.`,
        );
      } else {
        setStatusMessage(
          `Analysis complete — ${data.matches.length} posting${data.matches.length === 1 ? "" : "s"} evaluated.`,
        );
      }
    } catch (err) {
      if (requestId !== analysisSeq.current || isAbortError(err)) return;
      setError(getErrorMessage(err));
      setStatusMessage("Analysis failed. Check the service and try again.");
    } finally {
      if (requestId === analysisSeq.current) setAnalyzing(false);
    }
  }, [
    internshipsRef,
    setInternshipsState,
    profileRef,
    analysisSeq,
    analysisAbort,
    analysisRef,
    extractionMetaRef,
    setExtractionMeta,
    setAnalysisResultState,
    setAnalysisStale,
    setActiveTab,
    setExpandedCards,
    setEditingInternshipId,
    setResultsFocusToken,
    setError,
    setStatusMessage,
    setAnalyzing,
  ]);

  const toggleExpandCard = useCallback((id: string) => {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const openComparison = useCallback(() => {
    if ((analysisRef.current?.matches.length ?? 0) >= 2) setShowComparison(true);
  }, [analysisRef]);

  const closeComparison = useCallback(() => setShowComparison(false), []);

  const toggleInternshipEditor = useCallback((id: string) => {
    setEditingInternshipId((prev) => (prev === id ? null : id));
  }, []);

  const filteredMatches = useMemo(
    () => filterMatches(analysisResult?.matches ?? [], activeTab),
    [analysisResult, activeTab],
  );

  const tabCounts = useMemo(
    () => ({
      all: countMatches(analysisResult?.matches ?? [], "all"),
      eligible: countMatches(analysisResult?.matches ?? [], "ELIGIBLE"),
      needsConfirmation: countMatches(analysisResult?.matches ?? [], "NEEDS_CONFIRMATION"),
      notEligible: countMatches(analysisResult?.matches ?? [], "NOT_ELIGIBLE"),
    }),
    [analysisResult],
  );

  const resetAnalysis = useCallback(() => {
    setAnalysisResultState(null);
    setAnalysisFingerprint(null);
    analysisRef.current = null;
    setAnalysisStale(false);
    setAnalyzing(false);
    setReanalyzing(false);
    setError("");
    setRestoredNoticeCount(null);
    setExtractionMeta({});
    extractionMetaRef.current = {};
    setExpandedCards({});
    setActiveTab("all");
    setShowComparison(false);
    setEditingInternshipId(null);
    setResultsFocusToken(0);
  }, [
    setAnalysisResultState,
    analysisRef,
    setAnalysisStale,
    setAnalyzing,
    setReanalyzing,
    setError,
    setExtractionMeta,
    setExpandedCards,
    setActiveTab,
    setShowComparison,
    setEditingInternshipId,
    setResultsFocusToken,
  ]);

  return {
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
    restoredNoticeCount,
    dismissRestoredNotice,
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
  };
}
