import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, m, useAnimate } from 'framer-motion';
import { ArrowLeft, Pin, Send, Volume2, VolumeX } from 'lucide-react';
import { useMotionPreference } from '../context/useMotionPreference';
import { useGameStore } from '../store/useGameStore';
import type { ChatMessage, Clue, Suspect } from '../types/game';
import { audioEngine } from '../utils/audioEngine';
import { SuspectAvatar } from './SuspectAvatar';
import { EvidenceDrawer } from './interrogation/EvidenceDrawer';
import { InterrogationAtmosphereCanvas } from './interrogation/InterrogationAtmosphereCanvas';
import { TranscriptModal } from './interrogation/TranscriptModal';
import { TypewriterReply } from './interrogation/TypewriterReply';
import { TactileButton } from './ui/TactileButton';

const CAMERA_LABELS: Record<string, string> = {
  s1: '01 · Liang',
  s2: '02 · Schmidt',
  s3: '03 · Neusser'
};

const STRESS_TICKS = [0, 25, 50, 75, 100] as const;

const FOLLOW_UP_POOLS: Record<string, string[]> = {
  s1: [
    'Why did that glitch disappear inside every indoor test lab?',
    'Who checked off on your engine software before US sales began?',
    'How does a cold-start glitch last for hundreds of highway miles?',
    'Did anyone on your team report those road readings to US compliance?',
    'Could a faulty sensor really cause 40x over-limit pollution?'
  ],
  s2: [
    'Why did cars still fail highway checks months after your recall?',
    'Who on the engineering side handed you those recall update notes?',
    'What did German headquarters advise before your August meeting?',
    'Were 2016 showroom approvals on the line during those talks?',
    'Did your office verify the recall patch on real highways?'
  ],
  s3: [
    'How did unapproved code pass factory sign-off across 500,000 cars?',
    'Who sat on the budget panel that turned down cleaner hardware?',
    'When did German leadership first hear about the 2014 highway tests?',
    'Why did US profit margins outrank installing better exhaust parts?',
    'Did your directorate review Oliver Schmidt’s California talking points?'
  ]
};

const CHOICES_CONTAINER_VARIANTS = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055
    }
  }
};

const CHOICE_ITEM_VARIANTS = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.16, ease: 'easeOut' as const }
  }
};

function buildDialogueChoices(
  suspect: Suspect,
  messages: ChatMessage[],
  pinnedClue: Clue | null,
  latestSuspectMsg: ChatMessage | undefined
): string[] {
  const askedSet = new Set(
    messages
      .filter((msg) => msg.sender === 'detective')
      .map((msg) => msg.text.trim().toLowerCase())
  );

  if (pinnedClue) {
    const clueChoices = [
      `Explain "${pinnedClue.title}" — it directly contradicts your alibi.`,
      `Your timeline clashes with "${pinnedClue.title}". Answer for it.`,
      `Read "${pinnedClue.title}" on the record — why are you still denying this?`
    ];
    const freshClueChoices = clueChoices.filter(
      (q) => !askedSet.has(q.trim().toLowerCase())
    );
    return (freshClueChoices.length > 0 ? freshClueChoices : clueChoices).slice(
      0,
      3
    );
  }

  const aiFollowUps = latestSuspectMsg?.telemetry?.suggestedFollowUps ?? [];
  const pool = [
    ...aiFollowUps,
    ...suspect.suggestedQuestions,
    ...(FOLLOW_UP_POOLS[suspect.id] ?? [])
  ];

  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const item of pool) {
    const normalized = item.trim().toLowerCase();
    if (!normalized || seen.has(normalized) || askedSet.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    deduped.push(item.trim());
    if (deduped.length === 3) break;
  }

  if (deduped.length < 3) {
    for (const fallback of suspect.suggestedQuestions) {
      const normalized = fallback.trim().toLowerCase();
      if (!seen.has(normalized)) {
        seen.add(normalized);
        deduped.push(fallback);
        if (deduped.length === 3) break;
      }
    }
  }

  return deduped;
}

