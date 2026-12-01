import { useCallback, useRef, useState } from "react";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";

import type { InternshipDetail } from "../types";
import { createEmptyInternship } from "../lib/defaults";
import { addEditedField, matchableTitle, postingLabel } from "../lib/internships";
import { applyExtraction, clearDerivedOnDescriptionChange, hasExtractedFacts } from "../lib/mergeInternship";
import { extractInternship, getErrorMessage, isAbortError } from "../lib/api";
import type { ExtractionMeta } from "./useAnalysis";

type UseInternshipsDeps = {
  invalidateAnalysis: () => void;
  internshipsRef: MutableRefObject<InternshipDetail[]>;
  setInternshipsState: Dispatch<SetStateAction<InternshipDetail[]>>;
  extractionMetaRef: MutableRefObject<Record<string, ExtractionMeta>>;
  setExtractionMeta: Dispatch<SetStateAction<Record<string, ExtractionMeta>>>;
  extractAborts: MutableRefObject<Record<string, AbortController>>;
  setEditingInternshipId: Dispatch<SetStateAction<string | null>>;
  setStatusMessage: Dispatch<SetStateAction<string>>;
};

export function useInternships({
  invalidateAnalysis,
  internshipsRef,
  setInternshipsState,
  extractionMetaRef,
  setExtractionMeta,
  extractAborts,
  setEditingInternshipId,
  setStatusMessage,
}: UseInternshipsDeps) {
  const [removedInternship, setRemovedInternship] = useState<{ item: InternshipDetail; index: number } | null>(null);
  const [extractingIds, setExtractingIds] = useState<Record<string, boolean>>({});
  const [extractionErrors, setExtractionErrors] = useState<Record<string, string>>({});
  const internshipCounter = useRef(0);

  const updateInternshipField = useCallback(
    (
      id: string,
      field: keyof InternshipDetail,
      value: InternshipDetail[keyof InternshipDetail],
    ) => {
      const current = internshipsRef.current.find((item) => item.id === id);

      setInternshipsState((prev) => {
        const next = prev.map((item) => {
          if (item.id !== id) return item;
          if (field === "description") {
            const cleared = clearDerivedOnDescriptionChange(item, String(value)).internship;
            return { ...cleared, userEditedFields: addEditedField(item.userEditedFields, "description") };
          }
          return {
            ...item,
            [field]: value,
            userEditedFields: addEditedField(item.userEditedFields, String(field)),
          } as InternshipDetail;
        });
        internshipsRef.current = next;
        return next;
      });

      if (field === "description" && current) {
        const attempted = extractionMetaRef.current[id]?.attempted ?? false;
        if (attempted || hasExtractedFacts(current)) {
          const nextMeta = {
            ...extractionMetaRef.current,
            [id]: { attempted: true, stale: true },
          };
          extractionMetaRef.current = nextMeta;
          setExtractionMeta(nextMeta);
        }
        setExtractionErrors((prev) => {
          if (!(id in prev)) return prev;
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }

      invalidateAnalysis();
    },
    [
      invalidateAnalysis,
      internshipsRef,
      setInternshipsState,
      extractionMetaRef,
      setExtractionMeta,
      setExtractionErrors,
    ],
  );

  const addInternship = useCallback(() => {
    const current = internshipsRef.current;
    if (current.length >= 20) return;
    internshipCounter.current += 1;
    const id = `intern_${Date.now()}_${internshipCounter.current}`;
    const next = [...current, createEmptyInternship(id)];
    internshipsRef.current = next;
    setInternshipsState(next);
    invalidateAnalysis();
  }, [invalidateAnalysis, internshipsRef, setInternshipsState]);

  const removeInternship = useCallback(
    (id: string) => {
      const current = internshipsRef.current;
      if (current.length <= 1) return;
      extractAborts.current[id]?.abort();
      delete extractAborts.current[id];

      const index = current.findIndex((item) => item.id === id);
      const removed = current.find((item) => item.id === id);
      if (removed) setRemovedInternship({ item: removed, index });

      const next = current.filter((item) => item.id !== id);
      internshipsRef.current = next;
      setInternshipsState(next);
      setExtractingIds((prev) => {
        if (!(id in prev)) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      setExtractionErrors((prev) => {
        if (!(id in prev)) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      setEditingInternshipId((prev) => (prev === id ? null : prev));
      invalidateAnalysis();
    },
    [
      invalidateAnalysis,
      internshipsRef,
      setInternshipsState,
      setRemovedInternship,
      setExtractingIds,
      setExtractionErrors,
      setEditingInternshipId,
    ],
  );

  const undoRemoveInternship = useCallback(() => {
    if (!removedInternship) return;
    const next = [...internshipsRef.current];
    const insertAt = Math.min(Math.max(0, removedInternship.index), next.length);
    next.splice(insertAt, 0, removedInternship.item);
    internshipsRef.current = next;
    setInternshipsState(next);
    setRemovedInternship(null);
    invalidateAnalysis();
  }, [removedInternship, invalidateAnalysis, internshipsRef, setInternshipsState]);

  const extractInternshipCriteria = useCallback(
    async (id: string) => {
      const target = internshipsRef.current.find((item) => item.id === id);
      if (!target) return;
      if (!target.description.trim()) {
        setExtractionErrors((prev) => ({
          ...prev,
          [id]: "Add a job description before extracting criteria.",
        }));
        return;
      }

      extractAborts.current[id]?.abort();
      const controller = new AbortController();
      extractAborts.current[id] = controller;

      setExtractingIds((prev) => ({ ...prev, [id]: true }));
      setExtractionErrors((prev) => {
        if (!(id in prev)) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      setStatusMessage(`Extracting criteria for ${postingLabel(target)}…`);

      try {
        const data = await extractInternship(
          {
            title: matchableTitle(target),
            company: target.company,
            description: target.description,
            source_url: target.source_url ?? null,
          },
          controller.signal,
        );

        if (extractAborts.current[id] !== controller) return;

        if (data.internship) {
          setInternshipsState((prev) => {
            const next = prev.map((item) =>
              item.id === id
                ? applyExtraction({ base: item, extracted: data.internship as InternshipDetail, mode: "explicit" }).internship
                : item,
            );
            internshipsRef.current = next;
            return next;
          });
          const nextMeta = {
            ...extractionMetaRef.current,
            [id]: { attempted: true, stale: false },
          };
          extractionMetaRef.current = nextMeta;
          setExtractionMeta(nextMeta);
          invalidateAnalysis();
          setEditingInternshipId(id);
          setStatusMessage(
            `Criteria extracted for ${postingLabel(target)}. Review the ledger before analyzing.`,
          );
        }
      } catch (err) {
        if (isAbortError(err)) return;
        setExtractionErrors((prev) => ({ ...prev, [id]: getErrorMessage(err) }));
        setStatusMessage(`Could not extract criteria for ${postingLabel(target)}.`);
      } finally {
        if (extractAborts.current[id] === controller) {
          delete extractAborts.current[id];
          setExtractingIds((prev) => {
            const copy = { ...prev };
            delete copy[id];
            return copy;
          });
        }
      }
    },
    [
      invalidateAnalysis,
      internshipsRef,
      setInternshipsState,
      extractionMetaRef,
      setExtractionMeta,
      setExtractingIds,
      setExtractionErrors,
      setEditingInternshipId,
      setStatusMessage,
    ],
  );

  const applyInternshipExtraction = useCallback(
    (id: string, internship: InternshipDetail) => {
      setInternshipsState((prev) => {
        const next = prev.map((item) =>
          item.id === id ? applyExtraction({ base: item, extracted: internship, mode: "file" }).internship : item,
        );
        internshipsRef.current = next;
        return next;
      });
      const nextMeta = {
        ...extractionMetaRef.current,
        [id]: { attempted: true, stale: false },
      };
      extractionMetaRef.current = nextMeta;
      setExtractionMeta(nextMeta);
      setExtractionErrors((prev) => {
        if (!(id in prev)) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      invalidateAnalysis();
      setEditingInternshipId(id);
    },
    [invalidateAnalysis, internshipsRef, setInternshipsState, extractionMetaRef, setExtractionMeta, setExtractionErrors, setEditingInternshipId],
  );

  const resetInternships = useCallback(() => {
    setInternshipsState([createEmptyInternship()]);
    internshipsRef.current = [createEmptyInternship()];
    setRemovedInternship(null);
    setExtractingIds({});
    setExtractionErrors({});
    internshipCounter.current = 0;
  }, [setInternshipsState, setExtractingIds, setExtractionErrors]);

  return {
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
  };
}
