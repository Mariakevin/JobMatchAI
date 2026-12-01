import type {
  ConditionStatus,
  FitScore,
  InternshipDetail,
  OverallEligibility,
  SkillEvidenceState,
  WorkMode,
} from "../types";

export type Tone = "pass" | "warn" | "fail" | "info" | "unknown" | "neutral";

/** Single coverage floor; below it a provisional score is suppressed. */
export const COVERAGE_PROVISIONAL_THRESHOLD = 60;

const numberFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

export function formatStipend(
  input: Pick<
    InternshipDetail,
    "is_unpaid" | "stipend_amount" | "stipend_currency" | "stipend_period"
  >,
): string {
  if (input.is_unpaid) return "Unpaid";
  if (input.stipend_amount === null || input.stipend_amount === undefined) {
    return "Not disclosed";
  }
  const period = input.stipend_period || "monthly";
  return `${input.stipend_currency || "USD"} ${formatNumber(input.stipend_amount)}/${periodLabel(period)}`;
}

function periodLabel(period: string): string {
  switch (period.toLowerCase()) {
    case "monthly":
      return "month";
    case "weekly":
      return "week";
    case "daily":
      return "day";
    case "hourly":
      return "hour";
    case "yearly":
    case "annual":
    case "annually":
      return "year";
    default:
      return period;
  }
}

export function formatWorkMode(mode: WorkMode): string {
  switch (mode) {
    case "remote":
      return "Remote";
    case "hybrid":
      return "Hybrid";
    case "on-site":
      return "On-site";
    default:
      return "Mode unspecified";
  }
}

export function formatDuration(months: number | null | undefined): string {
  if (months === null || months === undefined) return "Duration unstated";
  return months === 1 ? "1 month" : `${months} months`;
}

export function formatLocation(location: string | null | undefined): string {
  const trimmed = (location ?? "").trim();
  return trimmed || "Location not specified";
}

export function formatConditionValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (Array.isArray(value)) {
    const parts = value.map((item) => String(item)).filter(Boolean);
    return parts.length > 0 ? parts.join(" OR ") : "—";
  }
  if (typeof value === "object") return JSON.stringify(value);
  const text = String(value);
  return text.trim() || "—";
}

