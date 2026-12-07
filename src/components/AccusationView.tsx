import { useEffect, useState } from 'react';
import { m } from 'framer-motion';
import { AlertTriangle, ArrowLeft, Gavel, Lock } from 'lucide-react';
import { useMotionPreference } from '../context/useMotionPreference';
import { useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audioEngine';
import { formatForensicDate } from '../utils/formatDate';
import { ClueIcon } from './ClueIcon';
import { SuspectAvatar } from './SuspectAvatar';
import { TactileButton } from './ui/TactileButton';

export function AccusationView() {
  const activeCase = useGameStore((s) => s.activeCase);
  const unlockedClueIds = useGameStore((s) => s.unlockedClueIds);
  const suspectStress = useGameStore((s) => s.suspectStress);
  const brokenSuspectIds = useGameStore((s) => s.brokenSuspectIds);
  const submitAccusation = useGameStore((s) => s.submitAccusation);
  const setPhase = useGameStore((s) => s.setPhase);
  const { reducedMotion } = useMotionPreference();

  const [selectedCulpritId, setSelectedCulpritId] = useState<string | null>(
    null
  );
  const [selectedClueId, setSelectedClueId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    audioEngine.setAmbience('none');
  }, []);

  const unlockedClues = activeCase.clues.filter((clue) =>
    unlockedClueIds.includes(clue.id)
  );
  const lockedCount = activeCase.clues.length - unlockedClues.length;

  const handleSubmit = () => {
    if (!selectedCulpritId && !selectedClueId) {
      setValidationError(
        'Select one primary culprit and one smoking-gun exhibit before submitting.'
      );
      return;
    }
    if (!selectedCulpritId) {
      setValidationError('Select one suspect to indict as primary culprit.');
      return;
    }
    if (!selectedClueId) {
      setValidationError(
        'Select one smoking-gun exhibit from your unlocked evidence.'
      );
      return;
    }

    setValidationError(null);
    submitAccusation(selectedCulpritId, selectedClueId);
  };

  const selectedSuspect = activeCase.suspects.find(
    (s) => s.id === selectedCulpritId
  );
  const selectedClue = unlockedClues.find((c) => c.id === selectedClueId);

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-ink">
      <header className="flex flex-wrap items-stretch justify-between border-b border-border bg-surface">
        <div className="flex items-center gap-3 px-6 py-3 text-xs">
          <span className="font-semibold text-crimson-ink">DOJ Tribunal</span>
          <span className="text-border-strong">·</span>
          <span className="text-ink-secondary">Final indictment</span>
        </div>

        <button
          type="button"
          onClick={() => {
            audioEngine.playUiTick();
            setPhase('interrogation');
          }}
          className="inline-flex cursor-pointer items-center gap-2 rounded-none border-l border-border bg-well px-5 py-3 text-xs font-medium text-ink transition-colors hover:bg-ink hover:text-canvas focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-hidden"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to interrogation</span>
        </button>
      </header>

      <div className="border-b border-border bg-canvas px-6 py-8 sm:px-10">
        <h1 className="font-display text-4xl leading-none font-semibold tracking-tight text-ink sm:text-5xl">
          Final accusation
        </h1>
        <p className="mt-3 text-sm text-ink-secondary">
          {activeCase.title} — designate one primary culprit and bind one
          smoking-gun exhibit to the record.
        </p>
      </div>

      <m.div
        initial={{ opacity: reducedMotion ? 1 : 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: reducedMotion ? 0 : 0.18 }}
        className="grid flex-1 grid-cols-1 divide-y divide-border lg:grid-cols-2 lg:divide-x lg:divide-y-0"
      >
        <section className="flex flex-col bg-surface">
          <div className="flex items-center justify-between border-b border-border bg-well px-6 py-3 text-xs">
            <h2 className="font-semibold text-ink">
              1. Select primary culprit
            </h2>
            <span className="font-mono text-ink-muted tabular-nums">
              {activeCase.suspects.length} suspects
            </span>
          </div>

          <div className="flex-1 divide-y divide-border">
            {activeCase.suspects.map((suspect) => {
              const isSelected = selectedCulpritId === suspect.id;
              const stress =
                suspectStress[suspect.id] ?? suspect.initialStress;
              const isBroken = brokenSuspectIds.includes(suspect.id);

              return (
                <button
                  key={suspect.id}
                  type="button"
                  onClick={() => {
                    audioEngine.playUiTick();
                    setSelectedCulpritId(suspect.id);
                    setValidationError(null);
                  }}
                  aria-pressed={isSelected}
                  className={`flex w-full cursor-pointer items-start gap-4 rounded-none p-5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-crimson focus-visible:outline-hidden focus-visible:ring-inset ${
                    isSelected
                      ? 'border-l-4 border-l-crimson bg-crimson/12'
                      : 'border-l-4 border-l-transparent bg-surface hover:bg-surface-raised'
                  }`}
                >
                  <SuspectAvatar
                    suspect={suspect}
                    size="sm"
                    stress={stress}
                    isBroken={isBroken}
                    isSelected={isSelected}
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-lg font-semibold text-ink">
                        {suspect.name}
                      </span>
                      <div className="flex items-center gap-2 text-xs">
                        {isBroken && (
                          <span className="font-semibold text-crimson-ink">
                            Broken
                          </span>
                        )}
                        <span className="font-mono text-ink-secondary tabular-nums">
                          {stress}% stress
                        </span>
                        {isSelected && (
                          <span className="font-semibold text-crimson-ink">
                            Selected
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-xs font-medium text-tungsten">
                      {suspect.role}
                    </div>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      {suspect.alibi}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col bg-surface">
          <div className="flex items-center justify-between border-b border-border bg-well px-6 py-3 text-xs">
            <h2 className="font-semibold text-ink">
              2. Select smoking-gun exhibit
            </h2>
            <span className="font-mono text-ink-muted tabular-nums">
              {unlockedClues.length} unlocked
            </span>
          </div>

          <div className="flex-1 divide-y divide-border overflow-y-auto">
            {unlockedClues.map((clue) => {
              const isSelected = selectedClueId === clue.id;

              return (
                <button
                  key={clue.id}
                  type="button"
                  onClick={() => {
                    audioEngine.playPaperFlip();
                    setSelectedClueId(clue.id);
                    setValidationError(null);
                  }}
                  aria-pressed={isSelected}
                  className={`w-full cursor-pointer rounded-none p-5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-tungsten focus-visible:outline-hidden focus-visible:ring-inset ${
                    isSelected
                      ? 'border-l-4 border-l-tungsten bg-tungsten/12'
                      : 'border-l-4 border-l-transparent bg-surface hover:bg-surface-raised'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`mt-0.5 ${
                          isSelected ? 'text-tungsten' : 'text-ink-secondary'
                        }`}
                      >
                        <ClueIcon category={clue.category} className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-ink">
                          {clue.title}
                        </div>
                        <div className="mt-0.5 text-xs text-ink-muted">
                          {clue.source} · {formatForensicDate(clue.date)}
                        </div>
                      </div>
                    </div>

                    {isSelected && (
                      <span className="shrink-0 text-xs font-semibold text-tungsten">
                        Selected
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                    {clue.summary}
                  </p>
                </button>
              );
            })}

            {lockedCount > 0 && (
              <div className="flex items-center gap-3 bg-well p-5 text-xs text-ink-muted">
                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {lockedCount} sealed file{lockedCount > 1 ? 's' : ''} remain
                  locked — return to interrogation to uncover stronger proof.
                </span>
              </div>
            )}
          </div>
        </section>
      </m.div>

      <footer className="flex flex-col items-stretch justify-between border-t border-border bg-well sm:flex-row">
        <div className="flex flex-1 items-center px-6 py-4 text-xs">
          {validationError ? (
            <div
              role="status"
              className="flex items-center gap-2 font-semibold text-crimson-ink"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{validationError}</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-secondary">
              <span>
                Culprit:{' '}
                <strong className="text-ink">
                  {selectedSuspect?.name ?? 'None selected'}
                </strong>
              </span>
              <span className="text-border-strong">·</span>
              <span>
                Exhibit:{' '}
                <strong className="text-tungsten">
                  {selectedClue?.title ?? 'None selected'}
                </strong>
              </span>
            </div>
          )}
        </div>

        <TactileButton
          variant="danger"
          onClick={handleSubmit}
          className="inline-flex items-center justify-center gap-2.5 border-t border-r-0 border-b-0 border-l-0 border-border px-8 py-5 text-sm sm:border-t-0 sm:border-l"
        >
          <Gavel className="h-4 w-4" aria-hidden="true" />
          <span>Submit verdict</span>
        </TactileButton>
      </footer>
    </div>
  );
}
