export type ClueCategory =
  | 'telemetry'
  | 'code'
  | 'document'
  | 'communication'
  | 'directive';

export type ChatSender = 'detective' | 'suspect' | 'system';

export type CutsceneId = 'case_intro' | 'scene_arrival' | 'interrogation_entry';

export type DecisionNodeType =
  | 'briefing'
  | 'clue_collected'
  | 'interrogation'
  | 'evidence_presented'
  | 'contradiction_exposed'
  | 'clue_unlocked'
  | 'suspect_broken'
  | 'accusation';

export type DecisionOutcome = 'neutral' | 'positive' | 'negative' | 'critical';

export interface Clue {
  id: string;
  title: string;
  category: ClueCategory;
  summary: string;
  details: string;
  source: string;
  date: string;
  unlockedByDefault: boolean;
  unlockedBySuspectId?: string;
}

export interface Suspect {
  id: string;
  name: string;
  role: string;
  openingStatement: string;
  alibi: string;
  secretTruth: string;
  personality: string;
  initialStress: number;
  breakingThreshold: number;
  triggerClueId: string;
  unlocksClueId: string;
  suggestedQuestions: string[];
}

export interface Contradiction {
  id: string;
  suspectId: string;
  clueId: string;
  alibiClaim: string;
  contradictionSummary: string;
  stressSpike: number;
  unlocksClueId: string;
}

export interface AITelemetryResponse {
  reply: string;
  stressDelta: number;
  lieDetected: boolean;
  unlockedClueId: string | null;
  demeanor: string;
  suggestedFollowUps?: string[];
}

export interface ChatMessage {
  id: string;
  sender: ChatSender;
  text: string;
  timestamp: number;
  presentedClueId?: string;
  telemetry?: Omit<AITelemetryResponse, 'reply'>;
}

export interface DecisionNode {
  id: string;
  parentId: string | null;
  type: DecisionNodeType;
  title: string;
  description: string;
  timestamp: number;
  suspectId?: string;
  clueId?: string;
  outcome?: DecisionOutcome;
}

export interface AccusationResult {
  accusedSuspectId: string;
  presentedClueId: string;
  isCorrectCulprit: boolean;
  isCorrectEvidence: boolean;
  isVictory: boolean;
  outcomeTitle: string;
  outcomeSummary: string;
  environmentalImpactNote: string;
}

export interface CaseSolution {
  culpritId: string;
  requiredClueId: string;
  victoryTitle: string;
  victorySummary: string;
  failureTitle: string;
  failureSummary: string;
  realWorldImpact: string;
}

export interface CaseData {
  id: string;
  caseNumber: string;
  title: string;
  subtitle: string;
  year: number;
  location: string;
  themeTag: string;
  premise: string;
  environmentalStakes: string;
  suspects: Suspect[];
  clues: Clue[];
  contradictions: Contradiction[];
  solution: CaseSolution;
}
