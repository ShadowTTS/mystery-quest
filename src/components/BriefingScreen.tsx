import { useCallback, useEffect, useRef, useState } from 'react';
import { m } from 'framer-motion';
import { Volume2, VolumeX, X } from 'lucide-react';
import { useMotionPreference } from '../context/useMotionPreference';
import { useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audioEngine';
import { OfficeRainCanvas } from './OfficeRainCanvas';
import { ModalShell } from './ui/ModalShell';
import { TactileButton } from './ui/TactileButton';

export function BriefingScreen() {
  const collectedFieldClueIds = useGameStore((s) => s.collectedFieldClueIds);
  const unlockedClueIds = useGameStore((s) => s.unlockedClueIds);
  const brokenSuspectIds = useGameStore((s) => s.brokenSuspectIds);
  const chatHistories = useGameStore((s) => s.chatHistories);
  const decisionHistory = useGameStore((s) => s.decisionHistory);
  const seenCutscenes = useGameStore((s) => s.seenCutscenes);
  const resetGame = useGameStore((s) => s.resetGame);
  const startCutscene = useGameStore((s) => s.startCutscene);
  const audioEnabled = useGameStore((s) => s.audioEnabled);
  const toggleAudio = useGameStore((s) => s.toggleAudio);
  const setPhase = useGameStore((s) => s.setPhase);
  const { reducedMotion, toggleReducedMotion } = useMotionPreference();

  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);

  const primaryTitleBtnRef = useRef<HTMLButtonElement | null>(null);
  const titleCityBtnRef = useRef<HTMLButtonElement | null>(null);
  const titleNewGameBtnRef = useRef<HTMLButtonElement | null>(null);
  const titleHowToPlayRef = useRef<HTMLButtonElement | null>(null);
  const lastHowToTriggerRef = useRef<HTMLButtonElement | null>(null);
  const howToCloseRef = useRef<HTMLButtonElement | null>(null);

  const hasProgress =
    collectedFieldClueIds.length > 0 ||
    unlockedClueIds.length > 0 ||
    brokenSuspectIds.length > 0 ||
    decisionHistory.length > 1 ||
    Object.values(chatHistories).some((msgs) => msgs.length > 1);

  useEffect(() => {
    audioEngine.setAmbience('office');
    return () => {
      audioEngine.setAmbience('none');
    };
  }, []);

  const openHowToPlay = (trigger: HTMLButtonElement | null) => {
    audioEngine.playPaperFlip();
    lastHowToTriggerRef.current = trigger;
    setIsHowToPlayOpen(true);
  };

  const closeHowToPlay = useCallback(() => {
    setIsHowToPlayOpen(false);
    const trigger = lastHowToTriggerRef.current;
    if (trigger) {
      window.requestAnimationFrame(() => trigger.focus());
    }
  }, []);

  const enterCity = useCallback(() => {
    audioEngine.playUiTick();
    if (!seenCutscenes.includes('case_intro')) {
      startCutscene('case_intro', 'explore');
    } else {
      setPhase('explore');
    }
  }, [seenCutscenes, setPhase, startCutscene]);

  const continueCase = useCallback(() => {
    audioEngine.playUiTick();
    const canResumeInterrogation =
      collectedFieldClueIds.length >= 3 &&
      seenCutscenes.includes('interrogation_entry');
    setPhase(canResumeInterrogation ? 'interrogation' : 'explore');
  }, [collectedFieldClueIds.length, seenCutscenes, setPhase]);

  const startNewGame = useCallback(() => {
    audioEngine.playUiTick();
    resetGame();
    startCutscene('case_intro', 'explore');
  }, [resetGame, startCutscene]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isHowToPlayOpen) return;

      const target = event.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (inInput) return;

      if (event.key.toLowerCase() === 'm') {
        event.preventDefault();
        toggleReducedMotion();
        return;
      }

      const orderedTitleButtons = [
        primaryTitleBtnRef.current,
        titleCityBtnRef.current,
        titleNewGameBtnRef.current,
        titleHowToPlayRef.current
      ].filter((btn): btn is HTMLButtonElement => Boolean(btn));

      if (orderedTitleButtons.length === 0) return;
      const idx = orderedTitleButtons.indexOf(
        document.activeElement as HTMLButtonElement
      );

      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
        event.preventDefault();
        const next = idx === -1 ? 0 : (idx + 1) % orderedTitleButtons.length;
        orderedTitleButtons[next].focus();
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
        event.preventDefault();
        const prev =
          idx === -1
            ? 0
            : (idx - 1 + orderedTitleButtons.length) %
              orderedTitleButtons.length;
        orderedTitleButtons[prev].focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isHowToPlayOpen, toggleReducedMotion]);

  return (
    <div className="relative flex h-screen w-screen flex-col justify-between overflow-hidden bg-canvas text-ink select-none">
      {/* Detective Office Window Backdrop */}
      <m.div
        aria-hidden="true"
        initial={reducedMotion ? false : { opacity: 0, scale: 1.03 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: reducedMotion ? 0 : 0.24, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        <img
          src={`${import.meta.env.BASE_URL}scenes/title-bg.png`}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center opacity-90"
        />
        <OfficeRainCanvas reducedMotion={reducedMotion} />
        <div className="noir-title-scrim absolute inset-0" />
      </m.div>

      <div className="noir-vignette absolute inset-0 z-10" aria-hidden="true" />

      {/* Top HUD */}
      <header className="pointer-events-none relative z-20 flex items-center justify-end gap-2 px-8 py-5 sm:px-12">
        <div className="pointer-events-auto flex items-center gap-2 text-xs">
          <TactileButton
            variant="secondary"
            role="switch"
            aria-checked={audioEnabled}
            aria-label={`Sound ${audioEnabled ? 'On' : 'Off'}`}
            onClick={toggleAudio}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-ink-secondary hover:text-ink"
          >
            {audioEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-ink" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            )}
            <span className="text-ink">{audioEnabled ? 'On' : 'Off'}</span>
          </TactileButton>

          <TactileButton
            variant="secondary"
            role="switch"
            aria-checked={!reducedMotion}
            onClick={toggleReducedMotion}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-ink-secondary hover:text-ink"
          >
            <span>
              Motion:{' '}
              <span className="text-ink">{reducedMotion ? 'Off' : 'On'}</span>
            </span>
            <kbd className="border border-border bg-well px-1 font-mono text-[10px] text-ink-secondary">
              M
            </kbd>
          </TactileButton>
        </div>
      </header>

      {/* Main Title Stage */}
      <main className="relative z-20 flex-1">
        <div className="flex h-full w-full items-end px-8 pb-10 sm:px-12 sm:pb-12">
          <div className="max-w-xl">
            <div className="mb-5 h-0.5 w-10 bg-tungsten" aria-hidden="true" />

            <h1 className="font-display text-6xl leading-[0.88] font-semibold tracking-tight text-ink sm:text-7xl lg:text-8xl">
              Mystery
              <br />
              Quest
            </h1>

            <p className="mt-5 max-w-xl font-display text-base italic text-ink-secondary sm:text-lg">
              Real environmental scandals. Live street investigation. Break the cover-up.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {hasProgress ? (
                <>
                  <TactileButton
                    ref={primaryTitleBtnRef}
                    variant="primary"
                    onClick={continueCase}
                    className="px-7 py-3.5 text-sm tracking-wide"
                  >
                    Continue case
                  </TactileButton>

                  <TactileButton
                    ref={titleCityBtnRef}
                    variant="secondary"
                    onClick={enterCity}
                    className="px-5 py-3.5 text-sm"
                  >
                    Explore city
                  </TactileButton>

                  <TactileButton
                    ref={titleNewGameBtnRef}
                    variant="secondary"
                    onClick={startNewGame}
                    className="px-5 py-3.5 text-sm"
                  >
                    New game
                  </TactileButton>
                </>
              ) : (
                <TactileButton
                  ref={primaryTitleBtnRef}
                  variant="primary"
                  onClick={enterCity}
                  className="px-7 py-3.5 text-sm tracking-wide"
                >
                  Enter city
                </TactileButton>
              )}

              <TactileButton
                ref={titleHowToPlayRef}
                variant="secondary"
                onClick={() => openHowToPlay(titleHowToPlayRef.current)}
                className="px-6 py-3.5 text-sm"
              >
                How to play
              </TactileButton>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-20 flex items-center justify-between px-8 py-3.5 text-xs text-ink-secondary sm:px-12">
        <span>Environmental Crimes Division</span>
        <span className="font-mono text-[11px] text-ink-secondary">
          ↑↓ Navigate · Enter Select · M Motion
        </span>
      </footer>

      <ModalShell
        isOpen={isHowToPlayOpen}
        onClose={closeHowToPlay}
        variant="center"
        labelledBy="how-to-play-heading"
        reducedMotion={reducedMotion}
        initialFocusRef={howToCloseRef}
        panelClassName="w-full max-w-lg rounded-none border border-border-strong bg-surface select-text"
      >
        <div className="flex items-center justify-between border-b border-border bg-well px-5 py-3.5">
          <h2
            id="how-to-play-heading"
            className="font-display text-base font-semibold text-ink"
          >
            How to play
          </h2>
          <TactileButton
            ref={howToCloseRef}
            variant="close"
            onClick={closeHowToPlay}
            aria-label="Close instructions"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs"
          >
            <span>Close</span>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </TactileButton>
        </div>

        <div className="divide-y divide-border">
          <div className="p-5">
            <div className="text-xs font-semibold text-tungsten">
              1. Walk the city &amp; investigate the scene
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              Walk with WASD, Arrow keys, or click along rain-slicked Harbor
              Blvd into Industrial Test Bay 04. Press E near stations to inspect
              and log 3 physical exhibits into your Evidence Locker.
            </p>
          </div>

          <div className="p-5">
            <div className="text-xs font-semibold text-tungsten">
              2. Enter interrogation &amp; expose lies
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              Once all 3 exhibits are bagged, return to Precinct Entry (or press
              F) to question suspects under the tungsten lamp and confront their
              alibis with matching evidence.
            </p>
          </div>

          <div className="p-5">
            <div className="text-xs font-semibold text-crimson-ink">
              3. Indict the true architect
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              When you hold the signed executive directive, open Make accusation
              to indict the culprit and inspect your full decision circuit.
            </p>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
