import { createContext, useContext } from 'react';

export interface MotionContextValue {
  reducedMotion: boolean;
  toggleReducedMotion: () => void;
}

export const MotionContext = createContext<MotionContextValue>({
  reducedMotion: false,
  toggleReducedMotion: () => {}
});

export function useMotionPreference(): MotionContextValue {
  return useContext(MotionContext);
}
