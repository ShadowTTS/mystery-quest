import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertOctagon,
  Cpu,
  FolderLock,
  Gavel,
  Loader2,
  Lock,
  Pin,
  Send,
  ShieldAlert,
  Sparkles,
  X
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { ClueIcon } from './ClueIcon';
import { SuspectAvatar } from './SuspectAvatar';

function getStressBarColor(stress: number): string {
  if (stress >= 75) return 'bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.55)]';
  if (stress >= 45) return 'bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.4)]';
  return 'bg-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.4)]';
}

function getStressTextColor(stress: number): string {
  if (stress >= 75) return 'text-red-400';
  if (stress >= 45) return 'text-amber-400';
  return 'text-cyan-400';
}

export function InterrogationRoom() {
  const activeCase = useGameStore((s) => s.activeCase);
  const selectedSuspectId = useGameStore((s) => s.selectedSuspectId);
  const pinnedClueId = useGameStore((s) => s.pinnedClueId);
  const unlockedClueIds = useGameStore((s) => s.unlockedClueIds);
  const suspectStress = useGameStore((s) => s.suspectStress);
  const brokenSuspectIds = useGameStore((s) => s.brokenSuspectIds);
  const chatHistories = useGameStore((s) => s.chatHistories);
  const isLoading = useGameStore((s) => s.isLoading);
  const selectSuspect = useGameStore((s) => s.selectSuspect);
  const pinClue = useGameStore((s) => s.pinClue);
  const sendMessage = useGameStore((s) => s.sendMessage);
  const setPhase = useGameStore((s) => s.setPhase);

  const [inputText, setInputText] = useState('');
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const activeSuspect =
    activeCase.suspects.find((s) => s.id === selectedSuspectId) ??
    activeCase.suspects[0];
  const activeStress =
    suspectStress[activeSuspect.id] ?? activeSuspect.initialStress;
  const isActiveBroken = brokenSuspectIds.includes(activeSuspect.id);
  const activeMessages = chatHistories[activeSuspect.id] ?? [];

  const pinnedClue = pinnedClueId
    ? (activeCase.clues.find(
        (c) => c.id === pinnedClueId && unlockedClueIds.includes(c.id)
      ) ?? null)
    : null;

  const latestSuspectMessage = [...activeMessages]
    .reverse()
    .find((msg) => msg.sender === 'suspect');
  const liePulseActive = latestSuspectMessage?.telemetry?.lieDetected === true;
  const recentlyUnlockedClueId =
    latestSuspectMessage?.telemetry?.unlockedClueId ?? null;

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, selectedSuspectId, isLoading]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoading) return;

    const trimmed = inputText.trim();
    if (!trimmed && !pinnedClue) return;

    const payload =
      trimmed ||
      `Explain "${pinnedClue?.title}"—it directly contradicts your statement.`;
    setInputText('');
    void sendMessage(payload);
  };

  const handleQuickQuestion = (question: string) => {
    if (isLoading) return;
    void sendMessage(question);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      {/* Top HUD Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-950/95 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded border border-cyan-500/40 bg-cyan-950/40 font-mono text-xs font-bold text-cyan-400">
            01
          </div>
          <div>
            <div className="font-mono text-[10px] tracking-widest text-cyan-400 uppercase">
              CASE_01 // EPA FORENSIC UNIT
            </div>
            <h1 className="text-sm font-semibold tracking-tight text-zinc-100 sm:text-base">
              {activeCase.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-5">
          {/* Evidence Progress */}
          <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 py-1.5">
            <div className="font-mono text-xs text-zinc-400">
              EVIDENCE:{' '}
              <span className="font-bold tabular-nums text-cyan-400">
                {unlockedClueIds.length} / {activeCase.clues.length} Clues
              </span>
            </div>
            <div className="hidden items-center gap-1 sm:flex" aria-hidden="true">
              {activeCase.clues.map((clue) => {
                const isUnlocked = unlockedClueIds.includes(clue.id);
                return (
                  <span
                    key={clue.id}
                    className={`h-2 w-3 rounded-xs transition-colors ${
                      isUnlocked
                        ? 'bg-cyan-400 shadow-[0_0_6px_rgba(6,182,212,0.7)]'
                        : 'bg-zinc-800'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPhase('accusation')}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-amber-400/70 bg-amber-500 px-3.5 py-2 font-mono text-xs font-bold tracking-wider text-zinc-950 uppercase shadow-[0_0_20px_rgba(245,158,11,0.28)] transition hover:bg-amber-400 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none active:scale-[0.99]"
          >
            <Gavel className="h-3.5 w-3.5" aria-hidden="true" />
            <span>MAKE ACCUSATION</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left Sidebar: Suspects & Evidence Locker */}
        <aside className="flex max-h-64 w-full shrink-0 flex-col border-b border-zinc-800 bg-zinc-900/40 lg:max-h-none lg:w-84 lg:border-r lg:border-b-0 xl:w-96">
          {/* Suspect Switcher */}
          <div className="shrink-0 border-b border-zinc-800 p-3.5">
            <div className="mb-2.5 flex items-center justify-between font-mono text-[11px] tracking-widest text-zinc-400 uppercase">
              <span>SUSPECT ROSTER</span>
              <span className="text-zinc-500">
                {brokenSuspectIds.length}/{activeCase.suspects.length} BROKEN
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 lg:grid-cols-1">
              {activeCase.suspects.map((suspect) => {
                const stress =
                  suspectStress[suspect.id] ?? suspect.initialStress;
                const isBroken = brokenSuspectIds.includes(suspect.id);
                const isSelected = suspect.id === activeSuspect.id;

                return (
                  <button
                    key={suspect.id}
                    type="button"
                    onClick={() => selectSuspect(suspect.id)}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg border p-2.5 text-left transition focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                      isSelected
                        ? 'border-cyan-400/80 bg-zinc-900 shadow-[0_0_16px_rgba(6,182,212,0.16)]'
                        : 'border-zinc-800/90 bg-zinc-950/60 hover:border-zinc-700 hover:bg-zinc-900/60'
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
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-xs font-semibold text-zinc-100 sm:text-sm">
                          {suspect.name}
                        </span>
                        {isBroken && (
                          <span className="shrink-0 rounded border border-red-500/60 bg-red-950/80 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-red-400 uppercase">
                            BROKEN
                          </span>
                        )}
                      </div>
                      <div className="hidden truncate text-[11px] text-zinc-400 lg:block">
                        {suspect.role}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
                          <div
                            className={`h-full transition-all duration-300 ${getStressBarColor(stress)}`}
                            style={{ width: `${stress}%` }}
                          />
                        </div>
                        <span
                          className={`font-mono text-[10px] font-semibold tabular-nums ${getStressTextColor(stress)}`}
                        >
                          {stress}%
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Evidence Locker */}
          <div className="flex min-h-0 flex-1 flex-col p-3.5">
            <div className="mb-2.5 flex items-center justify-between font-mono text-[11px] tracking-widest text-zinc-400 uppercase">
              <span className="inline-flex items-center gap-1.5">
                <FolderLock className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                EVIDENCE LOCKER
              </span>
              <span className="text-[10px] text-zinc-500">CLICK TO PIN</span>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto pr-1">
              {activeCase.clues.map((clue) => {
                const isUnlocked = unlockedClueIds.includes(clue.id);
                const isPinned = pinnedClue?.id === clue.id;

                if (!isUnlocked) {
                  return (
                    <div
                      key={clue.id}
                      className="rounded-lg border border-dashed border-zinc-800 bg-zinc-950/50 p-3 opacity-65"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          [ENCRYPTED / LOCKED]
                        </span>
                        <span className="font-mono text-[10px] text-zinc-600 uppercase">
                          {clue.id}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-zinc-600">
                        Break suspect contradictions during interrogation to decrypt.
                      </p>
                    </div>
                  );
                }

                return (
                  <button
                    key={clue.id}
                    type="button"
                    onClick={() => pinClue(isPinned ? null : clue.id)}
                    aria-pressed={isPinned}
                    className={`w-full cursor-pointer rounded-lg border p-3 text-left transition focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                      isPinned
                        ? 'border-cyan-400 bg-cyan-950/30 shadow-[0_0_18px_rgba(6,182,212,0.22)]'
                        : 'border-zinc-800 bg-zinc-950/80 hover:border-zinc-700 hover:bg-zinc-900/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded p-1 ${
                            isPinned
                              ? 'bg-cyan-500/20 text-cyan-300'
                              : 'bg-zinc-900 text-zinc-400'
                          }`}
                        >
                          <ClueIcon category={clue.category} className="h-3.5 w-3.5" />
                        </span>
                        <span className="text-xs font-semibold text-zinc-100">
                          {clue.title}
                        </span>
                      </div>

                      {isPinned ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded border border-cyan-400/60 bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-cyan-300 uppercase">
                          <Pin className="h-2.5 w-2.5" aria-hidden="true" />
                          PINNED
                        </span>
                      ) : (
                        <span className="shrink-0 font-mono text-[10px] text-zinc-500 uppercase">
                          {clue.category}
                        </span>
                      )}
                    </div>

                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                      {clue.summary}
                    </p>

                    {isPinned && (
                      <div className="mt-2.5 rounded border border-cyan-500/30 bg-zinc-950/90 p-2 font-mono text-[11px] leading-relaxed text-cyan-100/90">
                        {clue.details}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Main Interrogation Stage */}
        <main className="flex min-h-0 flex-1 flex-col bg-zinc-950">
          {/* Active Suspect Dossier & Stress Header */}
          <section className="shrink-0 border-b border-zinc-800 bg-zinc-900/75 px-4 py-4 sm:px-6">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex items-start gap-4">
                <SuspectAvatar
                  suspect={activeSuspect}
                  size="md"
                  stress={activeStress}
                  isBroken={isActiveBroken}
                  isSelected
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold tracking-tight text-zinc-50">
                      {activeSuspect.name}
                    </h2>
                    <span className="rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 font-mono text-[10px] tracking-wider text-zinc-300 uppercase">
                      {activeSuspect.role}
                    </span>
                    {isActiveBroken && (
                      <span className="inline-flex items-center gap-1 rounded border border-red-500/60 bg-red-950/80 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-red-400 uppercase">
                        <AlertOctagon className="h-3 w-3" aria-hidden="true" />
                        ALIBI BROKEN
                      </span>
                    )}
                  </div>
                  <p className="max-w-2xl text-xs leading-relaxed text-zinc-400">
                    <span className="font-mono text-[10px] tracking-wider text-zinc-500 uppercase">
                      ALIBI:{' '}
                    </span>
                    {activeSuspect.alibi}
                  </p>
                </div>
              </div>

              {/* Stress Meter + Contradiction Alerts */}
              <div className="w-full space-y-2 xl:w-80">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="tracking-wider text-zinc-400 uppercase">
                    BIOMETRIC STRESS
                  </span>
                  <span
                    className={`font-bold tabular-nums ${getStressTextColor(activeStress)}`}
                  >
                    {activeStress}% / 100%
                  </span>
                </div>

                <div className="relative h-3 w-full overflow-hidden rounded-full border border-zinc-800 bg-zinc-950">
                  <motion.div
                    className={`h-full rounded-full ${getStressBarColor(activeStress)}`}
                    initial={false}
                    animate={{ width: `${activeStress}%` }}
                    transition={{ duration: 0.35, ease: 'easeOut' }}
                  />
                  {/* Breaking Threshold Marker at 75% */}
                  <div
                    className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-zinc-300/70"
                    style={{ left: `${activeSuspect.breakingThreshold}%` }}
                    title={`Breaking Threshold: ${activeSuspect.breakingThreshold}%`}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                  <span className="text-zinc-500">
                    THRESHOLD: {activeSuspect.breakingThreshold}%
                  </span>

                  <div className="flex items-center gap-2">
                    {liePulseActive && (
                      <span className="inline-flex animate-pulse items-center gap-1 rounded border border-red-500/60 bg-red-950/70 px-2 py-0.5 font-bold tracking-wider text-red-400 uppercase">
                        <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                        CONTRADICTION / LIE DETECTED
                      </span>
                    )}
                    {recentlyUnlockedClueId && (
                      <span className="inline-flex items-center gap-1 rounded border border-cyan-500/60 bg-cyan-950/70 px-2 py-0.5 font-bold tracking-wider text-cyan-300 uppercase">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        CLUE UNLOCKED
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Scrollable Interrogation Transcript */}
          <div className="noir-grid flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
            {activeMessages.map((msg) => {
              const isDetective = msg.sender === 'detective';
              const presentedClueForMsg = msg.presentedClueId
                ? activeCase.clues.find((c) => c.id === msg.presentedClueId)
                : null;
              const unlockedClueForMsg = msg.telemetry?.unlockedClueId
                ? activeCase.clues.find(
                    (c) => c.id === msg.telemetry?.unlockedClueId
                  )
                : null;

              if (isDetective) {
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="flex justify-end"
                  >
                    <div className="max-w-2xl rounded-xl border border-cyan-500/40 bg-cyan-950/35 px-4 py-3 shadow-md">
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] tracking-wider text-cyan-300 uppercase">
                        <span>EPA INVESTIGATOR</span>
                        {presentedClueForMsg && (
                          <span className="inline-flex items-center gap-1 rounded border border-cyan-400/50 bg-cyan-500/20 px-2 py-0.5 text-cyan-200">
                            <Pin className="h-2.5 w-2.5" aria-hidden="true" />
                            EVIDENCE: {presentedClueForMsg.title}
                          </span>
                        )}
                      </div>
                      <p className="text-sm leading-relaxed text-zinc-100">
                        {msg.text}
                      </p>
                    </div>
                  </motion.div>
                );
              }

              const stressDelta = msg.telemetry?.stressDelta ?? 0;
              const deltaPositive = stressDelta > 0;
              const deltaBadgeStyle =
                stressDelta >= 30
                  ? 'border-red-500/60 bg-red-950/70 text-red-300'
                  : deltaPositive
                    ? 'border-amber-500/50 bg-amber-950/60 text-amber-300'
                    : 'border-zinc-700 bg-zinc-900 text-zinc-400';

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex justify-start"
                >
                  <div className="max-w-2xl space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-900/90 px-4 py-3.5 shadow-lg">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold tracking-wider text-zinc-300 uppercase">
                        {activeSuspect.name}
                      </span>

                      {msg.telemetry && (
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                          <span
                            className={`rounded border px-1.5 py-0.5 font-semibold tabular-nums ${deltaBadgeStyle}`}
                          >
                            {stressDelta >= 0 ? `+${stressDelta}` : stressDelta}% STRESS
                          </span>
                          {msg.telemetry.lieDetected && (
                            <span className="rounded border border-red-500/60 bg-red-950/70 px-1.5 py-0.5 font-bold text-red-400 uppercase">
                              LIE DETECTED
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <p className="text-sm leading-relaxed text-zinc-100">
                      {msg.text}
                    </p>

                    {msg.telemetry?.internalThought && (
                      <div className="rounded-md border border-zinc-800 bg-zinc-950/90 px-3 py-2 font-mono text-[11px] leading-relaxed text-zinc-400">
                        <div className="mb-0.5 flex items-center gap-1.5 text-[10px] font-semibold tracking-widest text-cyan-400/90 uppercase">
                          <Cpu className="h-3 w-3" aria-hidden="true" />
                          AI TELEMETRY // INTERNAL THOUGHT
                        </div>
                        <span className="italic text-zinc-300">
                          “{msg.telemetry.internalThought}”
                        </span>
                      </div>
                    )}

                    {unlockedClueForMsg && (
                      <div className="flex items-center gap-2 rounded-md border border-cyan-400/50 bg-cyan-950/40 px-3 py-2 font-mono text-xs text-cyan-200">
                        <Sparkles
                          className="h-4 w-4 shrink-0 text-cyan-400"
                          aria-hidden="true"
                        />
                        <span>
                          NEW EVIDENCE UNLOCKED:{' '}
                          <strong className="text-cyan-100">
                            {unlockedClueForMsg.title}
                          </strong>
                        </span>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}

            {isLoading && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900/80 px-4 py-3 font-mono text-xs text-cyan-300">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>ANALYZING BIOMETRIC STRESS & RESPONSE...</span>
                </div>
              </div>
            )}

            <div ref={transcriptEndRef} />
          </div>

          {/* Action Bar */}
          <footer className="shrink-0 space-y-3 border-t border-zinc-800 bg-zinc-900/85 px-4 py-3.5 sm:px-6">
            {/* Pinned Clue Pill */}
            <AnimatePresence>
              {pinnedClue && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                  className="flex items-center justify-between gap-3 rounded-lg border border-cyan-400/60 bg-cyan-950/50 px-3.5 py-2 shadow-[0_0_16px_rgba(6,182,212,0.18)]"
                >
                  <div className="flex items-center gap-2 font-mono text-xs text-cyan-200">
                    <Pin
                      className="h-3.5 w-3.5 shrink-0 text-cyan-400"
                      aria-hidden="true"
                    />
                    <span>
                      CONFRONTING WITH:{' '}
                      <strong className="text-cyan-100">
                        {pinnedClue.title}
                      </strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => pinClue(null)}
                    aria-label="Unpin clue"
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-cyan-500/40 text-cyan-300 transition hover:bg-cyan-500/20 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Suggested Question Chips */}
            <div className="flex flex-wrap gap-2">
              {activeSuspect.suggestedQuestions.map((question) => (
                <button
                  key={question}
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleQuickQuestion(question)}
                  className="cursor-pointer rounded-full border border-zinc-700 bg-zinc-950/90 px-3 py-1.5 text-left text-xs text-zinc-300 transition hover:border-cyan-400/60 hover:text-cyan-200 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {question}
                </button>
              ))}
            </div>

            {/* Text Input + Send / Confront */}
            <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
              <input
                type="text"
                value={inputText}
                onChange={(event) => setInputText(event.target.value)}
                disabled={isLoading}
                placeholder={
                  pinnedClue
                    ? `Press ${activeSuspect.name} with "${pinnedClue.title}"...`
                    : `Question ${activeSuspect.name}...`
                }
                className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 transition focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 focus:outline-none disabled:opacity-50"
              />

              <button
                type="submit"
                disabled={isLoading || (!inputText.trim() && !pinnedClue)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2.5 font-mono text-xs font-bold tracking-wider uppercase transition focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
                  pinnedClue
                    ? 'border border-amber-400/70 bg-amber-500 text-zinc-950 shadow-[0_0_18px_rgba(245,158,11,0.28)] hover:bg-amber-400 focus-visible:ring-amber-300'
                    : 'border border-cyan-400/70 bg-cyan-500 text-zinc-950 shadow-[0_0_18px_rgba(6,182,212,0.25)] hover:bg-cyan-400 focus-visible:ring-cyan-300'
                }`}
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{pinnedClue ? 'CONFRONT' : 'SEND'}</span>
              </button>
            </form>
          </footer>
        </main>
      </div>
    </div>
  );
}