export function formatFileSize(bytes: number | null): string {
  if (bytes === null) return "";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function formatCgpa(
  cgpa: number | null | undefined,
  scale: number | null | undefined,
): string {
  if (cgpa === null || cgpa === undefined) return "Not stated";
  if (scale === null || scale === undefined) return `${cgpa} (scale not specified)`;
  return `${cgpa} / ${scale}`;
}

export function normalizeLabel(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

export function eligibilityLabel(status: OverallEligibility): string {
  switch (status) {
    case "ELIGIBLE":
      return "Eligible";
    case "NOT_ELIGIBLE":
      return "Not eligible";
    case "NEEDS_CONFIRMATION":
      return "Needs confirmation";
    case "NO_FORMAL_CRITERIA":
      return "No formal criteria";
    default:
      return "Unknown";
  }
}

export function eligibilityDescription(status: OverallEligibility): string {
  switch (status) {
    case "ELIGIBLE":
      return "Every explicit academic condition is satisfied by your profile.";
    case "NOT_ELIGIBLE":
      return "At least one explicit mandatory condition is not satisfied.";
    case "NEEDS_CONFIRMATION":
      return "Some mandatory conditions cannot be verified from your profile.";
    case "NO_FORMAL_CRITERIA":
      return "The posting states no explicit academic conditions to evaluate.";
    default:
      return "Eligibility has not been determined.";
  }
}

export function eligibilityTone(status: OverallEligibility): Tone {
  switch (status) {
    case "ELIGIBLE":
      return "pass";
    case "NOT_ELIGIBLE":
      return "fail";
    case "NEEDS_CONFIRMATION":
      return "warn";
    default:
      return "info";
  }
}

export function conditionStatusLabel(status: ConditionStatus): string {
  switch (status) {
    case "PASS":
      return "Pass";
    case "FAIL":
      return "Fail";
    case "UNKNOWN":
      return "Unverified";
    case "CONFLICT":
      return "Conflict";
    default:
      return "Unknown";
  }
}

export function conditionTone(status: ConditionStatus): Tone {
  switch (status) {
    case "PASS":
      return "pass";
    case "FAIL":
      return "fail";
    case "CONFLICT":
      return "fail";
    default:
      return "warn";
  }
}

export function conditionTypeLabel(condition: { condition_type: string }): string {
  return normalizeLabel(condition.condition_type);
}

export function skillStatusLabel(status: SkillEvidenceState): string {
  switch (status) {
    case "DEMONSTRATED":
      return "Demonstrated";
    case "SELF_REPORTED":
      return "Self-reported";
    case "NOT_FOUND_IN_RESUME":
      return "No evidence found";
    case "CONFIRMED_GAP":
      return "Confirmed gap";
    default:
      return "Unknown";
  }
}

export function skillStatusTone(status: SkillEvidenceState): Tone {
  switch (status) {
    case "DEMONSTRATED":
      return "pass";
    case "SELF_REPORTED":
      return "info";
    case "CONFIRMED_GAP":
      return "fail";
    case "NOT_FOUND_IN_RESUME":
      return "unknown";
    default:
      return "unknown";
  }
}

export type ScoreBand = {
  label: string;
  tone: Tone;
  /** Numeric value to display, or null when the value is suppressed. */
  score: number | null;
  /** False when the score must not be shown as a dominant figure. */
  showScore: boolean;
};

type ScoreBandMeta = {
  isProvisional?: boolean;
  coverage?: number;
  label?: string;
};

export function scoreBand(
  score: number | null | undefined,
  meta: ScoreBandMeta = {},
): ScoreBand {
  const provisional = meta.isProvisional === true;
  const coverage =
    typeof meta.coverage === "number" && Number.isFinite(meta.coverage)
      ? meta.coverage
      : 0;

  // A provisional score is never presented as a confident fit band, and below a
  // 60% coverage floor the dominant number is suppressed.
  if (provisional && coverage < COVERAGE_PROVISIONAL_THRESHOLD) {
    return { label: "Not enough evidence", tone: "warn", score: null, showScore: false };
  }

  if (score === null || score === undefined || !Number.isFinite(score)) {
    const label =
      meta.label && meta.label.trim() && meta.label !== "Profile fit"
        ? meta.label
        : "Not enough information";
    return { label, tone: "unknown", score: null, showScore: false };
  }

  // A provisional score is never presented as a confident fit band.
  if (provisional) {
    return { label: "Provisional fit", tone: "warn", score, showScore: true };
  }

  if (score >= 75) return { label: "Strong fit", tone: "pass", score, showScore: true };
  if (score >= 50) return { label: "Moderate fit", tone: "info", score, showScore: true };
  if (score >= 25) return { label: "Limited fit", tone: "warn", score, showScore: true };
  return { label: "Low fit", tone: "fail", score, showScore: true };
}

export type FitConfidenceState = "NOT_SCORED" | "NOT_ENOUGH_EVIDENCE" | "PROVISIONAL" | "SCORED";

export type FitConfidence = {
  state: FitConfidenceState;
  displayScore: number | null;
  band: string;
  tone: Tone;
  coverage: number;
  provisionalTotal: number | null;
  reason: string | null;
  isProvisional: boolean;
};

/** Single fit-confidence contract; derive once and render everywhere. */
export function fitPresentation(fitScore: FitScore): FitConfidence {
  const backend = fitScore.confidence;
  if (backend) {
    return {
      state: backend.state,
      displayScore: backend.display_score ?? null,
      band: backend.band,
      tone: backend.tone,
      coverage: backend.coverage,
      provisionalTotal: backend.provisional_total ?? null,
      reason: backend.reason ?? null,
      isProvisional: backend.is_provisional,
    };
  }
  const rawScore = fitScore.score ?? null;
  const isProvisional = fitScore.is_provisional === true;
  const coverage =
    typeof fitScore.coverage_percentage === "number" && Number.isFinite(fitScore.coverage_percentage)
      ? fitScore.coverage_percentage
      : 0;
  const band = scoreBand(rawScore, {
    isProvisional,
    coverage,
    label: fitScore.label,
  });
  const provisionalTotal =
    isProvisional && rawScore !== null && Number.isFinite(rawScore) ? rawScore : null;
  let state: FitConfidenceState;
  if (band.showScore) state = isProvisional ? "PROVISIONAL" : "SCORED";
  else state = isProvisional || provisionalTotal !== null ? "NOT_ENOUGH_EVIDENCE" : "NOT_SCORED";
  return {
    state,
    displayScore: band.score,
    band: band.label,
    tone: band.tone,
    coverage,
    provisionalTotal,
    reason: fitScore.unresolved_reasons?.[0] ?? null,
    isProvisional,
  };
}

export function riskSeverityMeta(severity: string): {
  label: string;
  tone: Tone;
} {
  const normalized = severity.toLowerCase();
  if (normalized === "warning") return { label: "Warning", tone: "fail" };
  if (normalized === "review_carefully") return { label: "Review carefully", tone: "warn" };
  if (normalized === "notice") return { label: "Notice", tone: "info" };
  return { label: normalizeLabel(severity), tone: "unknown" };
}

export function gapPriorityRank(priority: string): number {
  switch (priority.toLowerCase()) {
    case "high":
      return 0;
    case "medium":
      return 1;
    case "low":
      return 2;
    default:
      return 3;
  }
}

export function gapPriorityTone(priority: string): Tone {
  switch (priority.toLowerCase()) {
    case "high":
      return "fail";
    case "medium":
      return "warn";
    case "low":
      return "pass";
    default:
      return "unknown";
  }
}

export function coveragePercent(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${Math.round(value)}%`;
}


// ---------- Condition value editing ----------

/** JSON-compatible value shape used by eligibility condition values. */
export type ConditionValue =
  | string
  | number
  | boolean
  | null
  | ConditionValue[]
  | { [key: string]: ConditionValue };

/** Operators supported by the condition editor select. */
export const CONDITION_OPERATORS = ["==", "in", ">=", "<=", "between"] as const;

type ScalarKind = "string" | "number" | "boolean" | "other";

function scalarToString(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function scalarKindOf(value: unknown): ScalarKind {
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "string") return "string";
  return "other";
}

/** Render a condition value as editable input text. */
export function conditionValueToInputString(value: unknown, _operator: string): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(scalarToString).join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return scalarToString(value);
}

/** True for operators whose value is a list edited as comma-separated text. */
export function isListOperator(operator: string): boolean {
  return operator === "in" || operator === "between";
}

function splitList(input: string): string[] {
  return input
    .split(",")
    .map((token) => token.trim())
    .filter((token) => token !== "");
}

function inferScalar(token: string): ConditionValue {
  if (token === "") return null;
  const asNumber = Number(token);
  if (Number.isFinite(asNumber)) return asNumber;
  const lowered = token.toLowerCase();
  if (lowered === "true") return true;
  if (lowered === "false") return false;
  return token;
}

function coerceScalar(token: string, kind: ScalarKind): ConditionValue {
  if (token === "") return null;
  switch (kind) {
    case "number": {
      const asNumber = Number(token);
      return Number.isFinite(asNumber) ? asNumber : token;
    }
    case "boolean":
      return token.toLowerCase() === "true" || token === "1";
    case "string":
      return token;
    default:
      return inferScalar(token);
  }
}

function elementKindOf(original: unknown): ScalarKind {
  if (Array.isArray(original)) {
    if (original.length > 0) return scalarKindOf(original[0]);
    return "other";
  }
  return scalarKindOf(original);
}

/**
 * Parse edited input back into a condition value, preserving scalar type and
 * list shape. Comma-separated input is used for "in" and "between" operators.
 */
export function parseConditionValue(
  input: string,
  operator: string,
  original: unknown,
): ConditionValue {
  const trimmed = input.trim();

  if (isListOperator(operator)) {
    const kind = elementKindOf(original);
    return splitList(trimmed).map((token) => coerceScalar(token, kind));
  }

  // Object values round-trip as JSON when the user has not broken it.
  if (original !== null && typeof original === "object" && !Array.isArray(original)) {
    if (trimmed === "") return null;
    try {
      return JSON.parse(trimmed) as ConditionValue;
    } catch {
      return original as ConditionValue;
    }
  }

  if (trimmed === "") {
    return scalarKindOf(original) === "string" ? "" : null;
  }

  return coerceScalar(trimmed, scalarKindOf(original));
}
