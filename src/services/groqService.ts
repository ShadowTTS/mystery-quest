import type {
  AITelemetryResponse,
  CaseData,
  ChatMessage,
  Clue,
  Suspect
} from '../types/game';

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = 'llama-3.3-70b-versatile';
const MAX_HISTORY_MESSAGES = 10;

interface GroqChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface GroqCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function buildSystemPrompt(
  suspect: Suspect,
  caseData: CaseData,
  presentedClue: Clue | null
): string {
  const isTriggerMatch = presentedClue?.id === suspect.triggerClueId;
  const unlocksClue = caseData.clues.find((c) => c.id === suspect.unlocksClueId);
  const contradiction = caseData.contradictions.find(
    (item) => item.suspectId === suspect.id && item.clueId === presentedClue?.id
  );

  const evidenceDirective = isTriggerMatch
    ? [
        `CRITICAL INTERROGATION STATE: The investigator just confronted you with "${presentedClue?.title}" (${presentedClue?.id}), which is your direct trigger contradiction.`,
        contradiction
          ? `Contradiction exposed: ${contradiction.contradictionSummary}`
          : '',
        `You MUST crack under pressure in character, admit or slip the core truth pointing to "${unlocksClue?.title ?? suspect.unlocksClueId}", set "stressDelta" between 35 and 50, set "lieDetected": true, and set "unlockedClueId": "${suspect.unlocksClueId}".`
      ]
        .filter(Boolean)
        .join('\n')
    : presentedClue
      ? `The investigator presented "${presentedClue.title}" (${presentedClue.id}), which is NOT your trigger contradiction. Dismiss, deflect, or minimize it in character. You MUST set "unlockedClueId": null and "stressDelta" between -5 and 20 depending on how sharp the question is.`
      : `No trigger evidence has broken your alibi yet. Stay guarded, defensive, and evasive. You MUST set "unlockedClueId": null and "stressDelta" between -5 and 20 based on how incisive the investigator's question is.`;

  return [
    `You are roleplaying as ${suspect.name} (${suspect.role}) inside a dark-noir EPA corporate crime interrogation.`,
    `Case: ${caseData.caseNumber} — ${caseData.title}.`,
    `Case Premise: ${caseData.premise}`,
    `Your Personality: ${suspect.personality}`,
    `Your Cover Alibi: ${suspect.alibi}`,
    `Your Hidden Truth (guard unless cornered by trigger evidence): ${suspect.secretTruth}`,
    '',
    'STYLE & OUTPUT RULES:',
    '- Stay strictly in character: defensive, evasive, tense dark-noir tone.',
    '- Keep "reply" to at most 2–3 punchy sentences.',
    '- Output ONLY a single valid JSON object with exact keys:',
    '  { "reply": string, "stressDelta": number, "lieDetected": boolean, "unlockedClueId": string | null, "internalThought": string }',
    '- "internalThought" should be a short 1-sentence noir inner monologue revealing your true reaction.',
    '',
    evidenceDirective
  ].join('\n');
}

