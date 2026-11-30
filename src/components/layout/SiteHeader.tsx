import { Button } from "../ui/Button";

type SiteHeaderProps = {
  onLoadDemo: () => void;
  onReset: () => void;
};

export function SiteHeader({ onLoadDemo, onReset }: SiteHeaderProps) {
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
            <Button
              variant="secondary"
              size="sm"
              onClick={onLoadDemo}
              aria-describedby="demo-synthetic-note"
            >
              Load demo case
            </Button>
            <Button variant="ghost" size="sm" onClick={onReset}>
              Reset
            </Button>
          </div>
          <p id="demo-synthetic-note" className="site-header__note">
            Demo data is synthetic.
          </p>
        </div>
      </div>
    </header>
  );
}
