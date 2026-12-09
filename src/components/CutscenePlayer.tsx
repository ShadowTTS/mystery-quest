import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { ChevronRight, FastForward } from 'lucide-react';
import { useMotionPreference } from '../context/useMotionPreference';
import { useGameStore } from '../store/useGameStore';
import type { CutsceneId } from '../types/game';
import { audioEngine } from '../utils/audioEngine';
import { OfficeRainCanvas } from './OfficeRainCanvas';
import { SuspectAvatar } from './SuspectAvatar';
import { TactileButton } from './ui/TactileButton';

interface CutsceneBeat {
  speaker: string;
  title: string;
  caption: string;
}

const CUTSCENE_SCRIPTS: Record<CutsceneId, CutsceneBeat[]> = {
  case_intro: [
    {
      speaker: 'DISPATCH · ENV CRIMES DIVISION',
      title: 'The Clean Diesel Anomaly',
      caption:
        'University road tests just caught nearly half a million "Clean Diesel" sedans spewing up to 40× legal toxic smog—while passing every lab test spotless.'
    },
    {
      speaker: 'DETECTIVE ASSIGNMENT',
      title: 'Walk West to Industrial Test Bay 04',
      caption:
        'Step out onto rain-slicked Harbor Blvd, head west past the sealed alleys into Test Bay 04, and collect physical proof before hauling suspects in.'
    }
  ],
  scene_arrival: [
    {
      speaker: 'INDUSTRIAL TEST BAY 04',
      title: 'Cold Rollers, Warm Engine',
      caption:
        'You duck under the yellow caution gate into the testing warehouse. An amber shop lamp sways overhead above a Clean Diesel sedan still strapped to the dyno rig.'
    },
    {
      speaker: 'CRIME SCENE SWEEP',
      title: 'Three Exhibits on Site',
      caption:
        'Check the PEMS exhaust cart at the tailpipe, the glowing OBD-II ECU laptop ahead of the hood, and the rear compliance filing cabinet in the southwest corner.'
    }
  ],
  interrogation_entry: [
    {
      speaker: 'PRECINCT INTERROGATION WING',
      title: 'All Exhibits Bagged',
      caption:
        'Three forensic exhibits sealed in your Evidence Locker. You unlatch the heavy steel door to Observation Room A and step inside under the tungsten light.'
    },
    {
      speaker: 'CHAMBER 01 · JAMES LIANG',
      title: 'First Witness Waiting',
      caption:
        'Lead Diesel Calibration Engineer James Liang already has a rehearsed story about cold starts. Catch his contradictions with your evidence and trace the cover-up to the top.'
    }
  ]
};

