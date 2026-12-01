import { useCallback, useEffect } from "react";
import { Edit3, History, X } from "lucide-react";

import { AnalyzeBar } from "./components/AnalyzeBar";
import { InternshipList } from "./components/internships/InternshipList";
import { Hero } from "./components/layout/Hero";
import { SectionHeading } from "./components/layout/SectionHeading";
import { SiteFooter } from "./components/layout/SiteFooter";
import { SiteHeader } from "./components/layout/SiteHeader";
import { SkipLink } from "./components/layout/SkipLink";
import { ProfileEditor } from "./components/profile/ProfileEditor";
import { ProfileSnapshot } from "./components/profile/ProfileSnapshot";
import { ResumeSourceCard } from "./components/profile/ResumeSourceCard";
import { ComparisonDialog } from "./components/results/ComparisonDialog";
import { ResultsSection } from "./components/results/ResultsSection";
import { Alert } from "./components/ui/Alert";
import { Button } from "./components/ui/Button";
import { IconButton } from "./components/ui/IconButton";
import { useWorkspace } from "./hooks/useWorkspace";

export default function App() {
  const workspace = useWorkspace();

  const focusResume = useCallback(() => {
    const input = document.getElementById("resume-text") as HTMLTextAreaElement | null;
    if (!input) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    input.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    input.focus({ preventScroll: true });
  }, []);

  const focusResults = useCallback(() => {
    const node = document.getElementById("results");
    if (!node) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    node.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (workspace.resultsFocusToken === 0) return;
    focusResults();
  }, [workspace.resultsFocusToken, focusResults]);

  useEffect(() => {
    // Only warn when there is work that could not be saved to this device.
    if (!workspace.persistenceWarning) return;
    const hasWork =
      workspace.resumeText.trim().length > 0 ||
      workspace.profile.skills.length > 0 ||
      workspace.profile.education.some((item) => item.degree.trim().length > 0) ||
      workspace.internships.some((item) => item.title.trim().length > 0 || item.description.trim().length > 0) ||
      workspace.analysisResult !== null;
    if (!hasWork) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [
    workspace.persistenceWarning,
    workspace.resumeText,
    workspace.profile,
    workspace.internships,
    workspace.analysisResult,
  ]);

  return (
    <div id="top">
      <SkipLink />
      <SiteHeader
        onReset={workspace.resetWorkspace}
        onAnalyze={() => {
          void workspace.analyze();
        }}
        onViewResults={focusResults}
        canAnalyze={workspace.isReadyToAnalyze}
        analyzing={workspace.analyzing || workspace.reanalyzing}
        resultCount={workspace.analysisResult?.matches.length ?? 0}
      />

      <main id="main" className="page">
        {workspace.restoredNoticeCount !== null ? (
          <div className="restore-banner">
            <div className="shell restore-banner__inner">
              <p className="restore-banner__text">
                <History size={15} aria-hidden="true" />
                <span>
                  {workspace.restoredNoticeCount > 0
                    ? `Restored your last saved analysis — ${workspace.restoredNoticeCount} posting${
                        workspace.restoredNoticeCount === 1 ? "" : "s"
                      }.`
                    : "Restored your last saved analysis."}
                </span>
              </p>
              <div className="restore-banner__actions">
                <Button variant="ghost" size="sm" onClick={focusResults}>
                  View results
                </Button>
                <IconButton
                  label="Dismiss restored-analysis notice"
                  icon={<X size={15} />}
                  onClick={workspace.dismissRestoredNotice}
                />
              </div>
            </div>
          </div>
        ) : null}

        <Hero
          onStart={focusResume}
          hasProfile={
            workspace.resumeText.trim().length > 0 || workspace.profile.skills.length > 0
          }
        />

        {workspace.persistenceWarning ? (
          <div className="shell">
            <Alert tone="warn" title="Progress not saved" className="workspace-alert">
              {workspace.persistenceWarning}
            </Alert>
          </div>
        ) : null}

        <div className="shell">
          <section className="workspace-section" aria-labelledby="profile-heading">
            <SectionHeading
              id="profile-heading"
              index="01"
              title="Your profile & constraints"
              description="Upload or paste a resume, then audit the facts and preferences every decision will use."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Edit3 size={14} />}
                  onClick={() => workspace.setProfileEditorOpen(!workspace.profileEditorOpen)}
                  aria-expanded={workspace.profileEditorOpen}
                  aria-controls="profile-editor"
                >
                  {workspace.profileEditorOpen ? "Close profile editor" : "Review & edit profile"}
                </Button>
              }
            />

            <div className="profile-grid">
              <ResumeSourceCard
                resumeText={workspace.resumeText}
                fileName={workspace.fileName}
                fileSize={workspace.fileSize}
                resumeBusy={workspace.resumeBusy}
                parsingText={workspace.parsingText}
                resumeError={workspace.resumeError}
                parseNotice={workspace.parseNotice}
                onUpload={(file) => {
                  void workspace.uploadResume(file);
                }}
                onTextChange={workspace.updateResumeText}
              />
              <ProfileSnapshot
                profile={workspace.profile}
                editorOpen={workspace.profileEditorOpen}
                onToggleEditor={() => workspace.setProfileEditorOpen(!workspace.profileEditorOpen)}
              />
            </div>

            <ProfileEditor
              open={workspace.profileEditorOpen}
              profile={workspace.profile}
              newSkillInput={workspace.newSkillInput}
              onEducationChange={workspace.updateEducation}
              onPreferencesChange={workspace.updatePreferences}
              onNewSkillChange={workspace.setNewSkillInput}
              onAddSkill={workspace.addCustomSkill}
              onRemoveSkill={workspace.removeSkill}
            />
          </section>

          <section className="workspace-section" aria-labelledby="roles-heading">
            <SectionHeading
              id="roles-heading"
              index="02"
              title="Internship opportunities"
              description="Paste each posting. Auto-extraction turns prose into auditable conditions and skills."
              action={<span className="section-note mono">UP TO 20 POSTINGS</span>}
            />

            <InternshipList
              internships={workspace.internships}
              extractingIds={workspace.extractingIds}
              extractionMeta={workspace.extractionMeta}
              extractionErrors={workspace.extractionErrors}
              editingId={workspace.editingInternshipId}
              onFieldChange={workspace.updateInternshipField}
              onExtract={(id) => {
                void workspace.extractInternshipCriteria(id);
              }}
              onRemove={workspace.removeInternship}
              onToggleEditor={workspace.toggleInternshipEditor}
              onAdd={workspace.addInternship}
              onFileExtract={workspace.applyInternshipExtraction}
            />
            {workspace.removedInternship ? (
              <Alert tone="info" title="Removed posting" className="workspace-alert">
                <span>
                  Removed “{workspace.removedInternship.item.title.trim() || "untitled role"}”.{" "}
                </span>
                <Button variant="ghost" size="sm" onClick={workspace.undoRemoveInternship}>
                  Undo
                </Button>
              </Alert>
            ) : null}
          </section>

          {workspace.error ? (
            <Alert tone="fail" title="Analysis issue" className="workspace-alert">
              {workspace.error}
            </Alert>
          ) : null}

          <AnalyzeBar
            ready={workspace.isReadyToAnalyze}
            analyzing={workspace.analyzing}
            blockedReason={workspace.analyzeBlockedReason}
            statusMessage={workspace.statusMessage}
            educationMissing={workspace.educationMissing}
            resultCount={workspace.analysisResult?.matches.length ?? 0}
            onAnalyze={() => {
              void workspace.analyze();
            }}
            onViewResults={focusResults}
          />
        </div>

        {workspace.analysisResult ? (
          <div className="shell">
            <ResultsSection
              result={workspace.analysisResult}
              internships={workspace.internships}
              activeTab={workspace.activeTab}
              filteredMatches={workspace.filteredMatches}
              counts={workspace.tabCounts}
              expandedCards={workspace.expandedCards}
              correcting={workspace.reanalyzing || workspace.analyzing}
              onTabChange={workspace.setActiveTab}
              onToggleCard={workspace.toggleExpandCard}
              onCorrect={workspace.correctSkill}
              onOpenComparison={workspace.openComparison}
              stale={workspace.analysisStale}
              onReRun={() => { void workspace.analyze(); }}
            />
          </div>
        ) : null}
      </main>

      <SiteFooter />

      {workspace.analysisResult ? (
        <ComparisonDialog
          open={workspace.showComparison}
          result={workspace.analysisResult}
          internships={workspace.internships}
          onClose={workspace.closeComparison}
        />
      ) : null}
    </div>
  );
}