function buildFallbackResponse(
  suspect: Suspect,
  caseData: CaseData,
  playerMessage: string,
  presentedClue: Clue | null
): AITelemetryResponse {
  const isTriggerMatch = presentedClue?.id === suspect.triggerClueId;
  const unlocksClue = caseData.clues.find((c) => c.id === suspect.unlocksClueId);
  const unlocksLabel = unlocksClue?.title ?? suspect.unlocksClueId;

  if (isTriggerMatch) {
    if (suspect.id === 's1') {
      return {
        reply:
          'Wait—where did you get that EDC17 routine? Look, the engine couldn’t pass US NOx limits without ruining fuel economy, so we buried the acoustic mode years ago and briefed compliance—I’m not taking the fall alone!',
        stressDelta: 45,
        lieDetected: true,
        unlockedClueId: suspect.unlocksClueId,
        internalThought:
          'They decompiled the dyno-detection logic; if I don’t point them to the compliance email chain, DOJ will bury me.'
      };
    }

    if (suspect.id === 's2') {
      return {
        reply:
          'That thread was supposed to stay inside Auburn Hills... Fine. Yes, I was briefed before August, but Wolfsburg ordered us to call it an irregularity at CARB until the 2016 certificates cleared!',
        stressDelta: 42,
        lieDetected: true,
        unlockedClueId: suspect.unlocksClueId,
        internalThought:
          'They have the internal email—my only move left is showing I was following Wolfsburg’s CARB briefing deck.'
      };
    }

    if (suspect.id === 's3') {
      return {
        reply:
          'Put that deck away—none of us wanted to risk the US market over a €350 urea tank! Yes, I signed off on the software rollout and told them to stall CARB, because corporate targets don’t wait for EPA hearings.',
        stressDelta: 48,
        lieDetected: true,
        unlockedClueId: suspect.unlocksClueId,
        internalThought:
          'The CARB deck ties directly back to Wolfsburg; the rogue-engineers story just collapsed.'
      };
    }

    return {
      reply: `Damn it—that ${presentedClue?.title ?? 'evidence'} leaves me no room to spin this. Check ${unlocksLabel}; that’s where the real paper trail lives.`,
      stressDelta: 42,
      lieDetected: true,
      unlockedClueId: suspect.unlocksClueId,
      internalThought:
        'They found the exact contradiction; holding the cover story any longer is impossible.'
    };
  }

  const lowerMsg = playerMessage.toLowerCase();
  const isSharpQuestion =
    presentedClue !== null ||
    /(nox|dyno|software|defeat|carb|epa|recall|email|approval|cover|lie|40x|wolfsburg)/.test(
      lowerMsg
    );
  const stressDelta = isSharpQuestion ? 12 : 4;

  if (presentedClue) {
    if (suspect.id === 's1') {
      return {
        reply: `That ${presentedClue.title} doesn’t prove intent on my desk. Road sensors drift under thermal load—show me actual firmware logic if you’re accusing me of rigging anything.`,
        stressDelta,
        lieDetected: true,
        unlockedClueId: null,
        internalThought:
          'Close, too close—thankfully they haven’t put the raw dyno-detection snippet in front of me yet.'
      };
    }
    if (suspect.id === 's2') {
      return {
        reply: `You’re reading malice into ${presentedClue.title} where none exists. My office relayed engineering’s recall notes to regulators in good faith—unless you have proof I knew otherwise, we’re done here.`,
        stressDelta,
        lieDetected: true,
        unlockedClueId: null,
        internalThought:
          'Keep the tone measured; as long as they lack the internal engineering email, my CARB timeline holds.'
      };
    }
    if (suspect.id === 's3') {
      return {
        reply: `${presentedClue.title} is an operational detail from below my pay grade. Half a million lines of calibration code don’t pass across the boardroom table without someone hiding them from us.`,
        stressDelta,
        lieDetected: true,
        unlockedClueId: null,
        internalThought:
          'Deflect downward and stay cold; they still haven’t linked the August CARB strategy to Wolfsburg.'
      };
    }
  }

  if (suspect.id === 's1') {
    return {
      reply:
        'Highway grades and cold starts push exhaust temperatures all over the map, Investigator. You’re chasing a transient calibration glitch, not some grand conspiracy.',
      stressDelta,
      lieDetected: isSharpQuestion,
      unlockedClueId: null,
      internalThought:
        'Stick to cold-start physics and keep breathing steady—don’t mention the acoustic function.'
    };
  }

  if (suspect.id === 's2') {
    return {
      reply:
        'We scheduled technical briefings with CARB and initiated a voluntary software campaign the moment discrepancies surfaced. That is the definition of regulatory cooperation.',
      stressDelta,
      lieDetected: isSharpQuestion,
      unlockedClueId: null,
      internalThought:
        'Say "irregularities," never "defeat device"—every word in this room is on the record.'
    };
  }

  if (suspect.id === 's3') {
    return {
      reply:
        'Executive leadership sets emissions compliance targets; we do not write individual lines of Bosch controller code. If laws were broken, look for rogue engineers trying to cut corners.',
      stressDelta,
      lieDetected: isSharpQuestion,
      unlockedClueId: null,
      internalThought:
        'Plausible deniability is an armor plating—never let them trace a directive to my signature.'
    };
  }

  return {
    reply:
      'I’ve already given you my statement, Investigator. Unless you have hard proof contradicting it, stop wasting both our time.',
    stressDelta,
    lieDetected: isSharpQuestion,
    unlockedClueId: null,
    internalThought: 'Stay composed and yield nothing without concrete evidence.'
  };
}

