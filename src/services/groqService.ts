import type {
  AITelemetryResponse,
  CaseData,
  ChatMessage,
  Clue,
  Suspect
} from '../types/game';
import {
  GROQ_MODELS,
  MAX_HISTORY_CONTENT_CHARS,
  MAX_HISTORY_MESSAGES,
  sanitizePlayerQuestion,
  type InterrogateRequestPayload
} from './interrogationProtocol';

const GROQ_ENDPOINT = '/api/groq';
const REQUEST_TIMEOUT_MS = 12000;

const SPOILER_REGEX =
  /(acoustic|defeat\s+device|briefing\s+deck|cover-up\s+order|executive\s+directive|edc17|akustik|\bcarb\b)/i;

interface GroqCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
}

export interface InterrogateOptions {
  signal?: AbortSignal;
  isAlreadyBroken?: boolean;
  currentStress?: number;
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function combineAbortSignals(
  callerSignal: AbortSignal | undefined,
  timeoutMs: number
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(
    () => controller.abort(new DOMException('Request timed out', 'TimeoutError')),
    timeoutMs
  );

  const onCallerAbort = () => {
    controller.abort(callerSignal?.reason ?? new DOMException('Aborted', 'AbortError'));
  };

  if (callerSignal) {
    if (callerSignal.aborted) {
      onCallerAbort();
    } else {
      callerSignal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      globalThis.clearTimeout(timer);
      if (callerSignal) {
        callerSignal.removeEventListener('abort', onCallerAbort);
      }
    }
  };
}

function parseModelJson(rawContent: string): unknown {
  const trimmed = rawContent.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(unfenced);
}

function buildFallbackResponse(
  suspect: Suspect,
  caseData: CaseData,
  playerMessage: string,
  presentedClue: Clue | null,
  chatHistory: ChatMessage[] = [],
  isAlreadyBroken = false
): AITelemetryResponse {
  const isTriggerMatch =
    !isAlreadyBroken && presentedClue?.id === suspect.triggerClueId;
  const unlocksClue = caseData.clues.find((c) => c.id === suspect.unlocksClueId);
  const unlocksLabel = unlocksClue?.title ?? suspect.unlocksClueId;

  if (isAlreadyBroken) {
    return {
      reply:
        'I’ve already given you everything I know on the record, Investigator. Follow the paper trail up the chain—don’t keep pressing the same point here.',
      stressDelta: 0,
      lieDetected: false,
      unlockedClueId: null,
      demeanor:
        'He sits slouched back in the chair, hands open on the tabletop, exhausted.',
      suggestedFollowUps: suspect.suggestedQuestions.slice(0, 3)
    };
  }

  if (isTriggerMatch) {
    if (suspect.id === 's1') {
      return {
        reply:
          'Wait—where did you get that test-detection code? Look, the engine couldn’t pass US clean-air limits without ruining gas mileage, so we buried that cheat mode years ago and warned US compliance—I’m not taking the fall alone!',
        stressDelta: 45,
        lieDetected: true,
        unlockedClueId: suspect.unlocksClueId,
        demeanor:
          'His shoulders slump and his hands tremble slightly on the table edge as his voice cracks.',
        suggestedFollowUps: [
          'Who in the US compliance office received your warning?',
          'Did German executives approve burying that code before launch?',
          'How long were those highway pollution numbers swept under the rug?'
        ]
      };
    }

    if (suspect.id === 's2') {
      return {
        reply:
          'That email chain was supposed to stay locked inside our US office... Fine. Yes, I knew before August, but headquarters ordered us to call them minor technical glitches at the California meeting until 2016 sales cleared!',
        stressDelta: 42,
        lieDetected: true,
        unlockedClueId: suspect.unlocksClueId,
        demeanor:
          'He loosens his collar with two fingers and stares down at the table, his rehearsed cadence gone.',
        suggestedFollowUps: [
          'Who in Germany sent the orders for your August meeting?',
          'Did Heinz-Jakob Neusser know what you planned to tell officials?',
          'What happened inside the company once the 2016 models were cleared?'
        ]
      };
    }

    if (suspect.id === 's3') {
      return {
        reply:
          'Put that briefing deck away—none of us wanted to wreck US profits over a €350 exhaust upgrade! Yes, I signed off on keeping regulators in the dark, because sales targets don’t pause for hearings.',
        stressDelta: 48,
        lieDetected: true,
        unlockedClueId: suspect.unlocksClueId,
        demeanor:
          'His jaw locks tight and his posture stiffens rigidly in the chair, color draining from his face.',
        suggestedFollowUps: [
          'Who else on the leadership board backed rejecting the hardware upgrade?',
          'When did you first sign off on deploying the cheat software?',
          'Are you claiming no one above your office reviewed that order?'
        ]
      };
    }

    return {
      reply: `Damn it—that ${presentedClue?.title ?? 'evidence'} leaves me no room to spin this. Check ${unlocksLabel}; that’s where the real paper trail lives.`,
      stressDelta: 42,
      lieDetected: true,
      unlockedClueId: suspect.unlocksClueId,
      demeanor:
        'He exhales sharply, leans back, and avoids the detective’s eyes.',
      suggestedFollowUps: [
        'Who else was copied on that paper trail?',
        'When did leadership realize the story wouldn’t hold?',
        'Did anyone push back against hiding the test results?'
      ]
    };
  }

  const lowerMsg = playerMessage.toLowerCase();
  const isSharpQuestion =
    presentedClue !== null ||
    /(pollution|highway|exhaust|lab|recall|email|approval|cover|lie|40x|cheat|software|test|california|headquarters)/.test(
      lowerMsg
    );
  const stressDelta = isSharpQuestion ? 12 : 4;
  const turnIndex = chatHistory.filter((m) => m.sender === 'detective').length;

  if (presentedClue) {
    if (suspect.id === 's1') {
      return {
        reply: `Showing me "${presentedClue.title}" doesn’t prove anyone cheated on purpose. Highway weather and road heat skew readings—bring me actual engine code if you want to accuse my team.`,
        stressDelta,
        lieDetected: false,
        unlockedClueId: null,
        demeanor:
          'He folds his arms tight across his chest and forces a brisk, defensive nod.',
        suggestedFollowUps: [
          'Why did weather only affect highway runs and never lab tests?',
          'Who reviewed your team’s engine software before launch?',
          'Could a broken sensor explain readings 40 times above the limit?'
        ]
      };
    }
    if (suspect.id === 's2') {
      return {
        reply: `You’re reading bad intent into "${presentedClue.title}" where none exists. My office passed along engineering’s update notes in good faith—unless you have proof otherwise, we’re done here.`,
        stressDelta,
        lieDetected: true,
        unlockedClueId: null,
        demeanor:
          'He smooths his cufflinks calmly, keeping his gaze steady and unblinking.',
        suggestedFollowUps: [
          'Who on the engineering side wrote those update notes?',
          'Did your office test any recalled cars before filing the notice?',
          'Why did California inspectors still see the same spike months later?'
        ]
      };
    }
    if (suspect.id === 's3') {
      return {
        reply: `"${presentedClue.title}" is a technical detail from miles below my desk. Thousands of pages of engineering specs move through testing every year without crossing the boardroom.`,
        stressDelta,
        lieDetected: true,
        unlockedClueId: null,
        demeanor:
          'He leans back slowly with a cool, practiced stillness in his shoulders.',
        suggestedFollowUps: [
          'Who at the executive level sets emissions compliance goals?',
          'How could unapproved code reach half a million showroom cars?',
          'Did your office review the 2014 voluntary recall results?'
        ]
      };
    }
  }

  const s1Variants: AITelemetryResponse[] = [
    {
      reply:
        'Steep hills and cold engine starts push exhaust temperatures all over the map, Investigator. You’re looking at a messy real-world calibration glitch, not some conspiracy.',
      stressDelta,
      lieDetected: true,
      unlockedClueId: null,
      demeanor:
        'He shifts his weight in the chair and wipes a palm slowly along his knee.',
      suggestedFollowUps: [
        'How does a cold-start glitch last for hundreds of highway miles?',
        'Why did the glitch disappear inside every indoor test lab?',
        'Did anyone flag those temperature swings during early road trials?'
      ]
    },
    {
      reply:
        'An indoor test rig uses fixed cooling fans and steady rollers with zero wind drag. Comparing a clean test bay to steep California highways is apples and oranges.',
      stressDelta,
      lieDetected: false,
      unlockedClueId: null,
      demeanor:
        'He taps his pen twice against his notepad while waiting for your response.',
      suggestedFollowUps: [
        'Didn’t the cars also fail on flat, steady stretches of highway?',
        'Which engineering group calibrated the road-load settings?',
        'Could cooling fans alone drop exhaust pollution by fortyfold?'
      ]
    },
    {
      reply:
        'Look, my group tuned engine timing across dozens of prototypes years ago. I didn’t handle US filings or executive budgets—ask compliance if you dislike their paperwork.',
      stressDelta,
      lieDetected: false,
      unlockedClueId: null,
      demeanor: 'He glances briefly toward the closed door, his jaw tightening.',
      suggestedFollowUps: [
        'Who signed off on your prototype tuning before US sales began?',
        'Did you ever warn US compliance about the highway numbers?',
        'Which hardware limits gave your team trouble during testing?'
      ]
    }
  ];

  const s2Variants: AITelemetryResponse[] = [
    {
      reply:
        'We scheduled technical briefings in California and issued a voluntary recall the moment questions came up. That’s standard regulatory cooperation.',
      stressDelta,
      lieDetected: true,
      unlockedClueId: null,
      demeanor:
        'He keeps both hands folded neatly on the table, his expression clipped and formal.',
      suggestedFollowUps: [
        'Why did recalled cars keep failing road checks afterward?',
        'Who approved the exact message you delivered to officials?',
        'How long did your office investigate before launching the recall?'
      ]
    },
    {
      reply:
        'Our 2014 patch targeted specific sensor timing issues reported by service teams. If road results stayed messy afterward, engineering hadn’t found the final answer yet.',
      stressDelta,
      lieDetected: false,
      unlockedClueId: null,
      demeanor:
        'He pauses a half-second before speaking, measuring every word.',
      suggestedFollowUps: [
        'Why tell regulators the recall worked before testing it on roads?',
        'When did engineers report back after the May 2015 road checks?',
        'Were 2016 showroom approvals already pending during those talks?'
      ]
    }
  ];

  const s3Variants: AITelemetryResponse[] = [
    {
      reply:
        'Leadership sets sales and efficiency targets; we do not write individual lines of car computer code. If someone cut corners, look down the chain at rogue engineers.',
      stressDelta,
      lieDetected: true,
      unlockedClueId: null,
      demeanor:
        'He stares flatly across the table without blinking or shifting his posture.',
      suggestedFollowUps: [
        'How could rogue staff push secret code through factory sign-off?',
        'Why wasn’t cleaner exhaust hardware installed in the first place?',
        'When did German leadership first hear about the highway study?'
      ]
    },
    {
      reply:
        'Hardware budgets for US diesels were weighed by finance and development panels years ago. I pushed for competitive mileage, never anything unlawful.',
      stressDelta,
      lieDetected: true,
      unlockedClueId: null,
      demeanor:
        'His fingers drum once against the tabletop before resting completely still.',
      suggestedFollowUps: [
        'Who chaired the budget panel that rejected cleaner hardware?',
        'What options did engineers say were left if hardware was cut?',
        'Did your directorate review the US office’s summer briefings?'
      ]
    }
  ];

  if (suspect.id === 's1') return s1Variants[turnIndex % s1Variants.length];
  if (suspect.id === 's2') return s2Variants[turnIndex % s2Variants.length];
  if (suspect.id === 's3') return s3Variants[turnIndex % s3Variants.length];

  return {
    reply:
      'I’ve already given you my statement, Investigator. Unless you have hard proof contradicting it, we have nothing more to discuss.',
    stressDelta,
    lieDetected: false,
    unlockedClueId: null,
    demeanor: 'He keeps his posture composed and holds a steady, unreadable gaze.',
    suggestedFollowUps: [
      'Walk me through your timeline from early 2015.',
      'Who signed off on your department’s filings?',
      'What happens when we compare your story against internal logs?'
    ]
  };
}

function sanitizeNormalizedFollowUps(
  rawFollowUps: unknown,
  suspect: Suspect,
  guardSpoilers: boolean
): string[] {
  const candidates = Array.isArray(rawFollowUps)
    ? rawFollowUps
        .filter(
          (item): item is string =>
            typeof item === 'string' && item.trim().length > 0
        )
        .map((item) => item.trim().slice(0, 96))
        .filter((item) => !guardSpoilers || !SPOILER_REGEX.test(item))
    : [];

  const result: string[] = [];
  const seen = new Set<string>();
  for (const q of [...candidates, ...suspect.suggestedQuestions]) {
    const key = q.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(q);
      if (result.length === 3) break;
    }
  }
  return result;
}

