import { useRef } from 'react';
import { X } from 'lucide-react';
import type { ChatMessage, Clue } from '../../types/game';
import { ModalShell } from '../ui/ModalShell';
import { TactileButton } from '../ui/TactileButton';

interface TranscriptModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSuspectName: string;
  messages: ChatMessage[];
  clues: Clue[];
  reducedMotion: boolean;
}

export function TranscriptModal({
  isOpen,
  onClose,
  activeSuspectName,
  messages,
  clues,
  reducedMotion
}: TranscriptModalProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      variant="center"
      labelledBy="transcript-log-heading"
      reducedMotion={reducedMotion}
      initialFocusRef={closeRef}
      panelClassName="flex max-h-[82vh] w-full max-w-2xl flex-col rounded-none border border-border-strong bg-surface select-text"
    >
      <div className="flex items-center justify-between border-b border-border bg-well px-5 py-4">
        <h2
          id="transcript-log-heading"
          className="font-display text-lg font-semibold text-ink"
        >
          Transcript — {activeSuspectName}
        </h2>
        <TactileButton
          ref={closeRef}
          variant="close"
          onClick={onClose}
          aria-label="Close transcript"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          <span>Close</span>
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </TactileButton>
      </div>

      <div className="flex-1 divide-y divide-border overflow-y-auto">
        {messages.map((msg) => {
          const isDetective = msg.sender === 'detective';
          const presented = msg.presentedClueId
            ? clues.find((c) => c.id === msg.presentedClueId)
            : null;

          return (
            <div
              key={msg.id}
              className={`space-y-1.5 p-4 ${
                isDetective ? 'bg-well' : 'bg-surface'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-ink">
                  {isDetective ? 'Investigator' : activeSuspectName}
                </span>
                <div className="flex items-center gap-2.5">
                  {presented && (
                    <span className="font-medium text-tungsten">
                      Exhibit: {presented.title}
                    </span>
                  )}
                  {msg.telemetry && (
                    <>
                      <span
                        className={`font-mono tabular-nums ${
                          msg.telemetry.stressDelta >= 30
                            ? 'font-semibold text-crimson-ink'
                            : 'text-ink-secondary'
                        }`}
                      >
                        {msg.telemetry.stressDelta >= 0
                          ? `+${msg.telemetry.stressDelta}`
                          : msg.telemetry.stressDelta}
                        % stress
                      </span>
                      {msg.telemetry.lieDetected && (
                        <span className="font-semibold text-crimson-ink">
                          Lie detected
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>

              <p className="text-sm leading-relaxed text-ink">{msg.text}</p>

              {msg.telemetry?.demeanor && (
                <p className="text-xs text-ink-secondary">
                  <span className="font-semibold text-ink">Demeanor: </span>
                  {msg.telemetry.demeanor}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}
