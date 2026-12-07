import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import {
  CheckCircle2,
  ClipboardList,
  DoorOpen,
  FileSearch,
  MapPin,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { useMotionPreference } from '../context/useMotionPreference';
import { useGameStore } from '../store/useGameStore';
import type { Clue } from '../types/game';
import { audioEngine } from '../utils/audioEngine';
import {
  getZoneInfo,
  type WorldInteractable,
  type WorldZoneId
} from '../utils/worldMapData';
import { CityExplorationCanvas } from './CityExplorationCanvas';
import { ClueIcon } from './ClueIcon';
import { ModalShell } from './ui/ModalShell';
import { TactileButton } from './ui/TactileButton';

export function ExploreWorldScreen() {
  const activeCase = useGameStore((s) => s.activeCase);
  const playerPos = useGameStore((s) => s.playerPos);
  const collectedFieldClueIds = useGameStore((s) => s.collectedFieldClueIds);
  const unlockedClueIds = useGameStore((s) => s.unlockedClueIds);
  const seenCutscenes = useGameStore((s) => s.seenCutscenes);
  const audioEnabled = useGameStore((s) => s.audioEnabled);

  const setPhase = useGameStore((s) => s.setPhase);
  const setBriefingView = useGameStore((s) => s.setBriefingView);
  const setPlayerPos = useGameStore((s) => s.setPlayerPos);
  const collectFieldClue = useGameStore((s) => s.collectFieldClue);
  const startCutscene = useGameStore((s) => s.startCutscene);
  const toggleAudio = useGameStore((s) => s.toggleAudio);
  const { reducedMotion, toggleReducedMotion } = useMotionPreference();

  const [zoneInfo, setZoneInfo] = useState<{ id: WorldZoneId; label: string }>(
    () => {
      const z = getZoneInfo(playerPos.x, playerPos.y);
      return { id: z.id, label: z.label };
    }
  );
  const [inspectingClue, setInspectingClue] = useState<Clue | null>(null);
  const [isLockerOpen, setIsLockerOpen] = useState(false);
  const [nearbyItem, setNearbyItem] = useState<WorldInteractable | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    title: string;
    body: string;
  } | null>(null);

  const clueModalBtnRef = useRef<HTMLButtonElement | null>(null);
  const lockerCloseRef = useRef<HTMLButtonElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const requiredFieldClues = activeCase.clues.filter(
    (c) => c.unlockedByDefault
  );
  const collectedCount = requiredFieldClues.filter((c) =>
    collectedFieldClueIds.includes(c.id)
  ).length;
  const allFieldCluesReady = collectedCount >= requiredFieldClues.length;

  useEffect(() => {
    const z = getZoneInfo(playerPos.x, playerPos.y);
    audioEngine.setAmbience(z.id === 'emissions_bay' ? 'lab' : 'city');
    return () => {
      audioEngine.setAmbience('none');
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [playerPos.x, playerPos.y]);

  const showToast = useCallback((title: string, body: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setStatusNotice({ title, body });
    toastTimerRef.current = window.setTimeout(() => {
      setStatusNotice(null);
      toastTimerRef.current = null;
    }, 5200);
  }, []);

  const enterPrecinctInterrogation = useCallback(() => {
    audioEngine.playDoorLatch();
    if (!seenCutscenes.includes('interrogation_entry')) {
      startCutscene('interrogation_entry', 'interrogation');
    } else {
      setPhase('interrogation');
    }
  }, [seenCutscenes, setPhase, startCutscene]);

  const handleEnterPlantGate = useCallback(() => {
    if (!seenCutscenes.includes('scene_arrival')) {
      startCutscene('scene_arrival', 'explore');
    }
  }, [seenCutscenes, startCutscene]);

  const handleInteract = useCallback(
    (item: WorldInteractable) => {
      if (item.kind === 'clue' && item.clueId) {
        const clue = activeCase.clues.find((c) => c.id === item.clueId) ?? null;
        if (clue) {
          audioEngine.playInspectChime();
          setInspectingClue(clue);
        }
        return;
      }

      if (item.kind === 'door') {
        if (allFieldCluesReady) {
          enterPrecinctInterrogation();
        } else {
          const remaining = requiredFieldClues.length - collectedCount;
          audioEngine.playUiTick();
          showToast(
            'Interrogation Wing Locked — Collect Field Proof First',
            `You need ${remaining} more exhibit${remaining === 1 ? '' : 's'} from Industrial Test Bay 04 before interrogating suspects (${collectedCount}/${requiredFieldClues.length} logged).`
          );
        }
        return;
      }

      if (item.kind === 'lore' && item.loreTitle && item.loreBody) {
        audioEngine.playPaperFlip();
        showToast(item.loreTitle, item.loreBody);
      }
    },
    [
      activeCase.clues,
      allFieldCluesReady,
      collectedCount,
      enterPrecinctInterrogation,
      requiredFieldClues.length,
      showToast
    ]
  );

  // Keyboard shortcuts: M Motion, F Quick-enter Precinct when 3/3 ready, Esc close notices
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (inspectingClue || isLockerOpen) return;
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;

      const k = e.key.toLowerCase();
      if (k === 'm') {
        audioEngine.playUiTick();
        toggleReducedMotion();
      } else if (k === 'f' && allFieldCluesReady) {
        e.preventDefault();
        enterPrecinctInterrogation();
      } else if (e.key === 'Escape' && statusNotice) {
        setStatusNotice(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    allFieldCluesReady,
    enterPrecinctInterrogation,
    inspectingClue,
    isLockerOpen,
    statusNotice,
    toggleReducedMotion
  ]);

  const handleBagInspectingClue = () => {
    if (!inspectingClue) return;
    const wasAlready = collectedFieldClueIds.includes(inspectingClue.id);
    if (!wasAlready) {
      collectFieldClue(inspectingClue.id);
      const nextCount = collectedCount + 1;
      if (nextCount >= requiredFieldClues.length) {
        showToast(
          'All Scene Exhibits Logged (3/3)',
          'Walk east back to the Precinct Interrogation Door (or press F) to confront the suspects.'
        );
      }
    }
    setInspectingClue(null);
  };

  const handleZoneChange = useCallback((id: WorldZoneId, label: string) => {
    setZoneInfo({ id, label });
  }, []);

  const objectiveText = allFieldCluesReady
    ? 'Return east to Precinct Entry (or press F) to interrogate suspects'
    : zoneInfo.id === 'emissions_bay'
      ? `Search Industrial Test Bay 04 for physical evidence (${collectedCount}/${requiredFieldClues.length})`
      : 'Walk west down Harbor Blvd into Industrial Test Bay 04';

  const isInspectingCollected = inspectingClue
    ? collectedFieldClueIds.includes(inspectingClue.id)
    : false;

  return (
    <div
      data-player-x={playerPos.x}
      data-player-y={playerPos.y}
      className="relative h-screen w-screen overflow-hidden bg-canvas select-none"
    >
      <CityExplorationCanvas
        initialPos={playerPos}
        collectedClueIds={collectedFieldClueIds}
        reducedMotion={reducedMotion}
        paused={Boolean(inspectingClue || isLockerOpen)}
        onPositionSync={setPlayerPos}
        onZoneChange={handleZoneChange}
        onEnterPlantGate={handleEnterPlantGate}
        onInteract={handleInteract}
        onNearbyChange={setNearbyItem}
      />

      {/* Safe-area Top HUD */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 px-4 py-3 md:px-6">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <TactileButton
            variant="hud"
            onClick={() => {
              audioEngine.playUiTick();
              setBriefingView('title');
              setPhase('briefing');
            }}
            className="px-3 py-1.5 font-display text-sm font-semibold"
          >
            Mystery Quest
          </TactileButton>

          <div className="flex items-center gap-2 border border-border-strong bg-panel/90 px-3 py-1.5 font-mono text-xs text-ink-secondary">
            <MapPin className="h-3.5 w-3.5 text-tungsten" aria-hidden="true" />
            <span>{zoneInfo.label}</span>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <TactileButton
            variant="secondary"
            onClick={() => {
              audioEngine.playPaperFlip();
              setIsLockerOpen(true);
            }}
            className="px-3 py-1.5 text-xs"
          >
            <ClipboardList className="h-3.5 w-3.5 text-tungsten" aria-hidden="true" />
            <span>
              Clues {collectedCount}/{requiredFieldClues.length}
            </span>
          </TactileButton>

          {allFieldCluesReady && (
            <TactileButton
              variant="primary"
              onClick={enterPrecinctInterrogation}
              className="px-3.5 py-1.5 text-xs font-semibold"
            >
              <DoorOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Enter interrogation</span>
              <kbd className="border border-canvas/30 px-1 py-0.5 font-mono text-[10px]">
                F
              </kbd>
            </TactileButton>
          )}

          <button
            type="button"
            role="switch"
            aria-checked={audioEnabled}
            onClick={() => {
              toggleAudio();
              audioEngine.playUiTick();
            }}
            className="flex cursor-pointer items-center gap-1.5 border border-border-strong bg-panel/90 px-2.5 py-1.5 text-xs font-medium text-ink transition hover:border-ink"
          >
            {audioEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-tungsten" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            )}
            <span>{audioEnabled ? 'On' : 'Muted'}</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={!reducedMotion}
            onClick={() => {
              audioEngine.playUiTick();
              toggleReducedMotion();
            }}
            className="flex cursor-pointer items-center gap-2 border border-border-strong bg-panel/90 px-3 py-1.5 text-xs font-medium text-ink transition hover:border-ink"
          >
            <span>Motion: {reducedMotion ? 'Off' : 'On'}</span>
            <kbd className="border border-border-strong px-1 py-0.5 font-mono text-[11px] text-ink-secondary">
              M
            </kbd>
          </button>
        </div>
      </header>

      {/* Bottom-left Live Objective & Nearby Action Fallback */}
      <footer className="pointer-events-none absolute bottom-4 left-4 z-20 flex max-w-[calc(100vw-245px)] flex-col gap-2 md:left-6">
        {nearbyItem && !inspectingClue && !isLockerOpen && (
          <div className="pointer-events-auto self-start">
            <TactileButton
              variant="primary"
              onClick={() => handleInteract(nearbyItem)}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs"
            >
              <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{nearbyItem.label}</span>
              <kbd className="border border-canvas/30 px-1 py-0.5 font-mono text-[10px]">
                E
              </kbd>
            </TactileButton>
          </div>
        )}

        <div className="pointer-events-auto border border-border-strong bg-panel/92 px-3.5 py-2.5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-tungsten">
            Active Objective
          </p>
          <p className="mt-0.5 text-xs font-medium text-ink md:text-sm">
            {objectiveText}
          </p>
          <p className="mt-1 font-mono text-[11px] text-ink-secondary">
            WASD / Arrows or Click to walk · E Inspect · Shift Sprint · M Motion
          </p>
        </div>
      </footer>

      {/* Diegetic Field Notice Toast */}
      <AnimatePresence>
        {statusNotice && !inspectingClue && !isLockerOpen && (
          <m.div
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: reducedMotion ? 1 : 0, y: 8 }}
            transition={{ duration: reducedMotion ? 0 : 0.16 }}
            role="status"
            className="pointer-events-auto absolute top-16 left-1/2 z-20 w-full max-w-md -translate-x-1/2 border border-tungsten bg-panel/95 px-4 py-3 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-tungsten">
                  {statusNotice.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink">
                  {statusNotice.body}
                </p>
              </div>
              <button
                type="button"
                aria-label="Dismiss notice"
                onClick={() => setStatusNotice(null)}
                className="cursor-pointer border border-border-strong p-1 text-ink-secondary hover:border-ink hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </m.div>
        )}
      </AnimatePresence>

      {/* Forensic Clue Inspection Modal */}
      <ModalShell
        isOpen={Boolean(inspectingClue)}
        onClose={() => setInspectingClue(null)}
        variant="center"
        reducedMotion={reducedMotion}
        ariaLabel="Forensic field exhibit inspection"
        initialFocusRef={clueModalBtnRef}
        panelClassName="w-full max-w-lg rounded-none border border-border-strong bg-surface p-6 shadow-2xl select-text"
      >
        {inspectingClue && (
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="border border-tungsten/50 bg-well p-2 text-tungsten">
                  <ClueIcon
                    category={inspectingClue.category}
                    className="h-5 w-5"
                  />
                </span>
                <div>
                  <p className="font-mono text-xs text-tungsten">
                    {inspectingClue.id.replace('_', ' ').toUpperCase()} ·{' '}
                    {inspectingClue.source}
                  </p>
                  <h2 className="mt-0.5 font-serif text-xl font-bold text-ink">
                    {inspectingClue.title}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close inspection"
                onClick={() => setInspectingClue(null)}
                className="cursor-pointer border border-border-strong p-1.5 text-ink-secondary hover:border-ink hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 border-l-2 border-tungsten pl-3 text-sm font-medium text-ink">
              {inspectingClue.summary}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              {inspectingClue.details}
            </p>

            <div className="mt-5 flex justify-end gap-2 border-t border-border pt-4">
              {isInspectingCollected ? (
                <TactileButton
                  ref={clueModalBtnRef}
                  variant="secondary"
                  onClick={() => setInspectingClue(null)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs"
                >
                  <CheckCircle2 className="h-4 w-4 text-tungsten" aria-hidden="true" />
                  <span>Already in Evidence Locker</span>
                </TactileButton>
              ) : (
                <TactileButton
                  ref={clueModalBtnRef}
                  variant="primary"
                  onClick={handleBagInspectingClue}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs"
                >
                  <FileSearch className="h-4 w-4" aria-hidden="true" />
                  <span>Log into Evidence Locker</span>
                </TactileButton>
              )}
            </div>
          </div>
        )}
      </ModalShell>

      {/* Field Clues Quick-Review Modal */}
      <ModalShell
        isOpen={isLockerOpen}
        onClose={() => setIsLockerOpen(false)}
        variant="center"
        reducedMotion={reducedMotion}
        ariaLabel="Field Evidence Checklist"
        initialFocusRef={lockerCloseRef}
        panelClassName="w-full max-w-lg rounded-none border border-border-strong bg-surface p-6 shadow-2xl select-text"
      >
        <div>
          <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
            <div>
              <h2 className="font-serif text-xl font-bold text-ink">
                Field Evidence Checklist ({collectedCount}/
                {requiredFieldClues.length})
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">
                Collect all three physical exhibits inside Industrial Test Bay 04, then return to Precinct Entry.
              </p>
            </div>
            <button
              ref={lockerCloseRef}
              type="button"
              aria-label="Close checklist"
              onClick={() => setIsLockerOpen(false)}
              className="cursor-pointer border border-border-strong p-1.5 text-ink-secondary hover:border-ink hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {requiredFieldClues.map((clue) => {
              const found = unlockedClueIds.includes(clue.id);
              return (
                <div
                  key={clue.id}
                  className={`border px-3.5 py-2.5 ${
                    found
                      ? 'border-tungsten/60 bg-well'
                      : 'border-border bg-canvas/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">
                      {found ? clue.title : 'Uncollected Bay 04 Exhibit'}
                    </span>
                    <span
                      className={`font-mono text-[11px] ${
                        found ? 'text-tungsten' : 'text-ink-muted'
                      }`}
                    >
                      {found ? 'LOGGED' : 'MISSING'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {found
                      ? clue.summary
                      : clue.id === 'clue_01'
                        ? 'Inspect the exhaust sensor cart behind the dyno sedan.'
                        : clue.id === 'clue_02'
                          ? 'Inspect the diagnostic laptop ahead of the dyno hood.'
                          : 'Search the filing cabinet in the southwest corner alcove.'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
