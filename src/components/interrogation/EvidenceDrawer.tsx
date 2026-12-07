import { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Lock, X } from 'lucide-react';
import type { Clue } from '../../types/game';
import { audioEngine } from '../../utils/audioEngine';
import { formatForensicDate } from '../../utils/formatDate';
import { ClueIcon } from '../ClueIcon';
import { ModalShell } from '../ui/ModalShell';
import { TactileButton } from '../ui/TactileButton';

interface EvidenceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  clues: Clue[];
  unlockedClueIds: string[];
  pinnedClueId: string | null;
  activeSuspectName: string;
  reducedMotion: boolean;
  onPinClue: (clueId: string | null) => void;
}

export function EvidenceDrawer({
  isOpen,
  onClose,
  clues,
  unlockedClueIds,
  pinnedClueId,
  activeSuspectName,
  reducedMotion,
  onPinClue
}: EvidenceDrawerProps) {
  const [expandedClueId, setExpandedClueId] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      variant="drawer"
      labelledBy="evidence-drawer-heading"
      reducedMotion={reducedMotion}
      initialFocusRef={closeRef}
      panelClassName="flex h-full w-full max-w-md flex-col border-l border-border-strong bg-surface select-text"
    >
      <div className="flex items-center justify-between border-b border-border bg-well px-5 py-4">
        <h2
          id="evidence-drawer-heading"
          className="font-display text-lg font-semibold text-ink"
        >
          Evidence locker{' '}
          <span className="font-mono text-xs font-normal text-ink-secondary">
            ({unlockedClueIds.length}/{clues.length})
          </span>
        </h2>
        <TactileButton
          ref={closeRef}
          variant="close"
          onClick={onClose}
          aria-label="Close evidence locker"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          <span>Close</span>
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </TactileButton>
      </div>

      <div className="border-b border-border px-5 py-2.5 text-xs text-ink-secondary">
        Select an exhibit to present it to {activeSuspectName}.
      </div>

      <div className="flex-1 divide-y divide-border overflow-y-auto">
        {clues.map((clue, index) => {
          const isUnlocked = unlockedClueIds.includes(clue.id);
          const isPinned = pinnedClueId === clue.id;
          const isExpanded = expandedClueId === clue.id;
          const exhibitLabel = `Exhibit ${String(index + 1).padStart(2, '0')}`;

          if (!isUnlocked) {
            return (
              <div key={clue.id} className="bg-well p-4">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-ink-muted">
                  <span className="inline-flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sealed evidence file</span>
                  </span>
                  <span className="font-mono">{exhibitLabel}</span>
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  Break a suspect’s alibi with contradicting evidence to unlock
                  this file.
                </p>
              </div>
            );
          }

          return (
            <div
              key={clue.id}
              className={`p-4 transition-colors ${
                isPinned
                  ? 'border-l-4 border-l-tungsten bg-tungsten/10'
                  : 'border-l-4 border-l-transparent bg-surface'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <ClueIcon
                    category={clue.category}
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      isPinned ? 'text-tungsten' : 'text-ink-secondary'
                    }`}
                  />
                  <div>
                    <div className="font-mono text-[10px] font-medium text-tungsten">
                      {exhibitLabel}
                    </div>
                    <div className="text-sm font-semibold text-ink">
                      {clue.title}
                    </div>
                    <div className="mt-0.5 text-xs text-ink-muted">
                      {clue.source} · {formatForensicDate(clue.date)}
                    </div>
                  </div>
                </div>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                {clue.summary}
              </p>

              {isExpanded && (
                <p className="mt-2.5 border-t border-border pt-2.5 text-xs leading-relaxed text-ink">
                  {clue.details}
                </p>
              )}

              <div className="mt-3 flex items-center justify-between gap-2">
                <TactileButton
                  variant="hud"
                  onClick={() => {
                    audioEngine.playPaperFlip();
                    setExpandedClueId(isExpanded ? null : clue.id);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-ink-secondary hover:text-ink"
                >
                  <span>{isExpanded ? 'Hide notes' : 'Read notes'}</span>
                  {isExpanded ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </TactileButton>

                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playPaperFlip();
                    if (isPinned) {
                      onPinClue(null);
                    } else {
                      onPinClue(clue.id);
                      onClose();
                    }
                  }}
                  className={`cursor-pointer rounded-none border px-3 py-1 text-xs font-semibold transition-colors duration-75 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-tungsten focus-visible:outline-hidden ${
                    isPinned
                      ? 'border-tungsten bg-tungsten text-well hover:bg-ink'
                      : 'border-border-strong bg-well text-ink hover:border-tungsten hover:text-tungsten'
                  }`}
                >
                  {isPinned ? 'Unpin clue' : 'Present clue'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}
