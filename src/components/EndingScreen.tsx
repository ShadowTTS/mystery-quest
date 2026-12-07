import { useEffect, useMemo } from 'react';
import { m } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import { useMotionPreference } from '../context/useMotionPreference';
import { useGameStore } from '../store/useGameStore';
import type { Clue, DecisionNode, Suspect } from '../types/game';
import { audioEngine } from '../utils/audioEngine';

interface CircuitNodeStyle {
  cardBorder: string;
  nodeSquare: string;
  tagColor: string;
  label: string;
  isBranch: boolean;
}

function getCircuitNodeStyle(node: DecisionNode): CircuitNodeStyle {
  if (node.type === 'accusation') {
    if (node.outcome === 'positive') {
      return {
        cardBorder: 'border-ink bg-surface',
        nodeSquare: 'border-ink bg-ink',
        tagColor: 'text-ink',
        label: 'Final verdict · Case closed',
        isBranch: false
      };
    }
    return {
      cardBorder: 'border-crimson bg-surface',
      nodeSquare: 'border-crimson bg-crimson',
      tagColor: 'text-crimson-ink',
      label: 'Final verdict · Cover-up intact',
      isBranch: false
    };
  }

  if (
    node.type === 'contradiction_exposed' ||
    node.type === 'suspect_broken' ||
    node.outcome === 'negative' ||
    node.outcome === 'critical'
  ) {
    return {
      cardBorder: 'border-crimson/80 bg-surface',
      nodeSquare: 'border-crimson bg-crimson',
      tagColor: 'text-crimson-ink',
      label:
        node.type === 'suspect_broken'
          ? 'Suspect broken'
          : node.type === 'contradiction_exposed'
            ? 'Contradiction exposed'
            : 'Deception flagged',
      isBranch: true
    };
  }

  if (node.type === 'interrogation') {
    return {
      cardBorder: 'border-tungsten/70 bg-surface',
      nodeSquare: 'border-tungsten bg-tungsten',
      tagColor: 'text-tungsten',
      label: 'Interrogation',
      isBranch: false
    };
  }

  return {
    cardBorder: 'border-border-strong bg-surface',
    nodeSquare: 'border-ink bg-canvas',
    tagColor: 'text-ink',
    label:
      node.type === 'clue_unlocked'
        ? 'Evidence unlocked'
        : node.type === 'clue_collected'
          ? 'Field clue logged'
          : node.type === 'evidence_presented'
            ? 'Exhibit presented'
            : 'Case opened',
    isBranch:
      node.type === 'clue_unlocked' ||
      node.type === 'clue_collected' ||
      node.type === 'evidence_presented'
  };
}

