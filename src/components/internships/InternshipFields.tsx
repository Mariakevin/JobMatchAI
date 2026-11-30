import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { RefreshCw, Upload } from "lucide-react";

import { Button } from "../ui/Button";
import { Field } from "../ui/Field";
import { Spinner } from "../ui/Spinner";
import { extractInternshipFile, getErrorMessage, isAbortError } from "../../lib/api";
import type { InternshipDetail } from "../../types";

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
};

const POSTING_ACCEPT = ".txt,.pdf,.docx";

export function InternshipFields({
  internship,
  extracting,
  extractionError,
  onFieldChange,
  onExtract,
  onFileExtract,
}: InternshipFieldsProps) {
  const prefix = `role-${internship.id}`;
  const descriptionId = `${prefix}-description`;
  const sourceUrlId = `${prefix}-source-url`;
  const postingFileId = `${prefix}-posting-file`;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadAbort = useRef<AbortController | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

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
        <Field htmlFor={`${prefix}-title`} label="Role title" required>
          <input
            id={`${prefix}-title`}
            className="input"
            value={internship.title}
            onChange={(event) => onFieldChange(internship.id, "title", event.target.value)}
            placeholder="e.g. Backend Software Engineer Intern"
            required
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

      <Field
        htmlFor={postingFileId}
        label="Posting file"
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
            className="internship-upload__input"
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
        help="Editing the description clears extracted criteria so matching never runs on stale data."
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
          rows={4}
          required
          aria-describedby={`${descriptionId}-help${extractionError ? ` ${descriptionId}-error` : ""}`}
          aria-invalid={extractionError ? true : undefined}
        />
      </Field>
    </div>
  );
}
