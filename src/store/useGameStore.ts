import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { case01 } from '../data/case01';
import { interrogateSuspect } from '../services/groqService';
import type {
  AccusationResult,
  CaseData,
  ChatMessage,
  CutsceneId,
  DecisionNode
} from '../types/game';
import { audioEngine } from '../utils/audioEngine';

export type GamePhase =
  | 'briefing'
  | 'explore'
  | 'cutscene'
  | 'interrogation'
  | 'accusation'
  | 'ending';
export type BriefingView = 'title' | 'city';

export interface PlayerPos {
  x: number;
  y: number;
}

export const SAVE_STORAGE_KEY = 'mystery-quest-save-v2';

export const PRECINCT_SPAWN: PlayerPos = { x: 1620, y: 740 };

export interface GameState {
  activeCase: CaseData;
  phase: GamePhase;
  briefingView: BriefingView;
  playerPos: PlayerPos;
  collectedFieldClueIds: string[];
  seenCutscenes: CutsceneId[];
  activeCutsceneId: CutsceneId | null;
  cutsceneNextPhase: GamePhase;
  selectedSuspectId: string;
  pinnedClueId: string | null;
  unlockedClueIds: string[];
  suspectStress: Record<string, number>;
  brokenSuspectIds: string[];
  chatHistories: Record<string, ChatMessage[]>;
  decisionHistory: DecisionNode[];
  isLoading: boolean;
  accusationResult: AccusationResult | null;
  audioEnabled: boolean;
  setPhase: (phase: GamePhase) => void;
  setBriefingView: (view: BriefingView) => void;
  setPlayerPos: (pos: PlayerPos) => void;
  collectFieldClue: (clueId: string) => void;
  startCutscene: (id: CutsceneId, nextPhase: GamePhase) => void;
  finishCutscene: () => void;
  returnToCity: () => void;
  selectSuspect: (id: string) => void;
  pinClue: (clueId: string | null) => void;
  toggleAudio: () => void;
  sendMessage: (text: string) => Promise<void>;
  submitAccusation: (suspectId: string, clueId: string) => void;
  resetGame: () => void;
}

let idCounter = 0;
let sessionVersion = 0;
let activeAbortController: AbortController | null = null;

