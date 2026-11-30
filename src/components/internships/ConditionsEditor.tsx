import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";

import { Button } from "../ui/Button";
import { CheckboxPill } from "../ui/CheckboxPill";
import { Field } from "../ui/Field";
import { IconButton } from "../ui/IconButton";
import {
  CONDITION_OPERATORS,
  conditionTypeLabel,
  conditionValueToInputString,
  isListOperator,
  parseConditionValue,
  type ConditionValue,
} from "../../lib/format";
import type { EligibilityCondition, InternshipDetail } from "../../types";

type SkillField = "required_skills" | "preferred_skills";

type ConditionsEditorProps = {
  internship: InternshipDetail;
  onChangeCondition: (index: number, patch: Partial<EligibilityCondition>) => void;
  onChangeSkills: (field: SkillField, skills: string[]) => void;
  onAddCondition: () => void;
  onRemoveCondition: (index: number) => void;
};

const KNOWN_CONDITION_TYPES = [
  "degree",
  "discipline",
  "year",
  "semester",
  "enrolment",
  "graduation_date",
  "marks",
  "location",
  "citizenship",
  "other",
];

export function ConditionsEditor({
  internship,
  onChangeCondition,
  onChangeSkills,
  onAddCondition,
  onRemoveCondition,
}: ConditionsEditorProps) {
  const idPrefix = `conditions-${internship.id}`;
  const conditions = internship.eligibility_conditions;

  return (
    <div className="conditions-panel" id={idPrefix}>
      <div className="conditions-panel__head">
        <h4 className="conditions-panel__title">Extracted formal eligibility conditions</h4>
        <span className="mono conditions-panel__count">
          {String(conditions.length).padStart(2, "0")} RULES
        </span>
      </div>

      {conditions.length === 0 ? (
        <p className="muted-note">
          No formal academic conditions extracted. Run auto-extract, or revise the description
          so the rule is stated explicitly.
        </p>
      ) : (
        <div className="condition-ledger">
          {conditions.map((condition, index) => (
            <ConditionRow
              key={condition.condition_id || index}
              condition={condition}
              index={index}
              idPrefix={idPrefix}
              onChangeCondition={onChangeCondition}
              onRemoveCondition={onRemoveCondition}
            />
          ))}
        </div>
      )}

      <div className="conditions-panel__actions">
        <Button
          variant="secondary"
          size="sm"
          icon={<Plus size={13} />}
          onClick={onAddCondition}
        >
          Add condition
        </Button>
      </div>

      <div className="conditions-panel__skills">
        <SkillsEditor
          idPrefix={`${idPrefix}-required`}
          title="Required skills"
          skills={internship.required_skills}
          onChange={(skills) => onChangeSkills("required_skills", skills)}
        />
        <SkillsEditor
          idPrefix={`${idPrefix}-preferred`}
          title="Preferred skills"
          skills={internship.preferred_skills}
          onChange={(skills) => onChangeSkills("preferred_skills", skills)}
        />
      </div>

      <datalist id={`${idPrefix}-types`}>
        {KNOWN_CONDITION_TYPES.map((type) => (
          <option key={type} value={type} />
        ))}
      </datalist>
    </div>
  );
}

type ConditionRowProps = {
  condition: EligibilityCondition;
  index: number;
  idPrefix: string;
  onChangeCondition: (index: number, patch: Partial<EligibilityCondition>) => void;
  onRemoveCondition: (index: number) => void;
};