function getStressLabel(
  stress: number,
  isBroken: boolean
): 'Stable' | 'Elevated' | 'Rattled' | 'Broken' {
  if (isBroken) return 'Broken';
  if (stress >= 75) return 'Rattled';
  if (stress >= 45) return 'Elevated';
  return 'Stable';
}

function getStressTextColor(stress: number, isBroken: boolean): string {
  if (isBroken || stress >= 75) return 'text-crimson-ink';
  if (stress >= 45) return 'text-tungsten';
  return 'text-ink';
}

function getStressFillColor(stress: number, isBroken: boolean): string {
  if (isBroken || stress >= 75) return 'bg-crimson';
  if (stress >= 45) return 'bg-tungsten';
  return 'bg-ink';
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
  const audioEnabled = useGameStore((s) => s.audioEnabled);
  const selectSuspect = useGameStore((s) => s.selectSuspect);
  const pinClue = useGameStore((s) => s.pinClue);
  const toggleAudio = useGameStore((s) => s.toggleAudio);
  const sendMessage = useGameStore((s) => s.sendMessage);
  const setPhase = useGameStore((s) => s.setPhase);
  const returnToCity = useGameStore((s) => s.returnToCity);

  const { reducedMotion, toggleReducedMotion } = useMotionPreference();

  const [inputText, setInputText] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [isEvidenceOpen, setIsEvidenceOpen] = useState(false);
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [showDemeanor, setShowDemeanor] = useState(true);
  const [largeText, setLargeText] = useState(false);
  const [tabViaKeyboard, setTabViaKeyboard] = useState(false);
  const [recoilCount, setRecoilCount] = useState(0);
  const [lieAlert, setLieAlert] = useState(false);
  const [impactFlash, setImpactFlash] = useState(false);
  const [camCutLabel, setCamCutLabel] = useState<string | null>(null);
  const [exhibitSlamTitle, setExhibitSlamTitle] = useState<string | null>(null);
  const [evidencePulse, setEvidencePulse] = useState(false);

  const [roomScope, animateRoom] = useAnimate<HTMLDivElement>();
  const [lampScope, animateLamp] = useAnimate<HTMLDivElement>();

  const flashTimerRef = useRef<number | null>(null);
  const impactTimerRef = useRef<number | null>(null);
  const camCutTimerRef = useRef<number | null>(null);
  const slamTimerRef = useRef<number | null>(null);
  const unlockPulseTimerRef = useRef<number | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const evidenceTriggerRef = useRef<HTMLButtonElement | null>(null);
  const logTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    audioEngine.setAmbience('room');
    return () => {
      audioEngine.setAmbience('none');
    };
  }, []);

  useEffect(() => {
    return () => {
      [
        flashTimerRef,
        impactTimerRef,
        camCutTimerRef,
        slamTimerRef,
        unlockPulseTimerRef
      ].forEach((ref) => {
        if (ref.current !== null) {
          window.clearTimeout(ref.current);
        }
      });
    };
  }, []);

  const activeSuspect =
    activeCase.suspects.find((s) => s.id === selectedSuspectId) ??
    activeCase.suspects[0];
  const activeSuspectId = activeSuspect.id;
  const activeStress =
    suspectStress[activeSuspectId] ?? activeSuspect.initialStress;
  const isActiveBroken = brokenSuspectIds.includes(activeSuspectId);
  const activeMessages = chatHistories[activeSuspectId] ?? [];

  const pinnedClue = pinnedClueId
    ? (activeCase.clues.find(
        (c) => c.id === pinnedClueId && unlockedClueIds.includes(c.id)
      ) ?? null)
    : null;

  const latestSuspectMessage = [...activeMessages]
    .reverse()
    .find((msg) => msg.sender === 'suspect');
  const latestReplyText =
    latestSuspectMessage?.text ?? activeSuspect.openingStatement;
  const latestMessageId = latestSuspectMessage?.id ?? activeSuspectId;
  const prevLatestId = latestSuspectMessage?.id;

  const dialogueChoices = buildDialogueChoices(
    activeSuspect,
    activeMessages,
    pinnedClue,
    latestSuspectMessage
  );

  const unlockedClueFromLatest = latestSuspectMessage?.telemetry?.unlockedClueId
    ? (activeCase.clues.find(
        (c) => c.id === latestSuspectMessage.telemetry?.unlockedClueId
      ) ?? null)
    : null;

  const closeEvidence = useCallback(() => {
    setIsEvidenceOpen(false);
    window.requestAnimationFrame(() => evidenceTriggerRef.current?.focus());
  }, []);

  const closeLog = useCallback(() => {
    setIsLogOpen(false);
    window.requestAnimationFrame(() => logTriggerRef.current?.focus());
  }, []);

  const triggerCameraCut = (suspectId: string) => {
    const camNum = suspectId === 's1' ? 'CAM 01' : suspectId === 's2' ? 'CAM 02' : 'CAM 03';
    if (!reducedMotion) {
      setCamCutLabel(camNum);
      if (camCutTimerRef.current !== null) {
        window.clearTimeout(camCutTimerRef.current);
      }
      camCutTimerRef.current = window.setTimeout(() => {
        setCamCutLabel(null);
      }, 160);
    }
  };

  const triggerContradictionEffects = () => {
    if (reducedMotion) return;

    if (roomScope.current) {
      void animateRoom(
        roomScope.current,
        {
          x: [0, -14, 14, -9, 7, -3, 2, 0],
          y: [0, 3, -3, 2, -1, 0]
        },
        { duration: 0.4, ease: 'easeOut' }
      );
    }

    if (lampScope.current) {
      void animateLamp(
        lampScope.current,
        {
          rotate: [0, 7.5, -5.5, 3.5, -1.5, 0]
        },
        { duration: 1.5, ease: 'easeOut' }
      );
    }

    setImpactFlash(true);
    if (impactTimerRef.current !== null) {
      window.clearTimeout(impactTimerRef.current);
    }
    impactTimerRef.current = window.setTimeout(() => {
      setImpactFlash(false);
    }, 90);
  };

  const dispatchQuestion = async (questionText: string) => {
    setInputError(null);
    audioEngine.playUiTick();
    const targetSuspectId = activeSuspectId;

    if (pinnedClue && !reducedMotion) {
      setExhibitSlamTitle(pinnedClue.title);
      if (slamTimerRef.current !== null) {
        window.clearTimeout(slamTimerRef.current);
      }
      slamTimerRef.current = window.setTimeout(() => {
        setExhibitSlamTitle(null);
      }, 850);
    }

    await sendMessage(questionText);

    const currentStore = useGameStore.getState();
    if (currentStore.selectedSuspectId !== targetSuspectId) {
      return;
    }

    const updatedMsgs = currentStore.chatHistories[targetSuspectId] ?? [];
    const newLatest = [...updatedMsgs]
      .reverse()
      .find((msg) => msg.sender === 'suspect');

    if (!newLatest || newLatest.id === prevLatestId) return;

    if (newLatest.telemetry?.unlockedClueId) {
      audioEngine.playClueUnlock();
      setEvidencePulse(true);
      if (unlockPulseTimerRef.current !== null) {
        window.clearTimeout(unlockPulseTimerRef.current);
      }
      unlockPulseTimerRef.current = window.setTimeout(() => {
        setEvidencePulse(false);
      }, 1500);
    }

    if (newLatest.telemetry?.lieDetected) {
      setExhibitSlamTitle(null);
      audioEngine.playContradictionSting();
      if (!reducedMotion) {
        setRecoilCount((prev) => prev + 1);
        triggerContradictionEffects();
      }
      setLieAlert(true);
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      flashTimerRef.current = window.setTimeout(() => {
        setLieAlert(false);
      }, 1600);
    }
  };

  const keyContextRef = useRef({
    isEvidenceOpen,
    isLogOpen,
    isLoading,
    dialogueChoices,
    suspects: activeCase.suspects,
    activeSuspectId,
    dispatchQuestion,
    selectSuspect,
    toggleReducedMotion
  });

  useEffect(() => {
    keyContextRef.current = {
      isEvidenceOpen,
      isLogOpen,
      isLoading,
      dialogueChoices,
      suspects: activeCase.suspects,
      activeSuspectId,
      dispatchQuestion,
      selectSuspect,
      toggleReducedMotion
    };
  });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const ctx = keyContextRef.current;
      if (ctx.isEvidenceOpen || ctx.isLogOpen) return;

      const target = event.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (inInput) return;

      const key = event.key.toLowerCase();
      if (key === 'e') {
        event.preventDefault();
        audioEngine.playPaperFlip();
        setIsEvidenceOpen(true);
      } else if (key === 'l') {
        event.preventDefault();
        audioEngine.playUiTick();
        setIsLogOpen(true);
      } else if (key === 'm') {
        event.preventDefault();
        ctx.toggleReducedMotion();
      } else if (event.key === '1' && !ctx.isLoading && ctx.dialogueChoices[0]) {
        event.preventDefault();
        void ctx.dispatchQuestion(ctx.dialogueChoices[0]);
      } else if (event.key === '2' && !ctx.isLoading && ctx.dialogueChoices[1]) {
        event.preventDefault();
        void ctx.dispatchQuestion(ctx.dialogueChoices[1]);
      } else if (event.key === '3' && !ctx.isLoading && ctx.dialogueChoices[2]) {
        event.preventDefault();
        void ctx.dispatchQuestion(ctx.dialogueChoices[2]);
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        const idx = ctx.suspects.findIndex(
          (s) => s.id === ctx.activeSuspectId
        );
        if (idx === -1) return;
        const delta = event.key === 'ArrowRight' ? 1 : -1;
        const nextIdx =
          (idx + delta + ctx.suspects.length) % ctx.suspects.length;
        const nextId = ctx.suspects[nextIdx].id;
        audioEngine.playUiTick();
        setTabViaKeyboard(true);
        setInputError(null);
        setLieAlert(false);
        triggerCameraCut(nextId);
        ctx.selectSuspect(nextId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoading) return;

    const trimmed = inputText.trim();
    if (!trimmed && !pinnedClue) {
      setInputError(
        'Enter a question below or pick one of the three prompts above.'
      );
      inputRef.current?.focus();
      return;
    }

    const payload =
      trimmed ||
      `Explain "${pinnedClue?.title}" — it directly contradicts your statement.`;
    setInputText('');
    void dispatchQuestion(payload);
  };

  const handleQuickQuestion = (question: string) => {
    if (isLoading) return;
    void dispatchQuestion(question);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-canvas text-ink select-none">
      {/* Stable Room Container (imperative shake via useAnimate, zero DOM remount) */}
      <div
        ref={roomScope}
        className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-canvas"
      >
        <img
          src={`${import.meta.env.BASE_URL}scenes/interrogation-bg.png`}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-85"
        />

        {/* Swinging Tungsten Overhead Spotlight Cone (Arc + Follow-Through) */}
        <div
          ref={lampScope}
          aria-hidden="true"
          style={{
            transformOrigin: 'top center',
            background:
              isActiveBroken || activeStress >= 75
                ? 'conic-gradient(from 160deg at 50% 0%, transparent 0deg, oklch(0.74 0.17 22 / 0.14) 16deg, oklch(0.82 0.14 82 / 0.12) 24deg, transparent 40deg)'
                : 'conic-gradient(from 160deg at 50% 0%, transparent 0deg, oklch(0.82 0.14 82 / 0.17) 20deg, transparent 40deg)'
          }}
          className="pointer-events-none absolute top-[13%] left-1/2 z-10 h-[72%] w-[780px] -translate-x-1/2"
        />

        {/* Atmospheric Lamp-Cone Dust Motes */}
        <InterrogationAtmosphereCanvas
          reducedMotion={reducedMotion}
          stress={activeStress}
          isBroken={isActiveBroken}
        />

        <div className="noir-vignette absolute inset-0 z-10" aria-hidden="true" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-60 bg-linear-to-t from-canvas via-canvas/75 to-transparent"
        />

        {/* Contradiction Hit-Stop / Impact Flash */}
        <AnimatePresence>
          {impactFlash && (
            <m.div
              aria-hidden="true"
              initial={{ opacity: 0.35 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="pointer-events-none absolute inset-0 z-20 bg-crimson/25"
            />
          )}
        </AnimatePresence>

        {/* CCTV Camera Cut Flash */}
        <AnimatePresence>
          {camCutLabel && (
            <m.div
              aria-hidden="true"
              initial={{ opacity: 0.75 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-canvas/55"
            >
              <div className="border border-tungsten/80 bg-well px-4 py-1.5 font-mono text-xs font-semibold tracking-widest text-tungsten">
                SWITCHING FEED · {camCutLabel}
              </div>
            </m.div>
          )}
        </AnimatePresence>

        {(isActiveBroken || activeStress >= 75) && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 border-2 border-crimson/75"
          />
        )}

        {/* TOP HUD */}
        <header className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/95 px-4 py-2 sm:px-5">
          <div className="flex shrink-0 items-center gap-2">
            <TactileButton
              variant="hud"
              onClick={() => {
                audioEngine.playUiTick();
                returnToCity();
              }}
              aria-label="Back to city map"
              className="inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1.5 text-xs whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>City</span>
            </TactileButton>

            <nav
              aria-label="Suspect cameras"
              className="flex shrink-0 items-center gap-0.5 border-l border-border pl-2"
            >
              {activeCase.suspects.map((suspect, index) => {
                const isSelected = suspect.id === activeSuspect.id;
                const isBroken = brokenSuspectIds.includes(suspect.id);
                const label =
                  CAMERA_LABELS[suspect.id] ?? `0${index + 1} · ${suspect.name}`;

                return (
                  <button
                    key={suspect.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      if (suspect.id === activeSuspectId) return;
                      audioEngine.playUiTick();
                      setTabViaKeyboard(false);
                      setInputError(null);
                      setLieAlert(false);
                      triggerCameraCut(suspect.id);
                      selectSuspect(suspect.id);
                    }}
                    className={`relative shrink-0 cursor-pointer rounded-none px-2 py-1.5 text-xs whitespace-nowrap transition-colors duration-75 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-hidden ${
                      isSelected
                        ? 'bg-well font-semibold text-ink'
                        : 'text-ink-secondary hover:bg-well/60 hover:text-ink'
                    }`}
                  >
                    {label}
                    {isBroken && (
                      <span className="ml-1 font-semibold text-crimson-ink">
                        · Broken
                      </span>
                    )}
                    {isSelected && (
                      <m.span
                        layoutId="cam-indicator"
                        transition={
                          reducedMotion || tabViaKeyboard
                            ? { duration: 0 }
                            : { type: 'spring', bounce: 0, duration: 0.22 }
                        }
                        className="absolute inset-x-0 bottom-0 h-0.5 bg-tungsten"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* GPU-Composited Stress Scale */}
          <div className="flex shrink-0 items-center border-x border-border px-2.5 py-0.5">
            <div className="w-32 lg:w-40">
              <div className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
                <span className="text-ink-secondary">
                  Stress · {getStressLabel(activeStress, isActiveBroken)}
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums ${getStressTextColor(activeStress, isActiveBroken)}`}
                >
                  {activeStress}%
                </span>
              </div>

              <div className="relative mt-1 h-2 w-full overflow-hidden border border-border bg-well">
                <m.div
                  initial={false}
                  animate={{ scaleX: activeStress / 100 }}
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', bounce: 0, duration: 0.26 }
                  }
                  style={{ transformOrigin: 'left' }}
                  className={`h-full w-full ${getStressFillColor(activeStress, isActiveBroken)}`}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-0.5 -bottom-0.5 w-0.5 bg-ink"
                  style={{ left: `${activeSuspect.breakingThreshold}%` }}
                />
              </div>

              <div
                aria-hidden="true"
                className="mt-0.5 flex justify-between font-mono text-[9px] text-ink-muted"
              >
                {STRESS_TICKS.map((tick) => (
                  <span key={tick}>{tick}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 text-xs">
            <m.div
              animate={
                evidencePulse && !reducedMotion
                  ? { scale: [1, 1.08, 1] }
                  : { scale: 1 }
              }
              transition={{ duration: 0.45, repeat: evidencePulse ? 2 : 0 }}
            >
              <TactileButton
                ref={evidenceTriggerRef}
                variant="hud"
                onClick={() => {
                  setIsLogOpen(false);
                  if (isEvidenceOpen) {
                    closeEvidence();
                  } else {
                    audioEngine.playPaperFlip();
                    setIsEvidenceOpen(true);
                  }
                }}
                className={`inline-flex shrink-0 items-center gap-1 px-2 py-1.5 whitespace-nowrap focus-visible:ring-tungsten ${
                  pinnedClue || evidencePulse
                    ? 'border-tungsten bg-tungsten/15 text-tungsten hover:bg-tungsten hover:text-well'
                    : ''
                }`}
              >
                <span>
                  Evidence{' '}
                  <span className="font-mono tabular-nums">
                    {unlockedClueIds.length}/{activeCase.clues.length}
                  </span>
                </span>
                <kbd className="border border-border bg-surface px-1 font-mono text-[10px] text-ink-secondary">
                  E
                </kbd>
              </TactileButton>
            </m.div>

            <TactileButton
              ref={logTriggerRef}
              variant="hud"
              onClick={() => {
                setIsEvidenceOpen(false);
                if (isLogOpen) {
                  closeLog();
                } else {
                  audioEngine.playUiTick();
                  setIsLogOpen(true);
                }
              }}
              className="inline-flex shrink-0 items-center gap-1 px-2 py-1.5 whitespace-nowrap"
            >
              <span>Transcript</span>
              <kbd className="border border-border bg-surface px-1 font-mono text-[10px] text-ink-secondary">
                L
              </kbd>
            </TactileButton>

            <TactileButton
              variant="hud"
              role="switch"
              aria-checked={!reducedMotion}
              onClick={toggleReducedMotion}
              className="shrink-0 px-2 py-1.5 whitespace-nowrap text-ink-secondary hover:text-ink"
            >
              Motion: <span className="text-ink">{reducedMotion ? 'Off' : 'On'}</span>
            </TactileButton>

            <TactileButton
              variant="hud"
              role="switch"
              aria-checked={audioEnabled}
              onClick={toggleAudio}
              aria-label={`Sound ${audioEnabled ? 'On' : 'Off'}`}
              className="inline-flex shrink-0 items-center gap-1 px-2 py-1.5 whitespace-nowrap text-ink-secondary hover:text-ink"
            >
              {audioEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-ink" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              )}
              <span className="text-ink">{audioEnabled ? 'On' : 'Off'}</span>
            </TactileButton>

            <div className="border-l border-border pl-1.5">
              <TactileButton
                variant="danger"
                onClick={() => {
                  audioEngine.playUiTick();
                  setPhase('accusation');
                }}
                className="shrink-0 px-2.5 py-1.5 whitespace-nowrap"
              >
                Make accusation
              </TactileButton>
            </div>
          </div>
        </header>

        {/* CENTER STAGE: Backlit Noir Silhouette */}
        <div className="relative z-10 flex flex-1 items-end justify-center overflow-hidden pb-1">
          <SuspectAvatar
            suspect={activeSuspect}
            size="stage"
            stress={activeStress}
            isBroken={isActiveBroken}
            recoilKey={recoilCount}
            reducedMotion={reducedMotion}
          />
        </div>

        {/* BOTTOM DIALOGUE DECK */}
        <section
          aria-label="Interrogation dialogue"
          className="relative z-20 mx-auto w-full max-w-4xl px-6 pb-4 sm:px-8 sm:pb-5"
        >
          {/* Floating Exhibit Slam Stamp */}
          <AnimatePresence>
            {exhibitSlamTitle && (
              <m.div
                key={exhibitSlamTitle}
                initial={{ opacity: 0, scale: 1.32, y: -12, rotate: -3 }}
                animate={{ opacity: 1, scale: 1, y: 0, rotate: -1.5 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                className="pointer-events-none absolute right-6 bottom-full mb-2 border border-tungsten bg-surface px-4 py-1.5 text-xs font-semibold text-tungsten sm:right-8"
              >
                Exhibit presented · {exhibitSlamTitle}
              </m.div>
            )}
          </AnimatePresence>

          {/* Floating Contradiction Stamp */}
          <AnimatePresence>
            {lieAlert && (
              <m.div
                role="status"
                initial={
                  reducedMotion
                    ? { opacity: 1, scale: 1, rotate: 0 }
                    : { opacity: 0, scale: 1.38, y: 6, rotate: -3 }
                }
                animate={{ opacity: 1, scale: 1, y: 0, rotate: -1.5 }}
                exit={{ opacity: reducedMotion ? 1 : 0 }}
                transition={
                  reducedMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 480, damping: 22 }
                }
                className="pointer-events-none absolute bottom-full left-6 mb-2 border border-crimson bg-surface px-4 py-1.5 text-xs font-semibold text-crimson-ink sm:left-8"
              >
                Contradiction detected in suspect statement
              </m.div>
            )}
          </AnimatePresence>

          <div
            className={`border border-l-4 bg-surface ${
              latestSuspectMessage?.telemetry?.lieDetected
                ? 'border-crimson border-l-crimson'
                : 'border-border-strong border-l-tungsten'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-well px-4 py-2.5">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span className="font-display text-lg font-semibold text-ink">
                  {activeSuspect.name}
                </span>
                <span className="text-xs text-ink-secondary">
                  {activeSuspect.role}
                </span>
                {isActiveBroken && (
                  <span className="text-xs font-semibold text-crimson-ink">
                    · Broken
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {latestSuspectMessage?.telemetry && (
                  <>
                    <span
                      className={`mr-1 font-mono font-semibold tabular-nums ${
                        latestSuspectMessage.telemetry.stressDelta >= 30
                          ? 'text-crimson-ink'
                          : latestSuspectMessage.telemetry.stressDelta > 0
                            ? 'text-tungsten'
                            : 'text-ink-secondary'
                      }`}
                    >
                      {latestSuspectMessage.telemetry.stressDelta >= 0
                        ? `+${latestSuspectMessage.telemetry.stressDelta}`
                        : latestSuspectMessage.telemetry.stressDelta}
                      % stress
                    </span>
                    {latestSuspectMessage.telemetry.lieDetected && (
                      <span className="mr-1 font-semibold text-crimson-ink">
                        Lie detected
                      </span>
                    )}
                  </>
                )}

                <button
                  type="button"
                  role="switch"
                  aria-checked={largeText}
                  onClick={() => {
                    audioEngine.playUiTick();
                    setLargeText((prev) => !prev);
                  }}
                  className="cursor-pointer rounded-none border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary transition-colors duration-75 hover:border-ink hover:text-ink active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-hidden"
                >
                  Text: <span className="text-ink">{largeText ? 'Large' : 'Normal'}</span>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={showDemeanor}
                  onClick={() => {
                    audioEngine.playUiTick();
                    setShowDemeanor((prev) => !prev);
                  }}
                  className="cursor-pointer rounded-none border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary transition-colors duration-75 hover:border-ink hover:text-ink active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-hidden"
                >
                  Demeanor:{' '}
                  <span className="text-ink">{showDemeanor ? 'On' : 'Off'}</span>
                </button>
              </div>
            </div>

            <TypewriterReply
              messageId={latestMessageId}
              replyText={latestReplyText}
              isLoading={isLoading}
              largeText={largeText}
              reducedMotion={reducedMotion}
              unlockedClueTitle={unlockedClueFromLatest?.title ?? null}
              showDemeanor={showDemeanor}
              demeanor={latestSuspectMessage?.telemetry?.demeanor}
            />
          </div>

          <div className="border-x border-b border-border-strong bg-surface">
            {pinnedClue && (
              <div className="flex items-center justify-between gap-2 border-b border-border bg-tungsten/12 px-4 py-2 text-xs">
                <span className="flex items-center gap-2 font-semibold text-tungsten">
                  <Pin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Presenting evidence: {pinnedClue.title}
                </span>
                <button
                  type="button"
                  onClick={() => pinClue(null)}
                  aria-label="Unpin clue"
                  className="cursor-pointer rounded-none border border-border bg-well px-2 py-0.5 text-xs font-medium text-ink transition-colors duration-75 hover:border-crimson hover:bg-crimson active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-hidden"
                >
                  Remove
                </button>
              </div>
            )}

            {/* Staggered Dialogue Choices (dealt in after each response) */}
            <m.div
              key={`${latestMessageId}-${pinnedClueId ?? 'none'}`}
              initial={reducedMotion ? false : 'hidden'}
              animate="visible"
              variants={CHOICES_CONTAINER_VARIANTS}
              className="grid grid-cols-1 divide-y divide-border border-b border-border md:grid-cols-3 md:divide-x md:divide-y-0"
            >
              {dialogueChoices.map((question, index) => (
                <m.button
                  key={`${index}-${question}`}
                  type="button"
                  variants={reducedMotion ? undefined : CHOICE_ITEM_VARIANTS}
                  disabled={isLoading}
                  onClick={() => handleQuickQuestion(question)}
                  className="group cursor-pointer rounded-none px-3.5 py-2.5 text-left text-xs leading-snug text-ink transition-colors duration-75 hover:bg-ink hover:text-canvas active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-tungsten focus-visible:outline-hidden focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <kbd className="mr-2 inline-block border border-border bg-well px-1 font-mono text-[10px] font-semibold text-tungsten group-hover:border-crimson group-hover:bg-canvas group-hover:text-crimson-ink">
                    {index + 1}
                  </kbd>
                  {question}
                </m.button>
              ))}
            </m.div>

            <form onSubmit={handleSubmit} className="bg-well px-4 py-2.5">
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                <label
                  htmlFor="interrogation-query"
                  className="shrink-0 text-xs font-medium text-ink-secondary"
                >
                  {pinnedClue ? 'Confrontation prompt' : 'Custom question'}
                </label>

                <div className="flex flex-1 items-stretch border border-border bg-canvas focus-within:border-ink">
                  <input
                    ref={inputRef}
                    id="interrogation-query"
                    type="text"
                    maxLength={400}
                    value={inputText}
                    onChange={(event) => {
                      setInputText(event.target.value);
                      if (inputError) setInputError(null);
                    }}
                    disabled={isLoading}
                    placeholder={
                      pinnedClue
                        ? `Press ${activeSuspect.name} on ${pinnedClue.title}…`
                        : `Type a question for ${activeSuspect.name}…`
                    }
                    className="flex-1 rounded-none bg-transparent px-3 py-2 text-sm text-ink placeholder-ink-muted focus:outline-hidden disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-none border-l border-border px-5 py-2 text-xs font-semibold transition-colors duration-75 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-tungsten focus-visible:outline-hidden focus-visible:ring-inset ${
                      pinnedClue
                        ? 'bg-crimson text-ink hover:bg-ink hover:text-canvas'
                        : 'bg-ink text-canvas hover:bg-crimson hover:text-ink'
                    }`}
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isLoading
                        ? 'Sending…'
                        : pinnedClue
                          ? 'Confront suspect'
                          : 'Ask question'}
                    </span>
                  </button>
                </div>
              </div>

              {inputError && (
                <p role="status" className="mt-1.5 text-xs text-tungsten">
                  {inputError}
                </p>
              )}
            </form>
          </div>
        </section>
      </div>

      <EvidenceDrawer
        isOpen={isEvidenceOpen}
        onClose={closeEvidence}
        clues={activeCase.clues}
        unlockedClueIds={unlockedClueIds}
        pinnedClueId={pinnedClueId}
        activeSuspectName={activeSuspect.name}
        reducedMotion={reducedMotion}
        onPinClue={pinClue}
      />

      <TranscriptModal
        isOpen={isLogOpen}
        onClose={closeLog}
        activeSuspectName={activeSuspect.name}
        messages={activeMessages}
        clues={activeCase.clues}
        reducedMotion={reducedMotion}
      />
    </div>
  );
}