function createId(prefix: string): string {
  idCounter += 1;
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}_${idCounter}`;
  }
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

function createInitialState(caseData: CaseData, audioEnabled = true) {
  const suspectStress: Record<string, number> = {};
  const chatHistories: Record<string, ChatMessage[]> = {};

  for (const suspect of caseData.suspects) {
    suspectStress[suspect.id] = clampStress(suspect.initialStress);
    chatHistories[suspect.id] = [
      {
        id: createId(`msg_${suspect.id}`),
        sender: 'suspect',
        text: suspect.openingStatement || suspect.alibi,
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
      description: `${caseData.caseNumber} initiated (${caseData.location}). Walk down Harbor Blvd to Industrial Test Bay 04 to collect physical field evidence.`,
      timestamp: Date.now(),
      outcome: 'neutral'
    }
  ];

  return {
    activeCase: caseData,
    phase: 'briefing' as GamePhase,
    briefingView: 'title' as BriefingView,
    playerPos: { ...PRECINCT_SPAWN },
    collectedFieldClueIds: [] as string[],
    seenCutscenes: [] as CutsceneId[],
    activeCutsceneId: null as CutsceneId | null,
    cutsceneNextPhase: 'explore' as GamePhase,
    selectedSuspectId: caseData.suspects[0]?.id ?? 's1',
    pinnedClueId: null,
    unlockedClueIds: [] as string[],
    suspectStress,
    brokenSuspectIds: [] as string[],
    chatHistories,
    decisionHistory,
    isLoading: false,
    accusationResult: null as AccusationResult | null,
    audioEnabled
  };
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      ...createInitialState(case01),

      setPhase: (phase) => set({ phase }),

      setBriefingView: (briefingView) => set({ briefingView }),

      setPlayerPos: (playerPos) => set({ playerPos }),

      collectFieldClue: (clueId) => {
        const state = get();
        const clue = state.activeCase.clues.find((c) => c.id === clueId);
        if (!clue) return;

        const alreadyCollected = state.collectedFieldClueIds.includes(clueId);
        const alreadyUnlocked = state.unlockedClueIds.includes(clueId);
        if (alreadyCollected && alreadyUnlocked) return;

        audioEngine.playClueUnlock();
        set({
          collectedFieldClueIds: alreadyCollected
            ? state.collectedFieldClueIds
            : [...state.collectedFieldClueIds, clueId],
          unlockedClueIds: alreadyUnlocked
            ? state.unlockedClueIds
            : [...state.unlockedClueIds, clueId],
          decisionHistory: appendDecisionNode(state.decisionHistory, {
            type: 'clue_collected',
            title: `Collected: ${clue.title}`,
            description: `${clue.summary} Logged from Industrial Test Bay 04.`,
            clueId,
            outcome: 'positive'
          })
        });
      },

      startCutscene: (id, nextPhase) => {
        const state = get();
        audioEngine.playCutsceneSwell();
        set({
          phase: 'cutscene',
          activeCutsceneId: id,
          cutsceneNextPhase: nextPhase,
          seenCutscenes: state.seenCutscenes.includes(id)
            ? state.seenCutscenes
            : [...state.seenCutscenes, id]
        });
      },

      finishCutscene: () => {
        const nextPhase = get().cutsceneNextPhase || 'explore';
        set({
          phase: nextPhase === 'cutscene' ? 'explore' : nextPhase,
          activeCutsceneId: null
        });
      },

      returnToCity: () =>
        set({
          phase: 'explore',
          briefingView: 'city',
          playerPos: { ...PRECINCT_SPAWN }
        }),

      selectSuspect: (id) => {
        const exists = get().activeCase.suspects.some(
          (suspect) => suspect.id === id
        );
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

      toggleAudio: () => {
        const next = !get().audioEnabled;
        audioEngine.setAudioEnabled(next);
        set({ audioEnabled: next });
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
        const wasAlreadyBroken = state.brokenSuspectIds.includes(suspect.id);
        const startingStress =
          state.suspectStress[suspect.id] ?? suspect.initialStress;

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
        activeAbortController?.abort();
        const controller = new AbortController();
        activeAbortController = controller;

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
            presentedClue,
            {
              signal: controller.signal,
              isAlreadyBroken: wasAlreadyBroken,
              currentStress: startingStress
            }
          );

          if (requestSession !== sessionVersion || controller.signal.aborted) {
            return;
          }

          const latest = get();
          const currentStress =
            latest.suspectStress[suspect.id] ?? suspect.initialStress;
          const nextStress = clampStress(currentStress + aiResponse.stressDelta);

          const validUnlockedClue =
            !wasAlreadyBroken &&
            aiResponse.unlockedClueId &&
            latest.activeCase.clues.some(
              (c) => c.id === aiResponse.unlockedClueId
            )
              ? aiResponse.unlockedClueId
              : null;

          const isNewClue =
            validUnlockedClue !== null &&
            !latest.unlockedClueIds.includes(validUnlockedClue);

          const nextUnlockedClueIds = isNewClue
            ? [...latest.unlockedClueIds, validUnlockedClue]
            : latest.unlockedClueIds;

          // Only break alibi when contradiction actually breaks the suspect (not merely on 75% sharp-question stress)
          const isBrokenNow =
            !wasAlreadyBroken && validUnlockedClue === suspect.unlocksClueId;
          const nextBrokenSuspectIds = isBrokenNow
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
              unlockedClueId: isNewClue ? validUnlockedClue : null,
              demeanor: aiResponse.demeanor,
              suggestedFollowUps: aiResponse.suggestedFollowUps
            }
          };

          let nextDecisions = latest.decisionHistory;

          if (isNewClue && validUnlockedClue) {
            const unlockedClue = latest.activeCase.clues.find(
              (c) => c.id === validUnlockedClue
            );
            const contradiction = latest.activeCase.contradictions.find(
              (item) =>
                item.suspectId === suspect.id &&
                item.clueId === presentedClue?.id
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
              description: aiResponse.demeanor,
              suspectId: suspect.id,
              outcome: 'negative'
            });
          }

          if (isBrokenNow) {
            nextDecisions = appendDecisionNode(nextDecisions, {
              type: 'suspect_broken',
              title: `Suspect Broken: ${suspect.name}`,
              description: `${suspect.name}'s cover story collapsed under direct contradicting evidence.`,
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
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') {
            return;
          }
          throw error;
        } finally {
          if (activeAbortController === controller) {
            activeAbortController = null;
          }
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
        activeAbortController?.abort();
        activeAbortController = null;
        const keepAudio = get().audioEnabled;
        set(createInitialState(case01, keepAudio));
      }
    }),
    {
      name: SAVE_STORAGE_KEY,
      storage: createJSONStorage(() => window.localStorage),
      partialize: (state) => ({
        phase: state.phase === 'cutscene' ? state.cutsceneNextPhase : state.phase,
        playerPos: state.playerPos,
        collectedFieldClueIds: state.collectedFieldClueIds,
        seenCutscenes: state.seenCutscenes,
        selectedSuspectId: state.selectedSuspectId,
        pinnedClueId: state.pinnedClueId,
        unlockedClueIds: state.unlockedClueIds,
        suspectStress: state.suspectStress,
        brokenSuspectIds: state.brokenSuspectIds,
        chatHistories: state.chatHistories,
        decisionHistory: state.decisionHistory,
        accusationResult: state.accusationResult,
        audioEnabled: state.audioEnabled
      }),
      onRehydrateStorage: () => (rehydrated) => {
        if (rehydrated) {
          audioEngine.setAudioEnabled(rehydrated.audioEnabled);
        }
      }
    }
  )
);
