import { X } from "lucide-react";

import { isMatchable } from "../../lib/internships";
import { ConditionsEditor } from "./ConditionsEditor";
import { ExtractedPreview } from "./ExtractedPreview";
import { InternshipFields } from "./InternshipFields";
import { IconButton } from "../ui/IconButton";
import type { ExtractionMeta } from "../../hooks/useWorkspace";
import type { EligibilityCondition, InternshipDetail } from "../../types";

type SkillField = "required_skills" | "preferred_skills";

type InternshipCardProps = {
  internship: InternshipDetail;
  index: number;
  canRemove: boolean;
  extracting: boolean;
  extractionError: string;
  meta?: ExtractionMeta;
  editorOpen: boolean;
  onFieldChange: (
    id: string,
    field: keyof InternshipDetail,
    value: InternshipDetail[keyof InternshipDetail],
  ) => void;
  onExtract: (id: string) => void;
  onRemove: (id: string) => void;
  onToggleEditor: (id: string) => void;
  onFileExtract?: (id: string, internship: InternshipDetail) => void;
};


export function InternshipCard({
  internship,
  index,
  canRemove,
  extracting,
  extractionError,
  meta,
  editorOpen,
  onFieldChange,
  onExtract,
  onRemove,
  onToggleEditor,
  onFileExtract,
}: InternshipCardProps) {
  const number = String(index + 1).padStart(2, "0");
  const headingId = `role-${internship.id}-heading`;
  const hasData =
    internship.eligibility_conditions.length > 0 ||
    internship.required_skills.length > 0 ||
    internship.work_mode !== "any" ||
    internship.stipend_amount !== null ||
    internship.is_unpaid;

  const handleChangeCondition = (conditionIndex: number, patch: Partial<EligibilityCondition>) => {
    const next = internship.eligibility_conditions.map((condition, itemIndex) =>
      itemIndex === conditionIndex ? { ...condition, ...patch } : condition,
    );
    onFieldChange(internship.id, "eligibility_conditions", next);
  };

  const handleChangeSkills = (field: SkillField, skills: string[]) => {
    onFieldChange(internship.id, field, skills);
  };

  const handleAddCondition = () => {
    const condition: EligibilityCondition = {
      condition_id: `cond_${crypto.randomUUID()}`,
      condition_type: "degree",
      operator: "==",
      value: "",
      logic_group: "manual",
      is_mandatory: true,
      original_text: "",
      source_reference: "manual_entry",
      extraction_confidence: 1,
    };
    onFieldChange(internship.id, "eligibility_conditions", [
      ...internship.eligibility_conditions,
      condition,
    ]);
  };

  return (
    <article className="card role-card" aria-labelledby={headingId}>
      <div className="role-card__head">
        <span className="role-card__index mono" aria-hidden="true">
          {number}
        </span>
        <h3 className="sr-only" id={headingId}>
          Internship role {number}: {internship.title || internship.company || "untitled"}
        </h3>
        <span className="role-card__label mono">INTERNSHIP ROLE</span>
        <span
          className={`role-card__state mono${isMatchable(internship) ? " role-card__state--ready" : ""}`}
          aria-label={
            isMatchable(internship)
              ? "Posting ready to analyze"
              : "Add a job description before analyzing"
          }
          title={
            isMatchable(internship)
              ? "This posting has a description and can be analyzed."
              : "Add a job description to include this posting in the analysis."
          }
        >
          {isMatchable(internship) ? "READY" : "ADD DESCRIPTION"}
        </span>
        <IconButton
          label={`Remove internship role ${number}`}
          icon={<X size={16} />}
          className="role-card__remove"
          onClick={() => onRemove(internship.id)}
          disabled={!canRemove}
        />
      </div>

      <InternshipFields
        internship={internship}
        extracting={extracting}
        extractionError={extractionError}
        onFieldChange={onFieldChange}
        onExtract={onExtract}
        onFileExtract={onFileExtract}
      >
        <ExtractedPreview
          internship={internship}
          meta={meta}
          editorOpen={editorOpen}
          onToggleEditor={() => onToggleEditor(internship.id)}
        />

        {editorOpen && (meta?.attempted || hasData) ? (
          <ConditionsEditor
            internship={internship}
            onChangeCondition={handleChangeCondition}
            onChangeSkills={handleChangeSkills}
            onAddCondition={handleAddCondition}
            onRemoveCondition={(conditionIndex) => {
              const next = internship.eligibility_conditions.filter(
                (_, itemIndex) => itemIndex !== conditionIndex,
              );
              onFieldChange(internship.id, "eligibility_conditions", next);
            }}
          />
        ) : null}
      </InternshipFields>
    </article>
  );
}

