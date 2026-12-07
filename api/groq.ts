const GROQ_UPSTREAM_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MAX_BODY_BYTES = 64 * 1024;
const ALLOWED_MODELS = new Set([
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b'
]);

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

export async function POST(request: Request): Promise<Response> {
  const apiKey = (
    process.env.GROQ_API_KEY ||
    process.env.VITE_GROQ_API_KEY ||
    ''
  ).trim();

  if (!apiKey) {
    return jsonResponse(503, { error: 'Server GROQ_API_KEY is not configured' });
  }

  let parsedBody: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
      return jsonResponse(413, { error: 'Request payload exceeds 64 KB limit' });
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse(400, { error: 'Invalid request body' });
    }
    parsedBody = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse(400, { error: 'Malformed JSON body' });
  }

  const model = parsedBody.model;
  if (typeof model !== 'string' || !ALLOWED_MODELS.has(model)) {
    return jsonResponse(400, { error: 'Unsupported model requested' });
  }

  if (!Array.isArray(parsedBody.messages)) {
    return jsonResponse(400, { error: 'Missing messages array' });
  }

  const upstreamPayload: Record<string, unknown> = {
    model,
    messages: parsedBody.messages
  };
  if (typeof parsedBody.temperature === 'number') {
    upstreamPayload.temperature = parsedBody.temperature;
  }
  if (typeof parsedBody.max_completion_tokens === 'number') {
    upstreamPayload.max_completion_tokens = parsedBody.max_completion_tokens;
  }
  if (
    parsedBody.response_format &&
    typeof parsedBody.response_format === 'object'
  ) {
    upstreamPayload.response_format = parsedBody.response_format;
  }
  if (
    model.startsWith('openai/gpt-oss') &&
    typeof parsedBody.reasoning_effort === 'string'
  ) {
    upstreamPayload.reasoning_effort = parsedBody.reasoning_effort;
  }

  try {
    const upstreamRes = await fetch(GROQ_UPSTREAM_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(upstreamPayload),
      signal: AbortSignal.timeout(20000)
    });

    const text = await upstreamRes.text();
    return new Response(text, {
      status: upstreamRes.status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  } catch {
    return jsonResponse(502, { error: 'Upstream Groq request failed' });
  }
}
