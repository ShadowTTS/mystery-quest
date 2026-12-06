import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Gavel,
  Lock
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { ClueIcon } from './ClueIcon';
import { SuspectAvatar } from './SuspectAvatar';

export function AccusationView() {
  const activeCase = useGameStore((s) => s.activeCase);
  const unlockedClueIds = useGameStore((s) => s.unlockedClueIds);
  const suspectStress = useGameStore((s) => s.suspectStress);
  const brokenSuspectIds = useGameStore((s) => s.brokenSuspectIds);
  const submitAccusation = useGameStore((s) => s.submitAccusation);
  const setPhase = useGameStore((s) => s.setPhase);

  const [selectedCulpritId, setSelectedCulpritId] = useState<string | null>(
    null
  );
  const [selectedClueId, setSelectedClueId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const unlockedClues = activeCase.clues.filter((clue) =>
    unlockedClueIds.includes(clue.id)
  );
  const lockedCount = activeCase.clues.length - unlockedClues.length;

  const handleSubmit = () => {
    if (!selectedCulpritId && !selectedClueId) {
      setValidationError(
        'Select 1 primary culprit and 1 smoking-gun clue before submitting the indictment.'
      );
      return;
    }
    if (!selectedCulpritId) {
      setValidationError('Select 1 suspect to indict as the primary culprit.');
      return;
    }
    if (!selectedClueId) {
      setValidationError(
        'Select 1 smoking-gun clue from your unlocked evidence to support the indictment.'
      );
      return;
    }

    setValidationError(null);
    submitAccusation(selectedCulpritId, selectedClueId);
  };

  return (
    <div className="noir-grid min-h-screen bg-zinc-950 px-4 py-8 text-zinc-100 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
          <div className="space-y-1">
            <div className="font-mono text-xs tracking-widest text-amber-400 uppercase">
              FINAL INDICTMENT // EPA & DOJ TRIBUNAL
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-50 sm:text-3xl">
              Submit Final Accusation
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setPhase('interrogation')}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 font-mono text-xs font-medium tracking-wider text-zinc-200 uppercase transition hover:border-zinc-500 hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Interrogation</span>
          </button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="grid gap-6 lg:grid-cols-2"
        >
          {/* Step 1: Select Culprit */}
          <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/80 p-5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h2 className="font-mono text-xs font-semibold tracking-widest text-amber-400 uppercase">
                01 // SELECT PRIMARY CULPRIT
              </h2>
              <span className="font-mono text-[11px] text-zinc-500">
                1 OF {activeCase.suspects.length}
              </span>
            </div>

            <div className="space-y-3">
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
                      setSelectedCulpritId(suspect.id);
                      setValidationError(null);
                    }}
                    aria-pressed={isSelected}
                    className={`flex w-full cursor-pointer items-start gap-3.5 rounded-lg border p-3.5 text-left transition focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none ${
                      isSelected
                        ? 'border-amber-400 bg-amber-950/30 shadow-[0_0_20px_rgba(245,158,11,0.2)]'
                        : 'border-zinc-800 bg-zinc-950/75 hover:border-zinc-700 hover:bg-zinc-900'
                    }`}
                  >
                    <SuspectAvatar
                      suspect={suspect}
                      size="sm"
                      stress={stress}
                      isBroken={isBroken}
                      isSelected={isSelected}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-zinc-100">
                          {suspect.name}
                        </span>
                        <div className="flex items-center gap-1.5 font-mono text-[10px]">
                          {isBroken && (
                            <span className="rounded border border-red-500/60 bg-red-950/80 px-1.5 py-0.5 font-bold text-red-400 uppercase">
                              BROKEN
                            </span>
                          )}
                          <span className="text-zinc-400 tabular-nums">
                            {stress}% STRESS
                          </span>
                        </div>
                      </div>
                      <div className="text-xs text-cyan-400/90">
                        {suspect.role}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                        {suspect.alibi}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: Select Smoking-Gun Clue */}
          <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/80 p-5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h2 className="font-mono text-xs font-semibold tracking-widest text-cyan-400 uppercase">
                02 // SELECT SMOKING-GUN EVIDENCE
              </h2>
              <span className="font-mono text-[11px] text-zinc-500">
                {unlockedClues.length} UNLOCKED
              </span>
            </div>

            <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
              {unlockedClues.map((clue) => {
                const isSelected = selectedClueId === clue.id;

                return (
                  <button
                    key={clue.id}
                    type="button"
                    onClick={() => {
                      setSelectedClueId(clue.id);
                      setValidationError(null);
                    }}
                    aria-pressed={isSelected}
                    className={`w-full cursor-pointer rounded-lg border p-3.5 text-left transition focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                      isSelected
                        ? 'border-cyan-400 bg-cyan-950/30 shadow-[0_0_20px_rgba(6,182,212,0.22)]'
                        : 'border-zinc-800 bg-zinc-950/75 hover:border-zinc-700 hover:bg-zinc-900'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded p-1.5 ${
                            isSelected
                              ? 'bg-cyan-500/20 text-cyan-300'
                              : 'bg-zinc-900 text-zinc-400'
                          }`}
                        >
                          <ClueIcon category={clue.category} className="h-4 w-4" />
                        </span>
                        <div>
                          <div className="text-sm font-semibold text-zinc-100">
                            {clue.title}
                          </div>
                          <div className="font-mono text-[10px] text-zinc-500">
                            {clue.source} • {clue.date}
                          </div>
                        </div>
                      </div>
                      {isSelected && (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-cyan-400"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                      {clue.summary}
                    </p>
                  </button>
                );
              })}

              {lockedCount > 0 && (
                <div className="flex items-center gap-2.5 rounded-lg border border-dashed border-zinc-800 bg-zinc-950/50 p-3 font-mono text-xs text-zinc-500">
                  <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {lockedCount} classified file{lockedCount > 1 ? 's' : ''}{' '}
                    still encrypted. Return to interrogation if you need stronger
                    executive proof.
                  </span>
                </div>
              )}
            </div>
          </section>
        </motion.div>

        {/* Verdict Action Bar */}
        <div className="flex flex-col items-stretch justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-900/90 p-5 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            {validationError ? (
              <div className="flex items-center gap-2 font-mono text-xs text-amber-400">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{validationError}</span>
              </div>
            ) : (
              <div className="font-mono text-xs text-zinc-400">
                CULPRIT:{' '}
                <span className="font-semibold text-zinc-100">
                  {activeCase.suspects.find((s) => s.id === selectedCulpritId)
                    ?.name ?? 'UNSELECTED'}
                </span>{' '}
                <span className="text-zinc-600">//</span> EVIDENCE:{' '}
                <span className="font-semibold text-cyan-300">
                  {unlockedClues.find((c) => c.id === selectedClueId)?.title ??
                    'UNSELECTED'}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            className="inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-lg border border-amber-400/70 bg-amber-500 px-6 py-3 font-mono text-sm font-bold tracking-wider text-zinc-950 uppercase shadow-[0_0_24px_rgba(245,158,11,0.3)] transition hover:bg-amber-400 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none active:scale-[0.99]"
          >
            <Gavel className="h-4 w-4" aria-hidden="true" />
            <span>SUBMIT FINAL VERDICT</span>
          </button>
        </div>
      </div>
    </div>
  );
}
