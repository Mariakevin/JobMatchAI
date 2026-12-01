import { AlertTriangle, XCircle } from "lucide-react";
import type { ReactNode } from "react";

type VerdictNoticeProps = {
  tone: "warn" | "fail";
  title: string;
  children: ReactNode;
};

/**
 * A verdict is an outcome, not a system failure. This intentionally avoids the
 * error Alert (no role="alert" / .alert--fail) so a NOT_ELIGIBLE result is not
 * announced or styled as an application error.
 */
export function VerdictNotice({ tone, title, children }: VerdictNoticeProps) {
  const Icon = tone === "fail" ? XCircle : AlertTriangle;

  return (
    <div className={`verdict-note verdict-note--${tone}`} data-verdict={tone}>
      <span className="verdict-note__icon" aria-hidden="true">
        <Icon size={16} />
      </span>
      <div className="verdict-note__body">
        <strong className="verdict-note__title">{title}</strong>
        <div className="verdict-note__text">{children}</div>
      </div>
    </div>
  );
}
