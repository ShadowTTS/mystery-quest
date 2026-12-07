import { memo, useEffect, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { audioEngine } from '../../utils/audioEngine';

interface TypewriterReplyProps {
  messageId: string;
  replyText: string;
  isLoading: boolean;
  largeText: boolean;
  reducedMotion: boolean;
  unlockedClueTitle: string | null;
  showDemeanor: boolean;
  demeanor?: string;
}

export const TypewriterReply = memo(function TypewriterReply({
  messageId,
  replyText,
  isLoading,
  largeText,
  reducedMotion,
  unlockedClueTitle,
  showDemeanor,
  demeanor
}: TypewriterReplyProps) {
  const [revealState, setRevealState] = useState<{
    messageId: string;
    count: number;
  }>({
    messageId,
    count: replyText.length
  });

  const revealedCount = reducedMotion
    ? replyText.length
    : revealState.messageId === messageId
      ? revealState.count
      : 0;

  useEffect(() => {
    if (reducedMotion || isLoading) return;

    const interval = window.setInterval(() => {
      setRevealState((prev) => {
        const currentCount = prev.messageId === messageId ? prev.count : 0;
        if (currentCount >= replyText.length) {
          window.clearInterval(interval);
          return {
            messageId,
            count: replyText.length
          };
        }
        audioEngine.playTypeTick();
        return {
          messageId,
          count: Math.min(replyText.length, currentCount + 3)
        };
      });
    }, 14);

    return () => window.clearInterval(interval);
  }, [isLoading, messageId, reducedMotion, replyText]);

  const isTyping = !isLoading && revealedCount < replyText.length;
  const displayedReply = replyText.slice(0, revealedCount);

  const handleSkip = () => {
    if (isTyping) {
      setRevealState({
        messageId,
        count: replyText.length
      });
    }
  };

  return (
    <div onClick={handleSkip} className="min-h-[80px] px-5 py-3.5 select-text">
      {isLoading ? (
        <div className="text-sm font-medium text-tungsten">
          Listening to suspect response…
        </div>
      ) : (
        <p
          className={`leading-relaxed text-ink ${
            largeText ? 'text-base sm:text-lg' : 'text-sm sm:text-base'
          }`}
        >
          {displayedReply}
        </p>
      )}

      <AnimatePresence>
        {unlockedClueTitle && !isLoading && (
          <m.div
            key={unlockedClueTitle}
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
            className="mt-2.5 border-l-2 border-tungsten pl-3 text-xs font-semibold text-tungsten"
          >
            New evidence unlocked: {unlockedClueTitle}
          </m.div>
        )}
      </AnimatePresence>

      {showDemeanor && demeanor && !isLoading && (
        <div className="mt-2.5 border-t border-border pt-2 text-xs leading-relaxed text-ink-secondary">
          <span className="font-semibold text-ink">Demeanor: </span>
          <span>{demeanor}</span>
        </div>
      )}
    </div>
  );
});