function normalizeTelemetryResponse(
  raw: unknown,
  suspect: Suspect,
  caseData: CaseData,
  playerMessage: string,
  presentedClue: Clue | null,
  chatHistory: ChatMessage[],
  isAlreadyBroken: boolean
): AITelemetryResponse {
  if (!raw || typeof raw !== 'object') {
    return buildFallbackResponse(
      suspect,
      caseData,
      playerMessage,
      presentedClue,
      chatHistory,
      isAlreadyBroken
    );
  }

  const parsed = raw as Record<string, unknown>;
  const rawReply = typeof parsed.reply === 'string' ? parsed.reply.trim() : '';
  if (!rawReply) {
    return buildFallbackResponse(
      suspect,
      caseData,
      playerMessage,
      presentedClue,
      chatHistory,
      isAlreadyBroken
    );
  }

  const isTriggerMatch =
    !isAlreadyBroken && presentedClue?.id === suspect.triggerClueId;
  const shouldGuardSpoilers = !isTriggerMatch && !isAlreadyBroken;

  const reply = rawReply.slice(0, 420);
  const rawStress =
    typeof parsed.stressDelta === 'number' && Number.isFinite(parsed.stressDelta)
      ? parsed.stressDelta
      : isTriggerMatch
        ? 42
        : isAlreadyBroken
          ? 0
          : 8;

  // Accept either "demeanor" or legacy "internalThought" key if model slips
  const rawDemeanorSource =
    typeof parsed.demeanor === 'string' && parsed.demeanor.trim()
      ? parsed.demeanor.trim()
      : typeof parsed.internalThought === 'string' && parsed.internalThought.trim()
        ? parsed.internalThought.trim()
        : '';

  const safeFallbackDemeanor = isTriggerMatch
    ? 'His shoulders drop slightly and his voice catches—that exhibit hit home.'
    : 'He pauses a beat, eyes flicking briefly toward the tabletop before answering.';

  const demeanor =
    rawDemeanorSource && (!shouldGuardSpoilers || !SPOILER_REGEX.test(rawDemeanorSource))
      ? rawDemeanorSource.slice(0, 180)
      : safeFallbackDemeanor;

  const suggestedFollowUps = sanitizeNormalizedFollowUps(
    parsed.suggestedFollowUps,
    suspect,
    shouldGuardSpoilers
  );

  if (isAlreadyBroken) {
    return {
      reply,
      stressDelta: clampNumber(rawStress, -5, 10),
      lieDetected: false,
      unlockedClueId: null,
      demeanor,
      suggestedFollowUps
    };
  }

  if (isTriggerMatch) {
    return {
      reply,
      stressDelta: clampNumber(rawStress, 35, 50),
      lieDetected: true,
      unlockedClueId: suspect.unlocksClueId,
      demeanor,
      suggestedFollowUps
    };
  }

  return {
    reply,
    stressDelta: clampNumber(rawStress, -5, 20),
    lieDetected: Boolean(parsed.lieDetected),
    unlockedClueId: null,
    demeanor,
    suggestedFollowUps
  };
}

