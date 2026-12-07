import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { AnimatePresence, m } from 'framer-motion';

type ModalVariant = 'center' | 'drawer';

interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  labelledBy?: string;
  ariaLabel?: string;
  variant?: ModalVariant;
  reducedMotion?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  panelClassName?: string;
  children: ReactNode;
}

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])'
].join(',');

export function ModalShell({
  isOpen,
  onClose,
  labelledBy,
  ariaLabel,
  variant = 'center',
  reducedMotion = false,
  initialFocusRef,
  panelClassName = '',
  children
}: ModalShellProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const frame = window.requestAnimationFrame(() => {
      if (initialFocusRef?.current) {
        initialFocusRef.current.focus();
        return;
      }
      const firstFocusable = panelRef.current?.querySelector<HTMLElement>(
        FOCUSABLE_SELECTOR
      );
      firstFocusable?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key !== 'Tab' || !panelRef.current) return;

      const focusables = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null);

      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (!active || !panelRef.current.contains(active)) {
        event.preventDefault();
        first.focus();
        return;
      }

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [initialFocusRef, isOpen, onClose]);

  const isDrawer = variant === 'drawer';

  return (
    <AnimatePresence>
      {isOpen && (
        <m.div
          initial={{ opacity: reducedMotion ? 1 : 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: reducedMotion ? 1 : 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.14 }}
          onClick={onClose}
          className={`fixed inset-0 z-40 flex ${
            isDrawer
              ? 'justify-end bg-canvas/75'
              : 'items-center justify-center bg-canvas/85 p-4'
          }`}
        >
          <m.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelledBy}
            aria-label={ariaLabel}
            initial={
              reducedMotion
                ? isDrawer
                  ? { x: 0 }
                  : { opacity: 1, scale: 1 }
                : isDrawer
                  ? { x: '100%' }
                  : { opacity: 0, scale: 0.97 }
            }
            animate={isDrawer ? { x: 0 } : { opacity: 1, scale: 1 }}
            exit={
              reducedMotion
                ? isDrawer
                  ? { x: 0 }
                  : { opacity: 1, scale: 1 }
                : isDrawer
                  ? { x: '100%' }
                  : { opacity: 0, scale: 0.97 }
            }
            transition={
              reducedMotion
                ? { duration: 0 }
                : isDrawer
                  ? { type: 'spring', bounce: 0, duration: 0.28 }
                  : { duration: 0.16, ease: 'easeOut' }
            }
            onClick={(event) => event.stopPropagation()}
            className={panelClassName}
          >
            {children}
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
