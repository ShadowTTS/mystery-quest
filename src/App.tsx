import { AnimatePresence, motion } from 'framer-motion';
import { AccusationView } from './components/AccusationView';
import { BriefingScreen } from './components/BriefingScreen';
import { EndingScreen } from './components/EndingScreen';
import { InterrogationRoom } from './components/InterrogationRoom';
import { useGameStore } from './store/useGameStore';

export function App() {
  const phase = useGameStore((s) => s.phase);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <AnimatePresence mode="wait">
        <motion.div
          key={phase}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          {phase === 'briefing' && <BriefingScreen />}
          {phase === 'interrogation' && <InterrogationRoom />}
          {phase === 'accusation' && <AccusationView />}
          {phase === 'ending' && <EndingScreen />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default App;
