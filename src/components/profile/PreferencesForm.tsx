import { useEffect, useState } from "react";

import { CheckboxPill } from "../ui/CheckboxPill";
import { Field } from "../ui/Field";
import type { StudentPreferences, WorkMode } from "../../types";

const WORK_MODES: Array<{ value: WorkMode; label: string }> = [
  { value: "remote", label: "Remote" },
  { value: "hybrid", label: "Hybrid" },
  { value: "on-site", label: "On-site" },
];

const STIPEND_PERIODS = [
  { value: "monthly", label: "Monthly" },
  { value: "weekly", label: "Weekly" },
  { value: "total", label: "Total" },
  { value: "hourly", label: "Hourly" },
];

type PreferencesFormProps = {
  preferences: StudentPreferences;
  onChange: (patch: Partial<StudentPreferences>) => void;
};

function parseLocations(input: string): string[] {
  return input
    .split(",")
    .map((token) => token.trim())
    .filter((token) => token !== "");
}

type CommaSeparatedFieldProps = {
  id: string;
  label: string;
  value: string[];
  placeholder?: string;
  onChange: (value: string[]) => void;
};

function CommaSeparatedField({
  id,
  label,
  value,
  placeholder,
  onChange,
}: CommaSeparatedFieldProps) {
  const [draft, setDraft] = useState(() => value.join(", "));

  // Re-sync only when the parsed draft no longer matches an external update.
  // This preserves commas and trailing spaces while the user is typing.
  useEffect(() => {
    const draftItems = parseLocations(draft);
    const isInSync =
      draftItems.length === value.length &&
      draftItems.every((item, index) => item === value[index]);
    if (!isInSync) setDraft(value.join(", "));
  }, [value]);

  return (
    <Field htmlFor={id} label={label} className="field--wide">
      <input
        id={id}
        className="input"
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          onChange(parseLocations(event.target.value));
        }}
        placeholder={placeholder}
      />
    </Field>
  );
}

export function PreferencesForm({ preferences, onChange }: PreferencesFormProps) {
  const toggleMode = (mode: WorkMode, checked: boolean) => {
    const current = preferences.preferred_work_modes;
    const next = checked ? [...current, mode] : current.filter((item) => item !== mode);
    onChange({ preferred_work_modes: next });
  };

  const unpaidValue =
    preferences.unpaid_acceptable === null
      ? "no-preference"
      : preferences.unpaid_acceptable
        ? "unpaid-acceptable"
        : "paid-only";

  const stipendPeriod = preferences.stipend_period || "monthly";

  return (
    <section className="editor-block" aria-labelledby="preferences-title">
      <h4 className="editor-block__title" id="preferences-title">
        Practical preferences
      </h4>
      <p className="editor-block__hint">
        These shape the practical-fit component, not academic eligibility. Leave a field blank
        for no preference.
      </p>

      <fieldset className="fieldset">
        <legend className="fieldset__legend">Acceptable work modes</legend>
        <div className="check-pill-row">
          {WORK_MODES.map((mode) => (
            <CheckboxPill
              key={mode.value}
              name="work-mode"
              checked={preferences.preferred_work_modes.includes(mode.value)}
              onChange={(checked) => toggleMode(mode.value, checked)}
            >
              {mode.label}
            </CheckboxPill>
          ))}
        </div>
      </fieldset>

      <div className="field-grid field-grid--preferences">
        <Field htmlFor="pref-hours" label="Hours / week available">
          <input
            id="pref-hours"
            className="input mono"
            type="number"
            inputMode="numeric"
            min="0"
            max="168"
            value={preferences.available_hours_per_week ?? ""}
            onChange={(event) =>
              onChange({
                available_hours_per_week:
                  event.target.value === "" ? null : Number(event.target.value),
              })
            }
            placeholder="e.g. 40"
          />
        </Field>

        <Field htmlFor="pref-duration" label="Preferred duration (months)">
          <input
            id="pref-duration"
            className="input mono"
            type="number"
            inputMode="numeric"
            min="1"
            value={preferences.preferred_duration_months ?? ""}
            onChange={(event) =>
              onChange({
                preferred_duration_months:
                  event.target.value === "" ? null : Number(event.target.value),
              })
            }
            placeholder="e.g. 3"
          />
        </Field>

        <Field htmlFor="pref-currency" label="Stipend currency">
          <input
            id="pref-currency"
            className="input mono"
            value={preferences.stipend_currency}
            onChange={(event) => onChange({ stipend_currency: event.target.value })}
            placeholder="e.g. USD"
            maxLength={8}
          />
        </Field>

        <Field htmlFor="pref-period" label="Stipend period">
          <select
            id="pref-period"
            className="select"
            value={stipendPeriod}
            onChange={(event) => onChange({ stipend_period: event.target.value })}
          >
            {STIPEND_PERIODS.map((period) => (
              <option key={period.value} value={period.value}>
                {period.label}
              </option>
            ))}
          </select>
        </Field>

        <Field
          htmlFor="pref-stipend"
          label={`Minimum stipend (${preferences.stipend_currency || "USD"} / ${stipendPeriod})`}
        >
          <input
            id="pref-stipend"
            className="input mono"
            type="number"
            inputMode="numeric"
            min="0"
            value={preferences.minimum_stipend ?? ""}
            onChange={(event) =>
              onChange({
                minimum_stipend:
                  event.target.value === "" ? null : Number(event.target.value),
              })
            }
            placeholder="e.g. 1000"
          />
        </Field>

        <Field htmlFor="pref-unpaid" label="Unpaid positions">
          <select
            id="pref-unpaid"
            className="select"
            value={unpaidValue}
            onChange={(event) =>
              onChange({
                unpaid_acceptable:
                  event.target.value === "no-preference"
                    ? null
                    : event.target.value === "unpaid-acceptable",
              })
            }
          >
            <option value="no-preference">No preference</option>
            <option value="unpaid-acceptable">Unpaid is acceptable</option>
            <option value="paid-only">Paid only</option>
          </select>
        </Field>

        <Field htmlFor="pref-earliest-start" label="Earliest start date">
          <input
            id="pref-earliest-start"
            className="input mono"
            type="date"
            value={preferences.earliest_start_date ?? ""}
            onChange={(event) =>
              onChange({ earliest_start_date: event.target.value || null })
            }
          />
        </Field>

        <Field htmlFor="pref-latest-start" label="Latest start date">
          <input
            id="pref-latest-start"
            className="input mono"
            type="date"
            value={preferences.latest_start_date ?? ""}
            onChange={(event) =>
              onChange({ latest_start_date: event.target.value || null })
            }
          />
        </Field>

        <CommaSeparatedField
          id="pref-locations"
          label="Preferred locations"
          value={preferences.preferred_locations}
          placeholder="e.g. Berlin, Remote, Singapore"
          onChange={(preferred_locations) => onChange({ preferred_locations })}
        />
      </div>

      <div className="check-pill-row check-pill-row--loose">
        <CheckboxPill
          name="relocate"
          checked={preferences.willing_to_relocate}
          onChange={(checked) => onChange({ willing_to_relocate: checked })}
        >
          Willing to relocate
        </CheckboxPill>
      </div>
    </section>
  );
}
