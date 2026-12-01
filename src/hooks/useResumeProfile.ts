import { useCallback, useEffect, useRef, useState } from "react";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";

import type { MatchResponse, SkillProvenance, StudentProfile } from "../types";
import { extractResume, getErrorMessage, isAbortError, parseResumeText } from "../lib/api";
import { createEmptyEducation, createEmptyProfile } from "../lib/defaults";
import type { WorkspaceSnapshot } from "../lib/persistence";
import type { SkillCorrectionAction } from "./useAnalysis";

const TEXT_PARSE_DEBOUNCE_MS = 500;

type UseResumeProfileDeps = {
  restored: WorkspaceSnapshot | null;
  invalidateAnalysis: () => void;
  runReanalysis: (profile: StudentProfile) => Promise<void>;
  analysisRef: MutableRefObject<MatchResponse | null>;
  profileRef: MutableRefObject<StudentProfile>;
  setError: Dispatch<SetStateAction<string>>;
  setStatusMessage: Dispatch<SetStateAction<string>>;
  uploadSeq: MutableRefObject<number>;
  uploadAbort: MutableRefObject<AbortController | null>;
  parseSeq: MutableRefObject<number>;
  parseAbort: MutableRefObject<AbortController | null>;
};

export function useResumeProfile({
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
}: UseResumeProfileDeps) {
  const [resumeText, setResumeTextState] = useState(() => restored?.resumeText ?? "");
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [profile, setProfileState] = useState<StudentProfile>(
    () => (restored?.profile as StudentProfile) ?? createEmptyProfile(),
  );

  const [resumeBusy, setResumeBusy] = useState(false);
  const [parsingText, setParsingText] = useState(false);
  const [resumeError, setResumeError] = useState("");
  const [parseNotice, setParseNotice] = useState("");
  const [textRevision, setTextRevision] = useState(0);
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  const [newSkillInput, setNewSkillInput] = useState("");

  const resumeTextRef = useRef(resumeText);
  resumeTextRef.current = resumeText;

  const commitProfile = useCallback(
    (next: StudentProfile, mode: "invalidate" | "reanalyze" = "invalidate") => {
      const hadAnalysis = analysisRef.current !== null;
      invalidateAnalysis();
      setProfileState(next);
      profileRef.current = next;
      setParseNotice("");
      if (mode === "reanalyze" && hadAnalysis) {
        void runReanalysis(next);
      }
    },
    [invalidateAnalysis, runReanalysis, analysisRef, profileRef, setProfileState, setParseNotice],
  );

  const updateProfile = useCallback(
    (updater: (prev: StudentProfile) => StudentProfile) => {
      setProfileState((prev) => {
        const next = updater(prev);
        profileRef.current = next;
        return next;
      });
      invalidateAnalysis();
      setParseNotice("");
    },
    [invalidateAnalysis, profileRef, setProfileState, setParseNotice],
  );

  const updateResumeText = useCallback(
    (text: string) => {
      setResumeTextState(text);
      resumeTextRef.current = text;
      setResumeError("");
      setParseNotice("");
      setTextRevision((value) => value + 1);
      invalidateAnalysis();
    },
    [invalidateAnalysis, setResumeTextState, setResumeError, setParseNotice],
  );

  const uploadResume = useCallback(
    async (file: File) => {
      const requestId = ++uploadSeq.current;
      uploadAbort.current?.abort();
      const controller = new AbortController();
      uploadAbort.current = controller;

      parseAbort.current?.abort();
      parseSeq.current += 1;
      setParsingText(false);

      setResumeBusy(true);
      setResumeError("");
      setError("");
      setParseNotice("");
      setStatusMessage(`Extracting ${file.name}…`);

      try {
        const data = await extractResume(file, controller.signal);
        if (requestId !== uploadSeq.current) return;

        const text = data.text ?? "";
        setResumeTextState(text);
        resumeTextRef.current = text;
        setFileName(data.filename || file.name);
        setFileSize(file.size);

        if (data.structured_profile) {
          const parsed = data.structured_profile;
          setProfileState((prev) => {
            const next: StudentProfile = {
              ...parsed,
              preferences: prev.preferences,
            };
            profileRef.current = next;
            return next;
          });
        }

        invalidateAnalysis();
        setStatusMessage(
          "Resume parsed. Review the profile snapshot and correct anything the parser missed.",
        );
      } catch (err) {
        if (requestId !== uploadSeq.current || isAbortError(err)) return;
        setResumeError(getErrorMessage(err));
        setStatusMessage("Resume upload failed. Your existing profile was kept.");
      } finally {
        if (requestId === uploadSeq.current) setResumeBusy(false);
      }
    },
    [
      invalidateAnalysis,
      uploadSeq,
      uploadAbort,
      parseSeq,
      parseAbort,
      setResumeBusy,
      setResumeError,
      setError,
      setParseNotice,
      setStatusMessage,
    ],
  );

  useEffect(() => {
    if (textRevision === 0) return;

    const text = resumeTextRef.current;
    if (!text.trim()) {
      parseAbort.current?.abort();
      parseSeq.current += 1;
      setParsingText(false);
      return;
    }

    const requestId = ++parseSeq.current;
    parseAbort.current?.abort();
    const controller = new AbortController();
    parseAbort.current = controller;

    const timer = window.setTimeout(() => {
      setParsingText(true);
      setResumeError("");
      setStatusMessage("Parsing resume text…");

      void (async () => {
        try {
          const data = await parseResumeText(text, controller.signal);
          if (requestId !== parseSeq.current) return;
          if (data.structured_profile) {
            const parsed = data.structured_profile;
            setProfileState((prev) => {
              const next: StudentProfile = {
                ...parsed,
                preferences: prev.preferences,
              };
              profileRef.current = next;
              return next;
            });
            invalidateAnalysis();
            setParseNotice("Re-parsed · preferences preserved");
            setStatusMessage("Resume text re-parsed. Review the profile snapshot.");
          }
        } catch (err) {
          if (requestId !== parseSeq.current || isAbortError(err)) return;
          setResumeError(getErrorMessage(err));
          setParseNotice("");
          setStatusMessage("Resume text could not be parsed.");
        } finally {
          if (requestId === parseSeq.current) setParsingText(false);
        }
      })();
    }, TEXT_PARSE_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [textRevision, invalidateAnalysis, setParsingText, setResumeError, setStatusMessage, setParseNotice, setProfileState, profileRef]);

  const updateEducation = useCallback(
    (index: number, patch: Partial<StudentProfile["education"][number]>) => {
      updateProfile((prev) => {
        const base = prev.education.length === 0 ? [createEmptyEducation()] : prev.education;
        return {
          ...prev,
          education: base.map((item, itemIndex) =>
            itemIndex === index ? { ...item, ...patch } : item,
          ),
        };
      });
    },
    [updateProfile],
  );

  const updatePreferences = useCallback(
    (patch: Partial<StudentProfile["preferences"]>) => {
      updateProfile((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, ...patch },
      }));
    },
    [updateProfile],
  );

  const addCustomSkill = useCallback(() => {
    const raw = newSkillInput.trim();
    if (!raw) return;
    const normalized = raw.toLowerCase();
    const current = profileRef.current;

    setNewSkillInput("");
    if (current.skills.some((skill) => skill.normalized_name === normalized)) return;

    const nextSkill: SkillProvenance = {
      name: raw,
      normalized_name: normalized,
      source: "student_added",
      evidence_refs: ["user_input"],
      student_confirmed: true,
      is_confirmed_gap: false,
      confidence: 1,
    };

    commitProfile(
      { ...current, skills: [...current.skills, nextSkill] },
      "reanalyze",
    );
  }, [commitProfile, newSkillInput, profileRef]);

  const removeSkill = useCallback(
    (normalizedName: string) => {
      const current = profileRef.current;
      commitProfile(
        {
          ...current,
          skills: current.skills.filter((skill) => skill.normalized_name !== normalizedName),
        },
        "reanalyze",
      );
    },
    [commitProfile, profileRef],
  );

  const correctSkill = useCallback(
    (skillName: string, action: SkillCorrectionAction) => {
      const current = profileRef.current;
      const normalized = skillName.trim().toLowerCase();
      const updatedSkills = [...current.skills];
      const existingIndex = updatedSkills.findIndex(
        (skill) => skill.normalized_name === normalized,
      );

      if (action === "confirm_gap") {
        if (existingIndex >= 0) {
          updatedSkills[existingIndex] = {
            ...updatedSkills[existingIndex],
            is_confirmed_gap: true,
            student_confirmed: true,
            source: "student_confirmed",
          };
        } else {
          updatedSkills.push({
            name: skillName,
            normalized_name: normalized,
            source: "student_confirmed",
            evidence_refs: ["student_declaration"],
            student_confirmed: true,
            is_confirmed_gap: true,
            confidence: 1,
          });
        }
      } else if (existingIndex >= 0) {
        updatedSkills[existingIndex] = {
          ...updatedSkills[existingIndex],
          is_confirmed_gap: false,
          student_confirmed: true,
          source: "student_confirmed",
        };
      } else {
        updatedSkills.push({
          name: skillName,
          normalized_name: normalized,
          source: "student_confirmed",
          evidence_refs: ["student_declaration"],
          student_confirmed: true,
          is_confirmed_gap: false,
          confidence: 0.8,
        });
      }

      commitProfile({ ...current, skills: updatedSkills }, "reanalyze");
    },
    [commitProfile, profileRef],
  );

  const resetResume = useCallback(() => {
    setResumeTextState("");
    resumeTextRef.current = "";
    setFileName("");
    setFileSize(null);
    const nextProfile = createEmptyProfile();
    setProfileState(nextProfile);
    profileRef.current = nextProfile;
    setResumeBusy(false);
    setParsingText(false);
    setResumeError("");
    setParseNotice("");
    setTextRevision(0);
    setProfileEditorOpen(false);
    setNewSkillInput("");
  }, [setResumeTextState, setFileName, setFileSize, setProfileState, profileRef, setResumeBusy, setParsingText, setResumeError, setParseNotice, setTextRevision, setProfileEditorOpen, setNewSkillInput]);

  return {
    resumeText,
    fileName,
    fileSize,
    profile,
    resumeBusy,
    parsingText,
    resumeError,
    parseNotice,
    textRevision,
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
  };
}
