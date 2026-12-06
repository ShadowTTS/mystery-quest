import { create } from 'zustand';
import { case01 } from '../data/case01';
import { interrogateSuspect } from '../services/groqService';
import type {
  AccusationResult,
  CaseData,
  ChatMessage,
  DecisionNode
} from '../types/game';

export type GamePhase = 'briefing' | 'interrogation' | 'accusation' | 'ending';

export interface GameState {
  activeCase: CaseData;
  phase: GamePhase;
  selectedSuspectId: string;
  pinnedClueId: string | null;
  unlockedClueIds: string[];
  suspectStress: Record<string, number>;
  brokenSuspectIds: string[];
  chatHistories: Record<string, ChatMessage[]>;
  decisionHistory: DecisionNode[];
  isLoading: boolean;
  accusationResult: AccusationResult | null;
  setPhase: (phase: GamePhase) => void;
  selectSuspect: (id: string) => void;
  pinClue: (clueId: string | null) => void;
  sendMessage: (text: string) => Promise<void>;
  submitAccusation: (suspectId: string, clueId: string) => void;
  resetGame: () => void;
}

const OPENING_ALIBIS: Record<string, string> = {
  s1: 'Look, I already told your lab team—this is a cold-start and highway-grade calibration quirk, not some deliberate hack.',
  s2: 'We’ve been completely transparent with CARB and the EPA, Investigator. Our voluntary recall already addressed the technical glitch.',
  s3: 'Executive leadership never approved any defeat device. If illegal code exists, a handful of rogue engineers acted on their own.'
};

let idCounter = 0;
let sessionVersion = 0;