export function EndingScreen() {
  const activeCase = useGameStore((s) => s.activeCase);
  const accusationResult = useGameStore((s) => s.accusationResult);
  const decisionHistory = useGameStore((s) => s.decisionHistory);
  const unlockedClueIds = useGameStore((s) => s.unlockedClueIds);
  const brokenSuspectIds = useGameStore((s) => s.brokenSuspectIds);
  const resetGame = useGameStore((s) => s.resetGame);
  const { reducedMotion } = useMotionPreference();

  const isVictory = accusationResult?.isVictory ?? false;

  useEffect(() => {
    audioEngine.setAmbience('none');
    audioEngine.playVerdictGavel(isVictory);
  }, [isVictory]);

  const { suspectMap, clueMap } = useMemo(() => {
    const sMap = new Map<string, Suspect>();
    for (const s of activeCase.suspects) sMap.set(s.id, s);
    const cMap = new Map<string, Clue>();
    for (const c of activeCase.clues) cMap.set(c.id, c);
    return { suspectMap: sMap, clueMap: cMap };
  }, [activeCase.clues, activeCase.suspects]);

  const accusedSuspect = accusationResult
    ? suspectMap.get(accusationResult.accusedSuspectId)
    : undefined;
  const presentedClue = accusationResult
    ? clueMap.get(accusationResult.presentedClueId)
    : undefined;

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-ink">
      <header className="flex flex-wrap items-stretch justify-between border-b border-border bg-surface">
        <div className="flex items-center gap-3 px-6 py-3 text-xs">
          <span className="font-semibold text-ink">
            Mystery Quest · {activeCase.caseNumber} disposition
          </span>
          <span className="text-border-strong">·</span>
          <span className={isVictory ? 'text-ink' : 'text-crimson-ink'}>
            {isVictory ? 'Indictment verified' : 'Investigation compromised'}
          </span>
        </div>

        <button
          type="button"
          onClick={resetGame}
          className="inline-flex cursor-pointer items-center gap-2 rounded-none border-l border-border bg-ink px-6 py-3 text-xs font-semibold text-canvas transition-colors hover:bg-crimson hover:text-ink focus-visible:ring-2 focus-visible:ring-tungsten focus-visible:outline-hidden"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Replay case</span>
        </button>
      </header>

      <m.section
        initial={{ opacity: reducedMotion ? 1 : 0, y: reducedMotion ? 0 : 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.22 }}
        className="border-b border-border bg-surface px-6 py-10 sm:px-10 lg:px-14"
      >
        <div className="mx-auto max-w-6xl space-y-8">
          <div className="border-b border-border pb-6">
            <h1
              className={`font-display text-5xl leading-[0.95] font-semibold tracking-tight sm:text-6xl lg:text-7xl ${
                isVictory ? 'text-ink' : 'text-crimson-ink'
              }`}
            >
              {isVictory ? 'Case closed' : 'Cover-up succeeded'}
            </h1>
          </div>

          {accusationResult && (
            <div className="space-y-6">
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-7">
                  <h2 className="text-base font-semibold text-ink">
                    {accusationResult.outcomeTitle}
                  </h2>
                  <p className="text-base leading-relaxed text-ink-secondary">
                    {accusationResult.outcomeSummary}
                  </p>
                </div>

                <div className="border-l-2 border-tungsten pl-4 lg:col-span-5">
                  <div className="text-xs font-semibold text-tungsten">
                    Real-world environmental record
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-ink sm:text-sm">
                    {accusationResult.environmentalImpactNote}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 divide-y divide-border border border-border-strong bg-well sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                <div className="p-4">
                  <div className="text-xs text-ink-muted">Accused culprit</div>
                  <div className="mt-1.5 text-sm font-semibold">
                    <span
                      className={
                        accusationResult.isCorrectCulprit
                          ? 'text-ink'
                          : 'text-crimson-ink'
                      }
                    >
                      {accusationResult.isCorrectCulprit
                        ? 'Confirmed · '
                        : 'Wrong suspect · '}
                    </span>
                    <span className="text-ink">
                      {accusedSuspect?.name ??
                        accusationResult.accusedSuspectId}
                    </span>
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-xs text-ink-muted">
                    Smoking-gun exhibit
                  </div>
                  <div className="mt-1.5 text-sm font-semibold">
                    <span
                      className={
                        accusationResult.isCorrectEvidence
                          ? 'text-ink'
                          : 'text-crimson-ink'
                      }
                    >
                      {accusationResult.isCorrectEvidence
                        ? 'Confirmed · '
                        : 'Insufficient · '}
                    </span>
                    <span className="text-ink">
                      {presentedClue?.title ?? accusationResult.presentedClueId}
                    </span>
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-xs text-ink-muted">Clues uncovered</div>
                  <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-ink">
                    {unlockedClueIds.length} / {activeCase.clues.length}
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-xs text-ink-muted">Suspects broken</div>
                  <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-ink">
                    {brokenSuspectIds.length} / {activeCase.suspects.length}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </m.section>

      <section className="flex-1 bg-canvas px-6 py-10 sm:px-10 lg:px-14">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-y border-border py-3">
            <h2 className="font-display text-lg font-semibold text-ink">
              Decision timeline
            </h2>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-ink">
                <span className="h-2.5 w-2.5 border border-ink bg-canvas" />
                Discovery
              </span>
              <span className="inline-flex items-center gap-1.5 text-tungsten">
                <span className="h-2.5 w-2.5 bg-tungsten" />
                Interrogation
              </span>
              <span className="inline-flex items-center gap-1.5 text-crimson-ink">
                <span className="h-2.5 w-2.5 bg-crimson" />
                Contradiction
              </span>
            </div>
          </div>

          <div className="relative">
            {decisionHistory.map((node, index) => {
              const style = getCircuitNodeStyle(node);
              const isLast = index === decisionHistory.length - 1;
              const suspect = node.suspectId
                ? suspectMap.get(node.suspectId)
                : undefined;
              const clue = node.clueId ? clueMap.get(node.clueId) : undefined;

              const armWidthClass = style.isBranch
                ? 'w-14 sm:w-24'
                : 'w-7 sm:w-10';

              return (
                <m.div
                  key={node.id}
                  initial={{
                    opacity: reducedMotion ? 1 : 0,
                    x: reducedMotion ? 0 : -10
                  }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.18,
                    delay: reducedMotion ? 0 : Math.min(index * 0.04, 0.4)
                  }}
                  className={`relative flex items-stretch ${isLast ? '' : 'pb-5'}`}
                >
                  <div className="relative flex shrink-0 items-start">
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className="absolute top-5 bottom-0 left-[5px] w-px bg-border-strong"
                      />
                    )}
                    {index > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0 left-[5px] h-5 w-px bg-border-strong"
                      />
                    )}

                    <span
                      aria-hidden="true"
                      className={`relative z-10 mt-3.5 h-[11px] w-[11px] shrink-0 rounded-none border ${style.nodeSquare}`}
                    />

                    <span
                      aria-hidden="true"
                      className={`mt-[18px] h-px shrink-0 bg-border-strong ${armWidthClass}`}
                    />
                  </div>

                  <div
                    className={`min-w-0 flex-1 rounded-none border p-4 ${style.cardBorder}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono font-medium tabular-nums text-ink-muted">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="text-border-strong">·</span>
                        <span className={`font-semibold ${style.tagColor}`}>
                          {style.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-ink-secondary">
                        {suspect && <span>{suspect.name}</span>}
                        {suspect && clue && (
                          <span className="text-border-strong">·</span>
                        )}
                        {clue && <span className="text-ink">{clue.title}</span>}
                      </div>
                    </div>

                    <h3 className="mt-2.5 font-display text-base font-semibold text-ink">
                      {node.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary sm:text-sm">
                      {node.description}
                    </p>
                  </div>
                </m.div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="border-t border-border bg-well">
        <button
          type="button"
          onClick={resetGame}
          className="flex w-full cursor-pointer items-center justify-between rounded-none bg-surface px-6 py-5 text-xs font-semibold text-ink transition-colors hover:bg-crimson focus-visible:ring-2 focus-visible:ring-tungsten focus-visible:outline-hidden sm:px-10 lg:px-14"
        >
          <span>Reset investigation and replay Case 01</span>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </button>
      </footer>
    </div>
  );
}
