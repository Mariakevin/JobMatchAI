import type {
  FitScore,
  GapItem,
  InternshipMatchAnalysis,
  MatchResponse,
  PracticalFitComparison,
  RiskIndicator,
  ScoreBreakdown,
  SkillMatchItem,
  StudentProfile,
} from "../types";

import { fitPresentation } from "./format";

const REPORT_FILENAME = "jobmatch-audit-report.md";

function safeText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

function orDash(value: unknown): string {
  const text = safeText(value).trim();
  return text.length > 0 ? text : "—";
}

function cell(value: unknown): string {
  return orDash(value).replace(/\|/g, "\\|").replace(/\r?\n+/g, " ").trim();
}

function boolLabel(value: boolean | null | undefined): string {
  if (value === true) return "Yes";
  if (value === false) return "No";
  return "Unknown";
}

function scoreLabel(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "n/a";
  return String(value);
}

function stringifyValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function breakdownValue(breakdown: ScoreBreakdown, key: keyof ScoreBreakdown): number | null | undefined {
  return breakdown[key];
}

function appendProfileSummary(lines: string[], profile: StudentProfile): void {
  lines.push("## Profile summary", "");
  lines.push("- Student id: " + orDash(profile.id));

  lines.push("", "### Education", "");
  if (profile.education.length === 0) {
    lines.push("- _No education recorded._");
  } else {
    for (const item of profile.education) {
      const parts = [orDash(item.degree), orDash(item.discipline), orDash(item.institution)].filter(
        (part) => part !== "—",
      );
      const year = item.current_year ? "year " + item.current_year : null;
      const semester = item.current_semester ? "semester " + item.current_semester : null;
      const scale =
        item.cgpa_scale === null || item.cgpa_scale === undefined ? "?" : item.cgpa_scale;
      const cgpa =
        item.cgpa !== null && item.cgpa !== undefined
          ? "CGPA " + item.cgpa + "/" + scale
          : null;
      const graduation = item.graduation_date ? "graduating " + item.graduation_date : null;
      const detail = [year, semester, cgpa, graduation].filter(Boolean).join(" · ");
      const base = parts.length ? parts.join(" · ") : "Education record";
      lines.push("- " + base + (detail ? " — " + detail : ""));
    }
  }

  lines.push("", "### Skills", "");
  if (profile.skills.length === 0) {
    lines.push("- _No skills recorded._");
  } else {
    for (const skill of profile.skills) {
      const flags = [skill.student_confirmed ? "confirmed" : "unconfirmed", skill.is_confirmed_gap ? "confirmed gap" : null]
        .filter(Boolean)
        .join(", ");
      lines.push("- " + orDash(skill.name) + " (" + orDash(skill.source) + "; " + flags + ")");
    }
  }

  const prefs = profile.preferences;
  lines.push(
    "",
    "### Preferences",
    "",
    "- Work modes: " + (prefs.preferred_work_modes.length ? prefs.preferred_work_modes.join(", ") : "not stated"),
    "- Preferred locations: " + (prefs.preferred_locations.length ? prefs.preferred_locations.join(", ") : "not stated"),
    "- Willing to relocate: " + boolLabel(prefs.willing_to_relocate),
    "- Available hours per week: " + (prefs.available_hours_per_week ?? "not stated"),
    "- Preferred duration (months): " + (prefs.preferred_duration_months ?? "not stated"),
    "- Minimum stipend: " + (prefs.minimum_stipend ?? "not stated") + " " + orDash(prefs.stipend_currency) + "/" + orDash(prefs.stipend_period),
    "- Unpaid acceptable: " + boolLabel(prefs.unpaid_acceptable),
  );

  if (profile.raw_text.trim()) {
    lines.push("", "### Resume source text", "", profile.raw_text.trim());
  }
}

function appendEligibility(lines: string[], match: InternshipMatchAnalysis): void {
  const eligibility = match.eligibility;
  lines.push("", "### Eligibility", "");
  lines.push("- Status: **" + orDash(eligibility.status) + "**");
  lines.push("- Summary: " + orDash(eligibility.summary));
  lines.push("- Unresolved mandatory conditions: " + eligibility.unresolved_mandatory_count);

  lines.push("", "#### Conditions", "");
  if (eligibility.conditions.length === 0) {
    lines.push("- _No formal eligibility conditions detected._");
    return;
  }

  lines.push(
    "| Condition | Type | Mandatory | Status | Original text | Reason | Expected | Actual |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
  );
  for (const condition of eligibility.conditions) {
    lines.push(
      "| " + cell(condition.condition_id) +
        " | " + cell(condition.condition_type) +
        " | " + boolLabel(condition.is_mandatory) +
        " | " + cell(condition.status) +
        " | " + cell(condition.original_text) +
        " | " + cell(condition.reason) +
        " | " + cell(stringifyValue(condition.expected)) +
        " | " + cell(stringifyValue(condition.actual)) + " |",
    );
  }
}

