import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';

type TactileVariant = 'primary' | 'secondary' | 'danger' | 'hud' | 'close';

interface TactileButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: TactileVariant;
}

const VARIANT_CLASSES: Record<TactileVariant, string> = {
  primary:
    'border border-ink bg-ink text-canvas font-semibold hover:border-crimson hover:bg-crimson hover:text-ink focus-visible:ring-2 focus-visible:ring-tungsten',
  secondary:
    'border border-border-strong bg-surface text-ink font-medium hover:border-ink focus-visible:ring-2 focus-visible:ring-ink',
  danger:
    'border border-crimson bg-crimson text-ink font-semibold hover:border-ink hover:bg-ink hover:text-canvas focus-visible:ring-2 focus-visible:ring-tungsten',
  hud: 'border border-border bg-well text-ink font-medium hover:border-ink focus-visible:ring-2 focus-visible:ring-ink',
  close:
    'border border-border bg-surface text-ink font-medium hover:border-crimson hover:bg-crimson focus-visible:ring-2 focus-visible:ring-ink'
};

export const TactileButton = forwardRef<HTMLButtonElement, TactileButtonProps>(
  function TactileButton(
    { variant = 'secondary', className = '', type = 'button', children, ...rest },
    ref
  ) {
    return (
      <button
        ref={ref}
        type={type}
        className={`cursor-pointer rounded-none transition-colors duration-75 active:scale-[0.98] focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-45 ${VARIANT_CLASSES[variant]} ${className}`}
        {...rest}
      >
        {children}
      </button>
    );
  }
);
