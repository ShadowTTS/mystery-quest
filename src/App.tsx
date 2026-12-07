import { lazy, Suspense } from 'react';
import {
  AnimatePresence,
  domMax,
  LazyMotion,
  m,
  MotionConfig
} from 'framer-motion';
import { BriefingScreen } from './components/BriefingScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MotionProvider } from './context/MotionProvider';
import { useMotionPreference } from './context/useMotionPreference';
import { useGameStore } from './store/useGameStore';

const ExploreWorldScreen = lazy(() =>
  import('./components/ExploreWorldScreen').then((mod) => ({
    default: mod.ExploreWorldScreen
  }))
);
const CutscenePlayer = lazy(() =>
  import('./components/CutscenePlayer').then((mod) => ({
    default: mod.CutscenePlayer
  }))
);
const InterrogationRoom = lazy(() =>
  import('./components/InterrogationRoom').then((mod) => ({
    default: mod.InterrogationRoom
  }))
);
const AccusationView = lazy(() =>
  import('./components/AccusationView').then((mod) => ({
    default: mod.AccusationView
  }))
);
const EndingScreen = lazy(() =>
  import('./components/EndingScreen').then((mod) => ({
    default: mod.EndingScreen
  }))
);

function PhaseLoadingFallback() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-canvas text-xs font-medium text-ink-secondary">
      Loading case scene…
    </div>
  );
}

function AppContent() {
  const phase = useGameStore((s) => s.phase);
  const { reducedMotion } = useMotionPreference();

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'}>
      <div className="relative min-h-screen bg-canvas text-ink">
        <Suspense fallback={<PhaseLoadingFallback />}>
          <AnimatePresence mode="wait">
            <m.div
              key={phase}
              initial={{ opacity: reducedMotion ? 1 : 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: reducedMotion ? 1 : 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.14 }}
            >
              {phase === 'briefing' && <BriefingScreen />}
              {phase === 'explore' && <ExploreWorldScreen />}
              {phase === 'cutscene' && <CutscenePlayer />}
              {phase === 'interrogation' && <InterrogationRoom />}
              {phase === 'accusation' && <AccusationView />}
              {phase === 'ending' && <EndingScreen />}
            </m.div>
          </AnimatePresence>
        </Suspense>
      </div>
    </MotionConfig>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <MotionProvider>
        <LazyMotion features={domMax} strict>
          <AppContent />
        </LazyMotion>
      </MotionProvider>
    </ErrorBoundary>
  );
}

export default App;
