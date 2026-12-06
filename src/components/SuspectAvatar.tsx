import { useState } from 'react';
import { User } from 'lucide-react';
import type { Suspect } from '../types/game';

interface SuspectAvatarProps {
  suspect: Suspect;
  size?: 'sm' | 'md' | 'lg';
  stress?: number;
  isBroken?: boolean;
  isSelected?: boolean;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-11 w-11 text-xs',
  md: 'h-16 w-16 text-base',
  lg: 'h-20 w-20 text-lg'
};

const ICON_SIZES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-3.5 w-3.5',
  md: 'h-4 w-4',
  lg: 'h-5 w-5'
};

function getInitials(name: string): string {
  const parts = name
    .split(/[\s-]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function SuspectAvatar({
  suspect,
  size = 'md',
  stress = 0,
  isBroken = false,
  isSelected = false
}: SuspectAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showFallback = failedUrl === suspect.portraitUrl;

  const borderClass =
    isBroken || stress >= 75
      ? 'border-red-500/80 shadow-[0_0_16px_rgba(239,68,68,0.28)]'
      : stress >= 45
        ? 'border-amber-500/80 shadow-[0_0_14px_rgba(245,158,11,0.2)]'
        : isSelected
          ? 'border-cyan-400 shadow-[0_0_16px_rgba(6,182,212,0.28)]'
          : 'border-zinc-700';

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-lg border bg-gradient-to-br from-zinc-800 via-zinc-900 to-zinc-950 select-none ${SIZE_CLASSES[size]} ${borderClass}`}
    >
      {!showFallback ? (
        <img
          src={suspect.portraitUrl}
          alt={suspect.name}
          onError={() => setFailedUrl(suspect.portraitUrl)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <div className="relative flex h-full w-full flex-col items-center justify-center">
          <span className="pointer-events-none absolute top-1 left-1 h-1.5 w-1.5 border-t border-l border-zinc-600" />
          <span className="pointer-events-none absolute top-1 right-1 h-1.5 w-1.5 border-t border-r border-zinc-600" />
          <span className="pointer-events-none absolute bottom-1 left-1 h-1.5 w-1.5 border-b border-l border-zinc-600" />
          <span className="pointer-events-none absolute right-1 bottom-1 h-1.5 w-1.5 border-r border-b border-zinc-600" />

          <User
            className={`mb-0.5 text-zinc-600 ${ICON_SIZES[size]}`}
            aria-hidden="true"
          />
          <span className="font-mono font-bold tracking-wider text-zinc-200">
            {getInitials(suspect.name)}
          </span>
          <span className="font-mono text-[9px] tracking-widest text-cyan-400/80 uppercase">
            {suspect.id}
          </span>
        </div>
      )}
    </div>
  );
}
