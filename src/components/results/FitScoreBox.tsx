import { ScoreMeter } from "../ui/ScoreMeter";
import {
  coveragePercent,
  eligibilityTone,
  scoreBand,
  type Tone,
} from "../../lib/format";
import type { FitScore, OverallEligibility } from "../../types";

type MeterTone = "pass" | "warn" | "fail" | "info" | "neutral";

function resolveMeterTone(
  showScore: boolean,
  isProvisional: boolean,
  tone: Tone,
): MeterTone {
  if (!showScore) return "neutral";
  if (isProvisional) return "warn";
  if (tone === "pass" || tone === "warn" || tone === "fail") return tone;
  return "info";
}

type FitScoreBoxProps = {
  fitScore: FitScore;
  status: OverallEligibility;
};

export function FitScoreBox({ fitScore, status }: FitScoreBoxProps) {
  const score = fitScore.score ?? null;
  const band = scoreBand(score, {
    isProvisional: fitScore.is_provisional,
    coverage: fitScore.coverage_percentage,
    label: fitScore.label,
  });
  const displayScore = band.showScore ? band.score : null;
  const breakdown = fitScore.breakdown ?? {};
  const components = [
    breakdown.required_skills,
    breakdown.preferred_skills,
    breakdown.project_experience,
    breakdown.education_relevance,
    breakdown.practical_preferences,
  ];
  const covered = components.filter(
    (value) => value !== null && value !== undefined,
  ).length;
  const tone = eligibilityTone(status);
  const meterTone = resolveMeterTone(band.showScore, fitScore.is_provisional, tone);

  return (
    <div className={`fit-score fit-score--${tone}`}>
      <p className="fit-score__label mono">PROFILE FIT</p>
      <p className="fit-score__value-row">
        <span className="fit-score__value mono">{displayScore ?? "—"}</span>
        {band.showScore ? <span className="fit-score__denom mono">/100</span> : null}
      </p>
      <p className="fit-score__band">{band.label}</p>
      <ScoreMeter
        score={displayScore}
        tone={meterTone}
        label={
          band.showScore
            ? `Fit score ${displayScore} of 100`
            : "Fit score unscored — not enough evidence"
        }
      />
      <p className="fit-score__coverage mono">
        {covered} of 5 components · coverage {coveragePercent(fitScore.coverage_percentage)}
      </p>
      {fitScore.is_provisional ? (
        <span className="stamp stamp--warn mono">PROVISIONAL</span>
      ) : null}
    </div>
  );
}
