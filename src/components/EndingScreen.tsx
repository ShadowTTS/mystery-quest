import { motion } from 'framer-motion';
import {
  CheckCircle2,
  GitBranch,
  Leaf,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import type { DecisionNode } from '../types/game';

interface NodeStyle {
  border: string;
  badge: string;
  dot: string;
  rail: string;
  label: string;
}

function getDecisionNodeStyle(node: DecisionNode): NodeStyle {
  if (node.type === 'accusation') {
    if (node.outcome === 'positive') {
      return {
        border: 'border-emerald-500/60 bg-emerald-950/25',
        badge: 'border-emerald-500/50 bg-emerald-950/70 text-emerald-300',
        dot: 'border-emerald-400 bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.75)]',
        rail: 'bg-emerald-500/50',
        label: 'FINAL VERDICT // VICTORY'
      };
    }
    return {
      border: 'border-red-500/60 bg-red-950/25',
      badge: 'border-red-500/50 bg-red-950/70 text-red-300',
      dot: 'border-red-400 bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.75)]',
      rail: 'bg-red-500/50',
      label: 'FINAL VERDICT // FAILED'
    };
  }

  if (
    node.type === 'contradiction_exposed' ||
    node.type === 'suspect_broken' ||
    node.outcome === 'negative' ||
    node.outcome === 'critical'
  ) {
    return {
      border: 'border-red-500/45 bg-red-950/15',
      badge: 'border-red-500/45 bg-red-950/60 text-red-300',
      dot: 'border-red-400 bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.6)]',
      rail: 'bg-red-500/40',
      label:
        node.type === 'suspect_broken'
          ? 'SUSPECT BROKEN'
          : node.type === 'contradiction_exposed'
            ? 'CONTRADICTION EXPOSED'
            : 'DECEPTION DETECTED'
    };
  }

  if (node.type === 'interrogation') {
    return {
      border: 'border-amber-500/40 bg-amber-950/15',
      badge: 'border-amber-500/45 bg-amber-950/60 text-amber-300',
      dot: 'border-amber-400 bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.55)]',
      rail: 'bg-amber-500/40',
      label: 'INTERROGATION BEAT'
    };
  }

  return {
    border: 'border-cyan-500/40 bg-cyan-950/15',
    badge: 'border-cyan-500/45 bg-cyan-950/60 text-cyan-300',
    dot: 'border-cyan-300 bg-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.6)]',
    rail: 'bg-cyan-500/40',
    label:
      node.type === 'clue_unlocked'
        ? 'EVIDENCE UNLOCKED'
        : node.type === 'evidence_presented'
          ? 'EVIDENCE PRESENTED'
          : 'CASE BRIEFING'
  };
}

export function EndingScreen() {
  const activeCase = useGameStore((s) => s.activeCase);
  const accusationResult = useGameStore((s) => s.accusationResult);
  const decisionHistory = useGameStore((s) => s.decisionHistory);
  const unlockedClueIds = useGameStore((s) => s.unlockedClueIds);
  const brokenSuspectIds = useGameStore((s) => s.brokenSuspectIds);
  const resetGame = useGameStore((s) => s.resetGame);

  const isVictory = accusationResult?.isVictory ?? false;
  const accusedSuspect = activeCase.suspects.find(
    (s) => s.id === accusationResult?.accusedSuspectId
  );
  const presentedClue = activeCase.clues.find(
    (c) => c.id === accusationResult?.presentedClueId
  );

  return (
    <div className="noir-grid min-h-screen bg-zinc-950 px-4 py-8 text-zinc-100 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-5xl space-y-8">
        {/* Verdict Banner */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className={`rounded-xl border p-6 shadow-2xl sm:p-8 ${
            isVictory
              ? 'border-emerald-500/60 bg-gradient-to-br from-emerald-950/40 via-zinc-900/90 to-zinc-950 shadow-[0_0_40px_rgba(16,185,129,0.14)]'
              : 'border-red-500/60 bg-gradient-to-br from-red-950/40 via-zinc-900/90 to-zinc-950 shadow-[0_0_40px_rgba(239,68,68,0.14)]'
          }`}
        >
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
              <div className="flex items-center gap-3">
                {isVictory ? (
                  <ShieldCheck
                    className="h-9 w-9 text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <ShieldAlert
                    className="h-9 w-9 text-red-400"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <div className="font-mono text-xs tracking-widest text-zinc-400 uppercase">
                    {activeCase.caseNumber} // FINAL DISPOSITION
                  </div>
                  <h1
                    className={`font-mono text-2xl font-extrabold tracking-wider uppercase sm:text-3xl ${
                      isVictory ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {isVictory ? 'CASE CLOSED' : 'COVER-UP SUCCEEDED'}
                  </h1>
                </div>
              </div>

              <button
                type="button"
                onClick={resetGame}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-cyan-400/70 bg-cyan-500 px-5 py-2.5 font-mono text-xs font-bold tracking-wider text-zinc-950 uppercase shadow-[0_0_20px_rgba(6,182,212,0.28)] transition hover:bg-cyan-400 focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none active:scale-[0.99]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>REPLAY CASE</span>
              </button>
            </div>

            {accusationResult && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-zinc-100 sm:text-xl">
                  {accusationResult.outcomeTitle}
                </h2>
                <p className="text-sm leading-relaxed text-zinc-300 sm:text-base">
                  {accusationResult.outcomeSummary}
                </p>

                {/* Accusation Breakdown + Stats */}
                <div className="grid gap-3 pt-2 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/80 p-3">
                    <div className="font-mono text-[10px] tracking-wider text-zinc-500 uppercase">
                      ACCUSED CULPRIT
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-zinc-100">
                      {accusationResult.isCorrectCulprit ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-emerald-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <XCircle
                          className="h-4 w-4 shrink-0 text-red-400"
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate">
                        {accusedSuspect?.name ??
                          accusationResult.accusedSuspectId}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/80 p-3">
                    <div className="font-mono text-[10px] tracking-wider text-zinc-500 uppercase">
                      SMOKING-GUN CLUE
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-zinc-100">
                      {accusationResult.isCorrectEvidence ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-emerald-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <XCircle
                          className="h-4 w-4 shrink-0 text-red-400"
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate">
                        {presentedClue?.title ??
                          accusationResult.presentedClueId}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/80 p-3">
                    <div className="font-mono text-[10px] tracking-wider text-zinc-500 uppercase">
                      CLUES UNCOVERED
                    </div>
                    <div className="mt-1 font-mono text-lg font-bold tabular-nums text-cyan-400">
                      {unlockedClueIds.length} / {activeCase.clues.length}
                    </div>
                  </div>

                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/80 p-3">
                    <div className="font-mono text-[10px] tracking-wider text-zinc-500 uppercase">
                      SUSPECTS BROKEN
                    </div>
                    <div className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-400">
                      {brokenSuspectIds.length} / {activeCase.suspects.length}
                    </div>
                  </div>
                </div>

                {/* Real-World Sustainability Impact */}
                <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/20 p-4">
                  <div className="mb-1 flex items-center gap-2 font-mono text-xs font-semibold tracking-wider text-cyan-400 uppercase">
                    <Leaf className="h-4 w-4" aria-hidden="true" />
                    REAL-WORLD ENVIRONMENTAL IMPACT
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-300 sm:text-sm">
                    {accusationResult.environmentalImpactNote}
                  </p>
                </div>
              </div>
            )}
          </div>
        </motion.section>

        {/* Detroit: Become Human-style Decision Flowchart */}
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
            <div className="flex items-center gap-2.5">
              <GitBranch className="h-5 w-5 text-cyan-400" aria-hidden="true" />
              <div>
                <h2 className="font-mono text-sm font-bold tracking-widest text-zinc-100 uppercase">
                  INVESTIGATION FLOWCHART // DECISION TIMELINE
                </h2>
                <p className="font-mono text-[11px] text-zinc-500">
                  TRACE OF EVERY EVIDENCE DISCOVERY, INTERROGATION BEAT, AND
                  CONTRADICTION
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase">
              <span className="inline-flex items-center gap-1.5 text-cyan-300">
                <span className="h-2 w-2 rounded-full bg-cyan-400" />
                Discovery
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-300">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                Interrogation
              </span>
              <span className="inline-flex items-center gap-1.5 text-red-300">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                Contradiction / Lie
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Case Solved
              </span>
            </div>
          </div>

          <div className="relative pl-6 sm:pl-8">
            {decisionHistory.map((node, index) => {
              const style = getDecisionNodeStyle(node);
              const isLast = index === decisionHistory.length - 1;
              const suspect = node.suspectId
                ? activeCase.suspects.find((s) => s.id === node.suspectId)
                : null;
              const clue = node.clueId
                ? activeCase.clues.find((c) => c.id === node.clueId)
                : null;

              return (
                <motion.div
                  key={node.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: 0.22,
                    delay: Math.min(index * 0.05, 0.6)
                  }}
                  className={`relative ${isLast ? '' : 'pb-5'}`}
                >
                  {/* Vertical Connector Rail */}
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className={`absolute top-5 -left-6 bottom-0 w-0.5 sm:-left-8 ${style.rail}`}
                    />
                  )}

                  {/* Diamond Flowchart Node Marker */}
                  <span
                    aria-hidden="true"
                    className={`absolute top-3.5 -left-[29px] h-3 w-3 rotate-45 border sm:-left-[37px] ${style.dot}`}
                  />

                  {/* Node Card */}
                  <div
                    className={`rounded-lg border p-4 transition ${style.border}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold tabular-nums text-zinc-500">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase ${style.badge}`}
                        >
                          {style.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-zinc-400">
                        {suspect && (
                          <span className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5">
                            {suspect.name}
                          </span>
                        )}
                        {clue && (
                          <span className="rounded border border-cyan-500/30 bg-cyan-950/30 px-2 py-0.5 text-cyan-300">
                            {clue.id}
                          </span>
                        )}
                      </div>
                    </div>

                    <h3 className="mt-2 text-sm font-semibold text-zinc-100 sm:text-base">
                      {node.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400 sm:text-sm">
                      {node.description}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
