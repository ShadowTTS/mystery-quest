import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  FileSearch,
  Leaf,
  Lock,
  ShieldAlert
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { SuspectAvatar } from './SuspectAvatar';

export function BriefingScreen() {
  const activeCase = useGameStore((s) => s.activeCase);
  const unlockedClueIds = useGameStore((s) => s.unlockedClueIds);
  const setPhase = useGameStore((s) => s.setPhase);

  const encryptedCount = activeCase.clues.length - unlockedClueIds.length;

  return (
    <div className="noir-grid relative min-h-screen bg-zinc-950 px-4 py-8 text-zinc-100 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Top Forensic Telemetry Bar */}
        <motion.header
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4"
        >
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs tracking-widest text-zinc-400 uppercase">
            <span className="inline-flex items-center gap-2 text-cyan-400">
              <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#06b6d4]" />
              CASE_01 // EPA FORENSIC UNIT
            </span>
            <span className="text-zinc-700">|</span>
            <span>{activeCase.location}</span>
            <span className="text-zinc-700">|</span>
            <span>YEAR: {activeCase.year}</span>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/40 bg-cyan-950/40 px-3 py-1 font-mono text-[11px] font-medium tracking-wider text-cyan-300 uppercase">
            <Leaf className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            AI FOR SUSTAINABLE INNOVATION
          </div>
        </motion.header>

        {/* Main Dossier Card */}
        <motion.main
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-2xl sm:p-8"
        >
          <div className="flex flex-col gap-6">
            {/* Title Block */}
            <div className="space-y-2 border-b border-zinc-800/80 pb-6">
              <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs tracking-wider text-amber-400 uppercase">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                <span>{activeCase.themeTag}</span>
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-zinc-50 sm:text-4xl">
                {activeCase.title}
              </h1>
              <p className="font-mono text-sm text-zinc-400">
                {activeCase.subtitle}
              </p>
            </div>

            {/* Premise & Environmental Stakes */}
            <div className="grid gap-5 lg:grid-cols-3">
              <section className="space-y-2 lg:col-span-2">
                <h2 className="font-mono text-xs font-semibold tracking-widest text-cyan-400 uppercase">
                  INVESTIGATION BRIEFING // PREMISE
                </h2>
                <p className="text-sm leading-relaxed text-zinc-200 sm:text-base">
                  {activeCase.premise}
                </p>
              </section>

              <aside className="space-y-2 rounded-lg border border-amber-500/30 bg-amber-950/20 p-4">
                <div className="flex items-center gap-2 font-mono text-xs font-semibold tracking-wider text-amber-400 uppercase">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ENVIRONMENTAL STAKES
                </div>
                <p className="text-xs leading-relaxed text-zinc-300 sm:text-sm">
                  {activeCase.environmentalStakes}
                </p>
              </aside>
            </div>

            {/* Suspect Roster Preview */}
            <section className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h2 className="font-mono text-xs font-semibold tracking-widest text-zinc-400 uppercase">
                  PERSONS OF INTEREST // {activeCase.suspects.length} SUBJECTS
                </h2>
                <span className="font-mono text-[11px] text-zinc-500">
                  BREAKING THRESHOLD: 75% STRESS
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {activeCase.suspects.map((suspect, index) => (
                  <motion.div
                    key={suspect.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: 0.1 + index * 0.06 }}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950/80 p-4"
                  >
                    <div className="flex items-start gap-3">
                      <SuspectAvatar
                        suspect={suspect}
                        size="sm"
                        stress={suspect.initialStress}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-zinc-100">
                          {suspect.name}
                        </div>
                        <div className="text-xs text-cyan-400/90">
                          {suspect.role}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-zinc-400">
                      <span className="font-mono text-[10px] tracking-wider text-zinc-500 uppercase">
                        OFFICIAL ALIBI:{' '}
                      </span>
                      {suspect.alibi}
                    </p>

                    <div className="flex items-center justify-between border-t border-zinc-800/80 pt-2.5 font-mono text-[11px] text-zinc-500">
                      <span>BASELINE STRESS</span>
                      <span className="tabular-nums text-cyan-400">
                        {suspect.initialStress}%
                      </span>
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>

            {/* Evidence Strip + Primary CTA */}
            <div className="flex flex-col items-stretch justify-between gap-4 border-t border-zinc-800 pt-6 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-4 font-mono text-xs">
                <div className="inline-flex items-center gap-2 rounded-md border border-cyan-500/30 bg-cyan-950/30 px-3 py-2 text-cyan-300">
                  <FileSearch className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                  <span>{unlockedClueIds.length} BASELINE CLUES LOADED</span>
                </div>
                <div className="inline-flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-zinc-400">
                  <Lock className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                  <span>{encryptedCount} CLASSIFIED FILES ENCRYPTED</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPhase('interrogation')}
                className="group inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-lg border border-cyan-400/70 bg-cyan-500 px-6 py-3 font-mono text-sm font-bold tracking-wider text-zinc-950 uppercase shadow-[0_0_24px_rgba(6,182,212,0.3)] transition hover:bg-cyan-400 focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none active:scale-[0.99]"
              >
                <span>ENTER INTERROGATION ROOM</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
        </motion.main>
      </div>
    </div>
  );
}