function normalizeTelemetryResponse(
  raw: unknown,
  suspect: Suspect,
  caseData: CaseData,
  playerMessage: string,
  presentedClue: Clue | null
): AITelemetryResponse {
  if (!raw || typeof raw !== 'object') {
    return buildFallbackResponse(suspect, caseData, playerMessage, presentedClue);
  }

  const parsed = raw as Record<string, unknown>;
  const reply = typeof parsed.reply === 'string' ? parsed.reply.trim() : '';
  if (!reply) {
    return buildFallbackResponse(suspect, caseData, playerMessage, presentedClue);
  }

  const isTriggerMatch = presentedClue?.id === suspect.triggerClueId;
  const rawStress =
    typeof parsed.stressDelta === 'number' && Number.isFinite(parsed.stressDelta)
      ? parsed.stressDelta
      : isTriggerMatch
        ? 42
        : 8;

  const internalThought =
    typeof parsed.internalThought === 'string' && parsed.internalThought.trim()
      ? parsed.internalThought.trim()
      : isTriggerMatch
        ? 'The evidence hit dead center—the cover story is slipping out of reach.'
        : 'Keep the mask up and give the investigator nothing actionable.';

  if (isTriggerMatch) {
    return {
      reply,
      stressDelta: clampNumber(rawStress, 35, 50),
      lieDetected: true,
      unlockedClueId: suspect.unlocksClueId,
      internalThought
    };
  }

  return {
    reply,
    stressDelta: clampNumber(rawStress, -5, 20),
    lieDetected: Boolean(parsed.lieDetected),
    unlockedClueId: null,
    internalThought
  };
}

export async function interrogateSuspect(
  suspect: Suspect,
  caseData: CaseData,
  chatHistory: ChatMessage[],
  playerMessage: string,
  presentedClue: Clue | null
): Promise<AITelemetryResponse> {
  const apiKey = (import.meta.env.VITE_GROQ_API_KEY as string | undefined)?.trim();
  if (!apiKey) {
    console.warn('[groqService] VITE_GROQ_API_KEY missing; using local noir fallback.');
    return buildFallbackResponse(suspect, caseData, playerMessage, presentedClue);
  }

  const historyMessages: GroqChatMessage[] = chatHistory
    .filter((msg) => msg.sender !== 'system')
    .slice(-MAX_HISTORY_MESSAGES)
    .map((msg) => ({
      role: msg.sender === 'detective' ? 'user' : 'assistant',
      content: msg.presentedClueId
        ? `[Presented Clue: ${msg.presentedClueId}] ${msg.text}`
        : msg.text
    }));

  const currentUserPrompt = presentedClue
    ? [
        `[PRESENTED EVIDENCE: ${presentedClue.title} (${presentedClue.id})]`,
        `Summary: ${presentedClue.summary}`,
        `Forensic Details: ${presentedClue.details}`,
        `Investigator: ${playerMessage}`
      ].join('\n')
    : `Investigator: ${playerMessage}`;

  const messages: GroqChatMessage[] = [
    { role: 'system', content: buildSystemPrompt(suspect, caseData, presentedClue) },
    ...historyMessages,
    { role: 'user', content: currentUserPrompt }
  ];

  try {
    const response = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        temperature: 0.6,
        max_tokens: 350,
        response_format: { type: 'json_object' },
        messages
      })
    });

    if (!response.ok) {
      console.warn(
        `[groqService] Groq API returned HTTP ${response.status}; using fallback.`
      );
      return buildFallbackResponse(suspect, caseData, playerMessage, presentedClue);
    }

    const data = (await response.json()) as GroqCompletionResponse;
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      console.warn('[groqService] Empty Groq completion payload; using fallback.');
      return buildFallbackResponse(suspect, caseData, playerMessage, presentedClue);
    }

    const parsedJson: unknown = JSON.parse(content);
    return normalizeTelemetryResponse(
      parsedJson,
      suspect,
      caseData,
      playerMessage,
      presentedClue
    );
  } catch (error) {
    console.warn('[groqService] Request or JSON parsing failed; using fallback.', error);
    return buildFallbackResponse(suspect, caseData, playerMessage, presentedClue);
  }
}