function ConditionRow({
  condition,
  index,
  idPrefix,
  onChangeCondition,
  onRemoveCondition,
}: ConditionRowProps) {
  const typeId = `${idPrefix}-${index}-type`;
  const operatorId = `${idPrefix}-${index}-operator`;
  const valueId = `${idPrefix}-${index}-value`;
  const originalId = `${idPrefix}-${index}-original`;
  const mandatoryName = `${idPrefix}-${index}-mandatory`;
  const label = conditionTypeLabel(condition);

  return (
    <div className="condition-row condition-row--editable">
      <Field htmlFor={typeId} label="Condition type">
        <input
          id={typeId}
          className="input"
          value={condition.condition_type}
          list={`${idPrefix}-types`}
          onChange={(event) => onChangeCondition(index, { condition_type: event.target.value })}
        />
      </Field>

      <Field htmlFor={operatorId} label="Operator">
        <select
          id={operatorId}
          className="input"
          value={condition.operator || CONDITION_OPERATORS[0]}
          onChange={(event) => onChangeCondition(index, { operator: event.target.value })}
        >
          {CONDITION_OPERATORS.map((operator) => (
            <option key={operator} value={operator}>
              {operator}
            </option>
          ))}
        </select>
      </Field>

      <Field
        htmlFor={valueId}
        label="Value"
        help={isListOperator(condition.operator) ? "Comma-separated list" : undefined}
      >
        <ConditionValueInput
          id={valueId}
          value={condition.value}
          operator={condition.operator}
          onCommit={(value) => onChangeCondition(index, { value })}
        />
      </Field>

      <div className="condition-row__mandatory">
        <CheckboxPill
          checked={condition.is_mandatory}
          name={mandatoryName}
          onChange={(checked) => onChangeCondition(index, { is_mandatory: checked })}
        >
          Mandatory
        </CheckboxPill>
      </div>

      <Field htmlFor={originalId} label="Source text">
        <input
          id={originalId}
          className="input"
          value={condition.original_text}
          onChange={(event) => onChangeCondition(index, { original_text: event.target.value })}
          placeholder="No quoted source"
        />
      </Field>

      <IconButton
        label={`Remove ${label} condition`}
        icon={<X size={14} />}
        onClick={() => onRemoveCondition(index)}
      />
    </div>
  );
}

type ConditionValueInputProps = {
  id: string;
  value: unknown;
  operator: string;
  onCommit: (value: ConditionValue) => void;
};

function ConditionValueInput({ id, value, operator, onCommit }: ConditionValueInputProps) {
  const source = conditionValueToInputString(value, operator);
  const [draft, setDraft] = useState(source);
  const listMode = isListOperator(operator);

  // Keep the local draft in sync when the value or operator changes externally.
  useEffect(() => {
    setDraft(source);
  }, [source, operator]);

  const commit = () => {
    onCommit(parseConditionValue(draft, operator, value));
  };

  return (
    <input
      id={id}
      className="input"
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
        }
      }}
      placeholder={listMode ? (operator === "between" ? "min, max" : "comma, separated") : ""}
      aria-label={listMode ? "Value (comma-separated)" : "Value"}
    />
  );
}

type SkillsEditorProps = {
  idPrefix: string;
  title: string;
  skills: string[];
  onChange: (skills: string[]) => void;
};

function SkillsEditor({ idPrefix, title, skills, onChange }: SkillsEditorProps) {
  const [draft, setDraft] = useState("");
  const addId = `${idPrefix}-add`;

  function updateSkill(index: number, next: string) {
    onChange(skills.map((skill, skillIndex) => (skillIndex === index ? next : skill)));
  }

  function removeSkill(index: number) {
    onChange(skills.filter((_, skillIndex) => skillIndex !== index));
  }

  function addSkill() {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onChange([...skills, trimmed]);
    setDraft("");
  }

  return (
    <div className="skills-editor">
      <h5 className="conditions-panel__subtitle">{title}</h5>

      {skills.length > 0 ? (
        <ul className="skill-inline-list skill-inline-list--editable">
          {skills.map((skill, index) => {
            const itemId = `${idPrefix}-item-${index}`;
            return (
              <li key={`${idPrefix}-${index}`}>
                <label className="sr-only" htmlFor={itemId}>
                  {title} {index + 1}
                </label>
                <input
                  id={itemId}
                  className="input"
                  value={skill}
                  onChange={(event) => updateSkill(index, event.target.value)}
                />
                <IconButton
                  label={`Remove ${title.toLowerCase()} entry ${index + 1}`}
                  icon={<X size={13} />}
                  onClick={() => removeSkill(index)}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted-note">None extracted.</p>
      )}

      <div className="skill-add">
        <label className="sr-only" htmlFor={addId}>
          Add {title.toLowerCase()}
        </label>
        <input
          id={addId}
          className="input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              addSkill();
            }
          }}
          placeholder={`Add ${title.toLowerCase()}…`}
        />
        <Button
          variant="secondary"
          size="sm"
          icon={<Plus size={13} />}
          onClick={addSkill}
          disabled={!draft.trim()}
        >
          Add
        </Button>
      </div>
    </div>
  );
}