function CrimeSceneBackdrop({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#070a10]">
      <m.svg
        viewBox="0 0 1280 720"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        initial={reducedMotion ? false : { scale: 1.06, x: -16 }}
        animate={{ scale: 1, x: 0 }}
        transition={{ duration: reducedMotion ? 0 : 7, ease: 'easeOut' }}
      >
        <defs>
          <radialGradient id="bay-lamp-cone" cx="50%" cy="16%" r="58%">
            <stop offset="0%" stopColor="rgba(232, 184, 75, 0.44)" />
            <stop offset="48%" stopColor="rgba(218, 162, 62, 0.14)" />
            <stop offset="100%" stopColor="rgba(7, 10, 16, 0)" />
          </radialGradient>
        </defs>

        {/* Concrete warehouse interior wall & girders */}
        <rect width="1280" height="720" fill="#080c13" />
        <g stroke="#182130" strokeWidth="4">
          <line x1="180" y1="0" x2="180" y2="520" />
          <line x1="1100" y1="0" x2="1100" y2="520" />
          <line x1="0" y1="130" x2="1280" y2="130" />
        </g>

        {/* Garage shutter slats on far left */}
        <g fill="#0e141f" stroke="#1e2736" strokeWidth="2">
          <rect x="60" y="160" width="220" height="310" />
          <line x1="60" y1="220" x2="280" y2="220" />
          <line x1="60" y1="280" x2="280" y2="280" />
          <line x1="60" y1="340" x2="280" y2="340" />
        </g>

        {/* Poured concrete bay floor */}
        <polygon points="0,480 1280,480 1280,720 0,720" fill="#0d121b" />
        <line
          x1="0"
          y1="480"
          x2="1280"
          y2="480"
          stroke="#253042"
          strokeWidth="3"
        />

        {/* Overhead swinging tungsten light fixture & volumetric beam */}
        <polygon points="615,105 665,105 970,620 310,620" fill="url(#bay-lamp-cone)" />
        <path d="M580 105 Q640 72 700 105 Z" fill="#1e2430" stroke="#475569" strokeWidth="2" />
        <circle cx="640" cy="110" r="10" fill="#fde68a" />

        {/* Clean Diesel Sedan Silhouette resting on Dyno Bay */}
        <g transform="translate(360, 345)">
          <ellipse cx="280" cy="162" rx="260" ry="18" fill="rgba(0,0,0,0.65)" />
          <path
            d="M40 125 L75 72 C105 32 165 20 270 20 L385 22 C430 22 475 56 515 74 L548 122 C552 138 540 148 520 148 L55 148 C35 148 32 135 40 125 Z"
            fill="#141b27"
            stroke="#53627a"
            strokeWidth="2.2"
          />
          <path
            d="M140 72 L182 32 L365 32 L418 72 Z"
            fill="#0a0e15"
            stroke="#364357"
            strokeWidth="1.5"
          />
          <circle cx="135" cy="148" r="32" fill="#07090d" stroke="#475569" strokeWidth="3" />
          <circle cx="435" cy="148" r="32" fill="#07090d" stroke="#475569" strokeWidth="3" />
          {/* Rear tailpipe + PEMS hose glow */}
          <path d="M38 136 Q-18 144 -48 122" fill="none" stroke="#e8b84b" strokeWidth="3" />
        </g>

        {/* PEMS Sensor Cart on Right & Glowing Green ECU Terminal Left */}
        <g transform="translate(220, 395)">
          <rect x="0" y="36" width="68" height="72" fill="#18202c" stroke="#3c4c66" strokeWidth="2" />
          <polygon points="8,36 22,6 64,6 52,36" fill="#101824" stroke="#2dd4bf" strokeWidth="2" />
          <circle cx="38" cy="21" r="24" fill="rgba(45, 212, 191, 0.16)" />
        </g>

        <g transform="translate(950, 415)">
          <rect x="0" y="0" width="76" height="92" fill="#161d28" stroke="#e8b84b" strokeWidth="2" />
          <circle cx="38" cy="24" r="6" fill="#e8b84b" />
        </g>
      </m.svg>
    </div>
  );
}