function createId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now()}_${idCounter}`;
}

function clampStress(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

function appendDecisionNode(
  history: DecisionNode[],
  node: Omit<DecisionNode, 'id' | 'parentId' | 'timestamp'>
): DecisionNode[] {
  const parentId = history.length > 0 ? history[history.length - 1].id : null;
  return [
    ...history,
    {
      ...node,
      id: createId('node'),
      parentId,
      timestamp: Date.now()
    }
  ];
}

function createInitialState(caseData: CaseData) {
  const unlockedClueIds = caseData.clues
    .filter((clue) => clue.unlockedByDefault)
    .map((clue) => clue.id);

  const suspectStress: Record<string, number> = {};
  const chatHistories: Record<string, ChatMessage[]> = {};

  for (const suspect of caseData.suspects) {
    suspectStress[suspect.id] = clampStress(suspect.initialStress);
    chatHistories[suspect.id] = [
      {
        id: createId(`msg_${suspect.id}`),
        sender: 'suspect',
        text: OPENING_ALIBIS[suspect.id] ?? suspect.alibi,
        timestamp: Date.now()
      }
    ];
  }

  const decisionHistory: DecisionNode[] = [
    {
      id: createId('node'),
      parentId: null,
      type: 'briefing',
      title: `Case Opened: ${caseData.title}`,
      description: `${caseData.caseNumber} initiated (${caseData.location}). ${unlockedClueIds.length} baseline evidence files logged in Evidence Locker.`,
      timestamp: Date.now(),
      outcome: 'neutral'
    }
  ];

  return {
    activeCase: caseData,
    phase: 'briefing' as GamePhase,
    selectedSuspectId: caseData.suspects[0]?.id ?? 's1',
    pinnedClueId: null,
    unlockedClueIds,
    suspectStress,
    brokenSuspectIds: [] as string[],
    chatHistories,
    decisionHistory,
    isLoading: false,
    accusationResult: null as AccusationResult | null
  };
}

export const useGameStore = create<GameState>((set, get) => ({
  ...createInitialState(case01),

  setPhase: (phase) => set({ phase }),

  selectSuspect: (id) => {
    const exists = get().activeCase.suspects.some((suspect) => suspect.id === id);
    if (!exists) return;
    set({ selectedSuspectId: id });
  },

  pinClue: (clueId) => {
    if (clueId === null) {
      set({ pinnedClueId: null });
      return;
    }
    const { unlockedClueIds } = get();
    if (!unlockedClueIds.includes(clueId)) return;
    set({ pinnedClueId: clueId });
  },

  sendMessage: async (text) => {
    const trimmed = text.trim();
    const state = get();
    if (!trimmed || state.isLoading) return;

    const suspect = state.activeCase.suspects.find(
      (item) => item.id === state.selectedSuspectId
    );
    if (!suspect) return;

    const presentedClue = state.pinnedClueId
      ? (state.activeCase.clues.find(
          (clue) =>
            clue.id === state.pinnedClueId &&
            state.unlockedClueIds.includes(clue.id)
        ) ?? null)
      : null;

    const priorHistory = state.chatHistories[suspect.id] ?? [];
    const hasQuestionedBefore = priorHistory.some(
      (msg) => msg.sender === 'detective'
    );

    const playerMsg: ChatMessage = {
      id: createId(`msg_${suspect.id}`),
      sender: 'detective',
      text: trimmed,
      timestamp: Date.now(),
      presentedClueId: presentedClue?.id
    };

    let updatedDecisions = state.decisionHistory;
    if (!hasQuestionedBefore) {
      updatedDecisions = appendDecisionNode(updatedDecisions, {
        type: 'interrogation',
        title: `Interrogated ${suspect.name}`,
        description: `Opened questioning with ${suspect.role}.`,
        suspectId: suspect.id,
        outcome: 'neutral'
      });
    }

    if (presentedClue) {
      updatedDecisions = appendDecisionNode(updatedDecisions, {
        type: 'evidence_presented',
        title: `Presented ${presentedClue.title}`,
        description: `Confronted ${suspect.name} with ${presentedClue.id}.`,
        suspectId: suspect.id,
        clueId: presentedClue.id,
        outcome: 'neutral'
      });
    }

    const requestSession = sessionVersion;

    set({
      isLoading: true,
      pinnedClueId: null,
      chatHistories: {
        ...state.chatHistories,
        [suspect.id]: [...priorHistory, playerMsg]
      },
      decisionHistory: updatedDecisions
    });

    try {
      const aiResponse = await interrogateSuspect(
        suspect,
        state.activeCase,
        priorHistory,
        trimmed,
        presentedClue
      );

      if (requestSession !== sessionVersion) {
        return;
      }

      const latest = get();
      const currentStress = latest.suspectStress[suspect.id] ?? suspect.initialStress;
      const nextStress = clampStress(currentStress + aiResponse.stressDelta);

      const validUnlockedClue =
        aiResponse.unlockedClueId &&
        latest.activeCase.clues.some((c) => c.id === aiResponse.unlockedClueId)
          ? aiResponse.unlockedClueId
          : null;

      const isNewClue =
        validUnlockedClue !== null &&
        !latest.unlockedClueIds.includes(validUnlockedClue);

      const nextUnlockedClueIds = isNewClue
        ? [...latest.unlockedClueIds, validUnlockedClue]
        : latest.unlockedClueIds;

      const isBrokenNow =
        nextStress >= suspect.breakingThreshold ||
        validUnlockedClue === suspect.unlocksClueId;
      const wasAlreadyBroken = latest.brokenSuspectIds.includes(suspect.id);
      const nextBrokenSuspectIds =
        isBrokenNow && !wasAlreadyBroken
          ? [...latest.brokenSuspectIds, suspect.id]
          : latest.brokenSuspectIds;

      const suspectMsg: ChatMessage = {
        id: createId(`msg_${suspect.id}`),
        sender: 'suspect',
        text: aiResponse.reply,
        timestamp: Date.now(),
        telemetry: {
          stressDelta: aiResponse.stressDelta,
          lieDetected: aiResponse.lieDetected,
          unlockedClueId: validUnlockedClue,
          internalThought: aiResponse.internalThought
        }
      };

      let nextDecisions = latest.decisionHistory;

      if (isNewClue && validUnlockedClue) {
        const unlockedClue = latest.activeCase.clues.find(
          (c) => c.id === validUnlockedClue
        );
        const contradiction = latest.activeCase.contradictions.find(
          (item) =>
            item.suspectId === suspect.id && item.clueId === presentedClue?.id
        );

        nextDecisions = appendDecisionNode(nextDecisions, {
          type: 'contradiction_exposed',
          title: `Contradiction Exposed: ${suspect.name}`,
          description:
            contradiction?.contradictionSummary ??
            `${suspect.name}'s alibi collapsed under ${presentedClue?.title ?? 'forensic pressure'}.`,
          suspectId: suspect.id,
          clueId: presentedClue?.id,
          outcome: 'critical'
        });

        nextDecisions = appendDecisionNode(nextDecisions, {
          type: 'clue_unlocked',
          title: `Unlocked: ${unlockedClue?.title ?? validUnlockedClue}`,
          description:
            unlockedClue?.summary ??
            `Recovered classified evidence (${validUnlockedClue}) from ${suspect.name}.`,
          suspectId: suspect.id,
          clueId: validUnlockedClue,
          outcome: 'positive'
        });
      } else if (aiResponse.lieDetected) {
        nextDecisions = appendDecisionNode(nextDecisions, {
          type: 'interrogation',
          title: `Deception Flagged: ${suspect.name}`,
          description: aiResponse.internalThought,
          suspectId: suspect.id,
          outcome: 'negative'
        });
      }

      if (isBrokenNow && !wasAlreadyBroken) {
        nextDecisions = appendDecisionNode(nextDecisions, {
          type: 'suspect_broken',
          title: `Suspect Broken: ${suspect.name}`,
          description: `${suspect.name} crossed the ${suspect.breakingThreshold}% breaking threshold under interrogation.`,
          suspectId: suspect.id,
          outcome: 'critical'
        });
      }

      const latestHistory = latest.chatHistories[suspect.id] ?? [];

      set({
        suspectStress: {
          ...latest.suspectStress,
          [suspect.id]: nextStress
        },
        unlockedClueIds: nextUnlockedClueIds,
        brokenSuspectIds: nextBrokenSuspectIds,
        chatHistories: {
          ...latest.chatHistories,
          [suspect.id]: [...latestHistory, suspectMsg]
        },
        decisionHistory: nextDecisions
      });
    } finally {
      if (requestSession === sessionVersion) {
        set({ isLoading: false });
      }
    }
  },

  submitAccusation: (suspectId, clueId) => {
    const state = get();
    const { solution, suspects, clues } = state.activeCase;

    const accusedSuspect = suspects.find((s) => s.id === suspectId);
    const presentedClue = clues.find((c) => c.id === clueId);

    const isCorrectCulprit = suspectId === solution.culpritId;
    const isCorrectEvidence = clueId === solution.requiredClueId;
    const isVictory = isCorrectCulprit && isCorrectEvidence;

    let outcomeTitle = solution.failureTitle;
    let outcomeSummary = solution.failureSummary;

    if (isVictory) {
      outcomeTitle = solution.victoryTitle;
      outcomeSummary = solution.victorySummary;
    } else if (isCorrectCulprit && !isCorrectEvidence) {
      outcomeTitle = 'INSUFFICIENT SMOKING GUN — INDICTMENT DISMISSED';
      outcomeSummary = `You correctly targeted ${accusedSuspect?.name ?? suspectId}, but presenting "${presentedClue?.title ?? clueId}" failed to prove direct executive sign-off. Defense counsel walked the charges out of court.`;
    } else if (!isCorrectCulprit && accusedSuspect) {
      outcomeTitle = solution.failureTitle;
      outcomeSummary = `You indicted ${accusedSuspect.name} with "${presentedClue?.title ?? clueId}", allowing the true executive architect in Wolfsburg to escape prosecution. ${solution.failureSummary}`;
    }

    const accusationResult: AccusationResult = {
      accusedSuspectId: suspectId,
      presentedClueId: clueId,
      isCorrectCulprit,
      isCorrectEvidence,
      isVictory,
      outcomeTitle,
      outcomeSummary,
      environmentalImpactNote: solution.realWorldImpact
    };

    const nextDecisions = appendDecisionNode(state.decisionHistory, {
      type: 'accusation',
      title: isVictory
        ? `Final Accusation: ${accusedSuspect?.name ?? suspectId} Indicted`
        : `Final Accusation Failed: ${accusedSuspect?.name ?? suspectId}`,
      description: outcomeTitle,
      suspectId,
      clueId,
      outcome: isVictory ? 'positive' : 'negative'
    });

    set({
      accusationResult,
      decisionHistory: nextDecisions,
      pinnedClueId: null,
      phase: 'ending'
    });
  },

  resetGame: () => {
    sessionVersion += 1;
    set(createInitialState(case01));
  }
}));
