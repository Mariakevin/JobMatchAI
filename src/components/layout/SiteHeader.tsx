import { Button } from "../ui/Button";
import { Spinner } from "../ui/Spinner";

type SiteHeaderProps = {
  onReset: () => void;
  onAnalyze: () => void;
  onViewResults: () => void;
  canAnalyze: boolean;
  analyzing: boolean;
  resultCount: number;
};

export function SiteHeader({
  onReset,
  onAnalyze,
  onViewResults,
  canAnalyze,
  analyzing,
  resultCount,
}: SiteHeaderProps) {
  return (
    <header className="site-header" id="top">
      <div className="shell site-header__inner">
        <a className="brand" href="#top" aria-label="JobMatch AI home">
          <span className="brand__mark" aria-hidden="true">
            JM
          </span>
          <span className="brand__word">
            jobmatch<span className="brand__period">.</span>ai
          </span>
        </a>
        <div className="site-header__right">
          <p className="site-header__meta">
            <span className="site-header__dot" aria-hidden="true" />
            <span className="mono">DETERMINISTIC · EVIDENCE-BACKED</span>
          </p>
          <div className="site-header__actions">
            {analyzing ? (
              <Button variant="primary" size="sm" disabled aria-busy="true">
                <Spinner size={13} /> Analyzing…
              </Button>
            ) : resultCount > 0 ? (
              <Button variant="ghost" size="sm" onClick={onViewResults}>
                View {resultCount} {resultCount === 1 ? "result" : "results"}
              </Button>
            ) : canAnalyze ? (
              <Button variant="primary" size="sm" onClick={onAnalyze}>
                Analyze
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" onClick={onReset}>
              Reset
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