export function CutscenePlayer() {
  const activeCutsceneId = useGameStore((s) => s.activeCutsceneId);
  const activeCase = useGameStore((s) => s.activeCase);
  const finishCutscene = useGameStore((s) => s.finishCutscene);
  const { reducedMotion } = useMotionPreference();

  const cutsceneId: CutsceneId = activeCutsceneId ?? 'case_intro';
  const beats = CUTSCENE_SCRIPTS[cutsceneId];
  const [beatState, setBeatState] = useState<{ id: CutsceneId; index: number }>({
    id: cutsceneId,
    index: 0
  });
  const beatIndex = beatState.id === cutsceneId ? beatState.index : 0;

  useEffect(() => {
    if (cutsceneId === 'case_intro') {
      audioEngine.setAmbience('city');
    } else if (cutsceneId === 'scene_arrival') {
      audioEngine.setAmbience('lab');
    } else {
      audioEngine.setAmbience('room');
    }
  }, [cutsceneId]);

  const advance = useCallback(() => {
    audioEngine.playUiTick();
    if (beatIndex < beats.length - 1) {
      setBeatState({ id: cutsceneId, index: beatIndex + 1 });
    } else {
      finishCutscene();
    }
  }, [beatIndex, beats.length, cutsceneId, finishCutscene]);

  const skip = useCallback(() => {
    audioEngine.playUiTick();
    finishCutscene();
  }, [finishCutscene]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        skip();
      } else if (e.key === ' ' || e.key === 'Enter') {
        const target = e.target as HTMLElement | null;
        if (target?.tagName === 'BUTTON') return;
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [advance, skip]);

  const beat = beats[beatIndex] ?? beats[0];
  const firstSuspect = activeCase.suspects[0];

  return (
    <section
      aria-label="Story cutscene"
      className="relative flex h-screen w-screen flex-col justify-between overflow-hidden bg-canvas select-none"
    >
      {/* Visual Backdrop Layer */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {cutsceneId === 'case_intro' && (
          <>
            <m.img
              src={`${import.meta.env.BASE_URL}scenes/city-map.png`}
              alt="Aerial view of Harbor Boulevard corridor"
              initial={
                reducedMotion ? false : { scale: 1.12, x: -30, y: 12 }
              }
              animate={{ scale: 1.04, x: 18, y: -6 }}
              transition={{ duration: reducedMotion ? 0 : 9, ease: 'easeOut' }}
              className="h-full w-full object-cover opacity-80"
            />
            <OfficeRainCanvas reducedMotion={reducedMotion} />
          </>
        )}

        {cutsceneId === 'scene_arrival' && (
          <CrimeSceneBackdrop reducedMotion={reducedMotion} />
        )}

        {cutsceneId === 'interrogation_entry' && (
          <>
            <m.img
              src={`${import.meta.env.BASE_URL}scenes/interrogation-bg.png`}
              alt="Observation Room A interrogation chamber"
              initial={reducedMotion ? false : { scale: 1.12 }}
              animate={{ scale: 1.02 }}
              transition={{ duration: reducedMotion ? 0 : 7, ease: 'easeOut' }}
              className="h-full w-full object-cover"
            />
            {firstSuspect && (
              <div className="absolute inset-x-0 bottom-[22%] flex justify-center">
                <SuspectAvatar
                  suspect={firstSuspect}
                  size="stage"
                  stress={firstSuspect.initialStress}
                  reducedMotion={reducedMotion}
                />
              </div>
            )}
          </>
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_25%,rgba(5,7,11,0.82)_100%)]"
        />
      </div>

      {/* Top Cinema Letterbox Bar */}
      <header className="relative z-10 flex h-[11vh] min-h-[58px] items-center justify-between border-b border-border bg-canvas/95 px-6">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs font-semibold tracking-widest text-tungsten uppercase">
            {activeCase.caseNumber}
          </span>
          <span className="text-xs text-ink-secondary">
            Beat {beatIndex + 1} / {beats.length}
          </span>
        </div>

        <TactileButton
          variant="hud"
          onClick={skip}
          className="inline-flex items-center gap-2 px-3 py-1.5 text-xs"
        >
          <FastForward className="h-3.5 w-3.5 text-tungsten" aria-hidden="true" />
          <span>Skip cutscene</span>
          <kbd className="border border-border-strong px-1 py-0.5 font-mono text-[10px] text-ink-secondary">
            Esc
          </kbd>
        </TactileButton>
      </header>

      {/* Bottom Cinema Letterbox Caption Stage */}
      <footer className="relative z-10 border-t border-border bg-canvas/95 px-6 py-5 md:px-10">
        <div className="mx-auto flex max-w-4xl flex-col justify-between gap-4 md:flex-row md:items-end">
          <AnimatePresence mode="wait">
            <m.div
              key={`${cutsceneId}-${beatIndex}`}
              initial={reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: reducedMotion ? 1 : 0, y: -4 }}
              transition={{ duration: reducedMotion ? 0 : 0.18 }}
              className="max-w-2xl"
            >
              <p className="font-mono text-xs font-semibold tracking-wider text-tungsten uppercase">
                {beat.speaker}
              </p>
              <h1 className="mt-1 font-serif text-xl font-bold text-ink md:text-2xl">
                {beat.title}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                {beat.caption}
              </p>
            </m.div>
          </AnimatePresence>

          <TactileButton
            variant="primary"
            onClick={advance}
            className="inline-flex shrink-0 items-center gap-2 self-end px-5 py-2.5 text-sm font-semibold"
          >
            <span>{beatIndex < beats.length - 1 ? 'Continue' : 'Begin'}</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </TactileButton>
        </div>
      </footer>
    </section>
  );
}
