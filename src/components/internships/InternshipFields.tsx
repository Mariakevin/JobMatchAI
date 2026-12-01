import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { ChevronDown, RefreshCw, Upload } from "lucide-react";

import { Button } from "../ui/Button";
import { CheckboxPill } from "../ui/CheckboxPill";
import { Field } from "../ui/Field";
import { Spinner } from "../ui/Spinner";
import { extractInternshipFile, getErrorMessage, isAbortError } from "../../lib/api";
import type { InternshipDetail, WorkMode } from "../../types";

type InternshipFieldsProps = {
  internship: InternshipDetail;
  extracting: boolean;
  extractionError: string;
  onFieldChange: (
    id: string,
    field: keyof InternshipDetail,
    value: InternshipDetail[keyof InternshipDetail],
  ) => void;
  onExtract: (id: string) => void;
  onFileExtract?: (id: string, internship: InternshipDetail) => void;
  children?: ReactNode;
};

const POSTING_ACCEPT = ".txt,.pdf,.docx";
const CURRENCIES = ["USD", "EUR", "GBP", "INR", "SGD"];
const STIPEND_PERIODS = ["monthly", "hourly", "yearly"];

function parseNonNegative(raw: string, integer = false, max?: number): number | null {
  if (raw.trim() === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  let value = Math.max(0, n);
  if (integer) value = Math.floor(value);
  if (max !== undefined) value = Math.min(max, value);
  return value;
}

function parseDurationMonths(raw: string): number | null {
  return parseNonNegative(raw, true);
}

function parseWeeklyHours(raw: string): number | null {
  return parseNonNegative(raw, false, 168);
}

function parseStipendAmount(raw: string): number | null {
  return parseNonNegative(raw);
}

export function InternshipFields({
  internship,
  extracting,
  extractionError,
  onFieldChange,
  onExtract,
  onFileExtract,
  children,
}: InternshipFieldsProps) {
  const prefix = `role-${internship.id}`;
  const descriptionId = `${prefix}-description`;
  const sourceUrlId = `${prefix}-source-url`;
  const postingFileId = `${prefix}-posting-file`;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadAbort = useRef<AbortController | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const currency = internship.stipend_currency || "USD";
  const stipendPeriod = internship.stipend_period || "monthly";
  const currencyOptions = CURRENCIES.includes(currency)
    ? CURRENCIES
    : [...CURRENCIES, currency];
  const periodOptions = STIPEND_PERIODS.includes(stipendPeriod)
    ? STIPEND_PERIODS
    : [...STIPEND_PERIODS, stipendPeriod];

  const filledTermCount = [
    internship.start_date,
    internship.work_mode !== "any" ? internship.work_mode : "",
    internship.location,
    internship.duration_months,
    internship.weekly_hours,
    internship.stipend_amount,
    internship.is_unpaid ? "unpaid" : "",
  ].filter(Boolean).length;

  useEffect(() => {
    return () => {
      uploadAbort.current?.abort();
      uploadAbort.current = null;
    };
  }, []);

  async function handlePostingFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset so selecting the same file again re-triggers onChange.
    event.target.value = "";
    if (!file) return;
    if (!onFileExtract) {
      setUploadError("Posting file upload is not available in this view.");
      return;
    }

    uploadAbort.current?.abort();
    const controller = new AbortController();
    uploadAbort.current = controller;

    setUploading(true);
    setUploadError("");

    try {
      const data = await extractInternshipFile(
        file,
        internship.title.trim() || undefined,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      onFileExtract(internship.id, data.internship);
    } catch (err) {
      if (isAbortError(err)) return;
      setUploadError(getErrorMessage(err));
    } finally {
      if (uploadAbort.current === controller) {
        uploadAbort.current = null;
        setUploading(false);
      }
    }
  }

  return (
    <div className="role-card__fields">
      <div className="field-row">
        <Field
          htmlFor={`${prefix}-title`}
          label="Role title"
          help="Optional — a job description is enough to analyze."
        >
          <input
            id={`${prefix}-title`}
            className="input"
            value={internship.title}
            onChange={(event) => onFieldChange(internship.id, "title", event.target.value)}
            placeholder="e.g. Backend Software Engineer Intern"
          />
        </Field>
        <Field htmlFor={`${prefix}-company`} label="Company / organization">
          <input
            id={`${prefix}-company`}
            className="input"
            value={internship.company}
            onChange={(event) => onFieldChange(internship.id, "company", event.target.value)}
            placeholder="e.g. Google, Datadog, Studio Labs"
          />
        </Field>
      </div>

      <Field
        htmlFor={descriptionId}
        label="Job description"
        required
        action={
          <Button
            variant="secondary"
            size="sm"
            icon={extracting ? <Spinner size={13} /> : <RefreshCw size={13} />}
            onClick={() => onExtract(internship.id)}
            disabled={extracting || !internship.description.trim()}
          >
            {extracting ? "Extracting…" : "Auto-extract criteria"}
          </Button>
        }
        help="Paste the posting first. Editing this text clears extracted criteria so matching never runs on stale data."
        error={extractionError || undefined}
      >
        <textarea
          id={descriptionId}
          className="textarea"
          value={internship.description}
          onChange={(event) =>
            onFieldChange(internship.id, "description", event.target.value)
          }
          placeholder="Paste the role description: eligibility conditions (degree, GPA, semester), required skills, stipend, work mode, duration…"
          rows={5}
          required
          aria-describedby={`${descriptionId}-help${extractionError ? ` ${descriptionId}-error` : ""}`}
          aria-invalid={extractionError ? true : undefined}
        />
      </Field>

      <Field
        htmlFor={postingFileId}
        label="Or upload the posting"
        help="PDF, DOCX, or UTF-8 TXT · 5 MB maximum. Extracted details are merged in; your title, company, description, and source URL are preserved."
        error={uploadError || undefined}
      >
        <div
          className="internship-upload"
          aria-busy={uploading}
          data-uploading={uploading ? "uploading" : "idle"}
        >
          <input
            id={postingFileId}
            ref={fileInputRef}
            className="internship-upload__input sr-only"
            type="file"
            accept={POSTING_ACCEPT}
            disabled={uploading}
            onChange={(event) => {
              void handlePostingFile(event);
            }}
            aria-describedby={`${postingFileId}-help${uploadError ? ` ${postingFileId}-error` : ""}`}
            aria-invalid={uploadError ? true : undefined}
          />
          <Button
            variant="secondary"
            size="sm"
            icon={uploading ? <Spinner size={13} /> : <Upload size={13} />}
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            aria-busy={uploading}
          >
            Upload posting
          </Button>
          {uploading ? (
            <span className="field__inline-status mono" role="status">
              <Spinner size={12} /> UPLOADING
            </span>
          ) : null}
        </div>
      </Field>

      {children}

      <Field
        htmlFor={sourceUrlId}
        label="Source URL"
        help="Optional. Link to the original posting. No data is fetched from it."
      >
        <input
          id={sourceUrlId}
          className="input"
          type="url"
          value={internship.source_url ?? ""}
          onChange={(event) => onFieldChange(internship.id, "source_url", event.target.value)}
          placeholder="https://example.com/careers/role"
          aria-describedby={`${sourceUrlId}-help`}
        />
      </Field>

      <details className="posting-terms">
        <summary className="posting-terms__summary">
          <span className="posting-terms__title">Posting terms</span>
          <span className="posting-terms__meta mono">
            {filledTermCount > 0 ? `${filledTermCount} SET · OPTIONAL` : "OPTIONAL"}
          </span>
          <ChevronDown className="posting-terms__chevron" size={16} aria-hidden="true" />
        </summary>
        <fieldset className="fieldset posting-terms__body">
          <legend className="sr-only">Posting terms</legend>
          <div className="field-grid">
            <Field htmlFor={`${prefix}-start-date`} label="Start date">
              <input
                id={`${prefix}-start-date`}
                className="input mono"
                type="date"
                value={internship.start_date ?? ""}
                onChange={(event) =>
                  onFieldChange(
                    internship.id,
                    "start_date",
                    event.target.value === "" ? null : event.target.value,
                  )
                }
              />
            </Field>

            <div className="field-row">
              <Field htmlFor={`${prefix}-work-mode`} label="Work mode">
                <select
                  id={`${prefix}-work-mode`}
                  className="select"
                  value={internship.work_mode}
                  onChange={(event) =>
                    onFieldChange(internship.id, "work_mode", event.target.value as WorkMode)
                  }
                >
                  <option value="any">Any</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="on-site">On-site</option>
                </select>
              </Field>

              <Field htmlFor={`${prefix}-location`} label="Location">
                <input
                  id={`${prefix}-location`}
                  className="input"
                  value={internship.location}
                  onChange={(event) =>
                    onFieldChange(internship.id, "location", event.target.value)
                  }
                  placeholder="Not extracted — enter location"
                />
              </Field>
            </div>

            <div className="field-row">
              <Field htmlFor={`${prefix}-duration`} label="Duration (months)">
                <input
                  id={`${prefix}-duration`}
                  className="input mono"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="1"
                  value={internship.duration_months ?? ""}
                  onChange={(event) =>
                    onFieldChange(
                      internship.id,
                      "duration_months",
                      parseDurationMonths(event.target.value),
                    )
                  }
                  placeholder="e.g. 3"
                />
              </Field>

              <Field htmlFor={`${prefix}-hours`} label="Weekly hours">
                <input
                  id={`${prefix}-hours`}
                  className="input mono"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="168"
                  value={internship.weekly_hours ?? ""}
                  onChange={(event) =>
                    onFieldChange(
                      internship.id,
                      "weekly_hours",
                      parseWeeklyHours(event.target.value),
                    )
                  }
                  placeholder="e.g. 40"
                />
              </Field>
            </div>

            <div className="field-grid field-grid--education">
              <Field htmlFor={`${prefix}-stipend`} label="Stipend amount">
                <input
                  id={`${prefix}-stipend`}
                  className="input mono"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={internship.stipend_amount ?? ""}
                  onChange={(event) =>
                    onFieldChange(
                      internship.id,
                      "stipend_amount",
                      parseStipendAmount(event.target.value),
                    )
                  }
                  placeholder="e.g. 1000"
                />
              </Field>

              <Field htmlFor={`${prefix}-currency`} label="Currency">
                <select
                  id={`${prefix}-currency`}
                  className="select mono"
                  value={currency}
                  onChange={(event) =>
                    onFieldChange(internship.id, "stipend_currency", event.target.value)
                  }
                >
                  {currencyOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </Field>

              <Field htmlFor={`${prefix}-period`} label="Stipend period">
                <select
                  id={`${prefix}-period`}
                  className="select"
                  value={stipendPeriod}
                  onChange={(event) =>
                    onFieldChange(internship.id, "stipend_period", event.target.value)
                  }
                >
                  {periodOptions.map((option) => (
                    <option key={option} value={option}>
                      {option.charAt(0).toUpperCase() + option.slice(1)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="check-pill-row">
              <CheckboxPill
                name={`${prefix}-unpaid`}
                checked={internship.is_unpaid}
                onChange={(checked) => onFieldChange(internship.id, "is_unpaid", checked)}
              >
                Unpaid internship
              </CheckboxPill>
            </div>

            <p className="field__help">
              Extracted terms are editable. Empty means the posting did not state it.
            </p>
          </div>
        </fieldset>
      </details>
    </div>
  );
}