export async function interrogateSuspect(
  suspect: Suspect,
  caseData: CaseData,
  chatHistory: ChatMessage[],
  playerMessage: string,
  presentedClue: Clue | null,
  options: InterrogateOptions = {}
): Promise<AITelemetryResponse> {
  if (options.signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const isAlreadyBroken = Boolean(options.isAlreadyBroken);
  const currentStress = options.currentStress ?? suspect.initialStress;
  const sanitizedQuestion = sanitizePlayerQuestion(playerMessage);

  const historyMessages: InterrogateRequestPayload['chatHistory'] = chatHistory
    .filter((msg) => msg.sender !== 'system')
    .slice(-MAX_HISTORY_MESSAGES)
    .map((msg) => ({
      role: msg.sender === 'detective' ? ('user' as const) : ('assistant' as const),
      content: sanitizePlayerQuestion(
        msg.presentedClueId
          ? `[Presented Clue: ${msg.presentedClueId}] ${msg.text}`
          : msg.text,
        MAX_HISTORY_CONTENT_CHARS
      )
    }))
    .filter((msg) => msg.content.length > 0);

  for (const model of GROQ_MODELS) {
    const { signal, cleanup } = combineAbortSignals(
      options.signal,
      REQUEST_TIMEOUT_MS
    );

    try {
      const payload: InterrogateRequestPayload = {
        model,
        caseId: caseData.id,
        suspectId: suspect.id,
        playerMessage: sanitizedQuestion,
        presentedClueId: presentedClue?.id ?? null,
        chatHistory: historyMessages,
        isAlreadyBroken,
        currentStress
      };

      const response = await fetch(GROQ_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
        signal
      });

      if (!response.ok) {
        console.warn(
          `[groqService] Model ${model} returned HTTP ${response.status}; trying next.`
        );
        continue;
      }

      const data = (await response.json()) as GroqCompletionResponse;
      const content = data.choices?.[0]?.message?.content;
      if (!content) {
        console.warn(
          `[groqService] Model ${model} returned empty content; trying next.`
        );
        continue;
      }

      const parsedJson = parseModelJson(content);
      return normalizeTelemetryResponse(
        parsedJson,
        suspect,
        caseData,
        sanitizedQuestion,
        presentedClue,
        chatHistory,
        isAlreadyBroken
      );
    } catch (error) {
      if (options.signal?.aborted) {
        throw error;
      }
      console.warn(
        `[groqService] Model ${model} request or JSON parsing failed; trying next.`,
        error
      );
    } finally {
      cleanup();
    }
  }

  return buildFallbackResponse(
    suspect,
    caseData,
    sanitizedQuestion,
    presentedClue,
    chatHistory,
    isAlreadyBroken
  );
}