function appendFitScore(lines: string[], fit: FitScore): void {
  const confidence = fitPresentation(fit);
  lines.push("", "### Fit score", "");
  lines.push("- Score: **" + scoreLabel(fit.score) + "**");
  lines.push("- State: " + confidence.state);
  lines.push("- Band: " + orDash(confidence.band));
  lines.push("- Label: " + orDash(fit.label));
  lines.push("- Provisional: " + boolLabel(confidence.isProvisional));
  lines.push("- Coverage: " + scoreLabel(fit.coverage_percentage) + "%");
  if (confidence.provisionalTotal !== null) lines.push("- Provisional total: " + scoreLabel(confidence.provisionalTotal) + "/100");
  lines.push("- Formula: " + orDash(fit.formula_description));

  const breakdown: Array<[string, number | null | undefined]> = [
    ["Required skills", breakdownValue(fit.breakdown, "required_skills")],
    ["Preferred skills", breakdownValue(fit.breakdown, "preferred_skills")],
    ["Project experience", breakdownValue(fit.breakdown, "project_experience")],
    ["Education relevance", breakdownValue(fit.breakdown, "education_relevance")],
    ["Practical preferences", breakdownValue(fit.breakdown, "practical_preferences")],
  ];

  lines.push("", "#### Breakdown", "", "| Component | Score |", "| --- | --- |");
  for (const pair of breakdown) {
    lines.push("| " + cell(pair[0]) + " | " + scoreLabel(pair[1]) + " |");
  }

  if (fit.unresolved_reasons.length > 0) {
    lines.push("", "#### Unresolved reasons", "");
    for (const reason of fit.unresolved_reasons) lines.push("- " + orDash(reason));
  }
}

function appendSkillEvidence(lines: string[], skills: SkillMatchItem[]): void {
  lines.push("", "### Skill evidence", "");
  if (skills.length === 0) {
    lines.push("- _No skill requirements recorded._");
    return;
  }

  lines.push(
    "| Skill | Status | Required | Matched student skill | Evidence source | Confidence | Supporting excerpt |",
    "| --- | --- | --- | --- | --- | --- | --- |",
  );
  for (const skill of skills) {
    lines.push(
      "| " + cell(skill.internship_skill) +
        " | " + cell(skill.status) +
        " | " + boolLabel(skill.is_required) +
        " | " + cell(skill.matched_student_skill) +
        " | " + cell(skill.evidence_source) +
        " | " + scoreLabel(skill.confidence) +
        " | " + cell(skill.supporting_excerpt) + " |",
    );
  }
}

function appendPracticalFit(lines: string[], practical: PracticalFitComparison): void {
  lines.push("", "### Practical fit", "");
  lines.push("- Work mode match: " + boolLabel(practical.work_mode_match));
  lines.push("- Location match: " + boolLabel(practical.location_match));
  lines.push("- Duration match: " + boolLabel(practical.duration_match));
  lines.push("- Hours match: " + boolLabel(practical.hours_match));
  lines.push("- Stipend match: " + boolLabel(practical.stipend_match));
  lines.push("- Start date match: " + boolLabel(practical.start_date_match));
  if (practical.details.length > 0) {
    lines.push("", "Details:");
    for (const detail of practical.details) lines.push("- " + orDash(detail));
  }
}

function appendRiskIndicators(lines: string[], risks: RiskIndicator[]): void {
  lines.push("", "### Risk indicators", "");
  if (risks.length === 0) {
    lines.push("- _No risk indicators flagged._");
    return;
  }

  for (const risk of risks) {
    lines.push("- **" + orDash(risk.title) + "** (" + orDash(risk.category) + "; severity: " + orDash(risk.severity) + ")");
    lines.push("  - Excerpt: " + orDash(risk.excerpt));
    lines.push("  - Explanation: " + orDash(risk.explanation));
  }
}

function appendGaps(lines: string[], gaps: GapItem[], questions: string[]): void {
  lines.push("", "### Gaps", "");
  if (gaps.length === 0) {
    lines.push("- _No gaps reported._");
  } else {
    for (const gap of gaps) {
      lines.push(
        "- **" + orDash(gap.skill_or_requirement) + "** (" + orDash(gap.category) + "; priority: " + orDash(gap.priority) + ") — " + orDash(gap.guidance),
      );
    }
  }

  if (questions.length > 0) {
    lines.push("", "#### Questions for employer", "");
    for (const question of questions) lines.push("- " + orDash(question));
  }
}

export function buildAuditReport(result: MatchResponse): string {
  if (!result) {
    throw new Error("buildAuditReport requires a MatchResponse result.");
  }

  const lines: string[] = [];
  const generatedAt = new Date().toISOString();

  lines.push("# JobMatch AI — Audit Report", "", "- Generated: " + generatedAt, "");

  appendProfileSummary(lines, result.profile);

  const matches = result.matches ?? [];
  lines.push("", "## Postings (" + matches.length + ")", "");

  if (matches.length === 0) {
    lines.push("_No postings were evaluated._");
  }

  matches.forEach((match, index) => {
    lines.push("", "## " + (index + 1) + ". " + orDash(match.title), "");
    lines.push("- Company: " + orDash(match.company));
    lines.push("- Internship id: " + orDash(match.internship_id));

    appendEligibility(lines, match);
    appendFitScore(lines, match.fit_score);
    appendSkillEvidence(lines, match.skill_matches);
    appendPracticalFit(lines, match.practical_fit);
    appendRiskIndicators(lines, match.risk_indicators);
    appendGaps(lines, match.gap_report.gaps, match.gap_report.questions_for_employer);
  });

  return lines.join("\n").trimEnd() + "\n";
}

export function downloadAuditReport(result: MatchResponse): void {
  const markdown = buildAuditReport(result);
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = REPORT_FILENAME;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
}
