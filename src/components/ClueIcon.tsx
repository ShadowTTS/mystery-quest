import { Activity, FileCode2, FileText, Mail, Stamp } from 'lucide-react';
import type { ClueCategory } from '../types/game';

interface ClueIconProps {
  category: ClueCategory;
  className?: string;
}

export function ClueIcon({ category, className = 'h-4 w-4' }: ClueIconProps) {
  switch (category) {
    case 'telemetry':
      return <Activity className={className} aria-hidden="true" />;
    case 'code':
      return <FileCode2 className={className} aria-hidden="true" />;
    case 'document':
      return <FileText className={className} aria-hidden="true" />;
    case 'communication':
      return <Mail className={className} aria-hidden="true" />;
    case 'directive':
      return <Stamp className={className} aria-hidden="true" />;
  }
}
