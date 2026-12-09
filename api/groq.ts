import { buildValidatedGroqUpstreamPayload } from '../src/services/interrogationProtocol.js';

const GROQ_UPSTREAM_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MAX_BODY_BYTES = 16 * 1024;
const SHORT_WINDOW_MS = 60_000;
const SHORT_WINDOW_LIMIT = 20;
const LONG_WINDOW_MS = 3_600_000;
const LONG_WINDOW_LIMIT = 120;
const MAX_RATE_BUCKET_KEYS = 2_000;

interface RateBucket {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateBucket>();

function jsonResponse(
  status: number,
  payload: unknown,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders
    }
  });
}

function isLocalHostname(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

function stripPort(hostHeader: string): string {
  const trimmed = hostHeader.trim().toLowerCase();
  if (trimmed.startsWith('[')) {
    const endBracket = trimmed.indexOf(']');
    return endBracket !== -1 ? trimmed.slice(0, endBracket + 1) : trimmed;
  }
  return trimmed.split(':')[0];
}

function checkSameOrigin(request: Request): boolean {
  const secFetchSite = request.headers.get('sec-fetch-site')?.trim().toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return false;
  }

  const originHeader = request.headers.get('origin');
  if (!originHeader) {
    return true;
  }

  let originUrl: URL;
  try {
    originUrl = new URL(originHeader);
  } catch {
    return false;
  }

  const rawHost =
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    request.headers.get('host')?.trim() ||
    '';
  if (!rawHost) {
    return false;
  }

  if (originUrl.host.toLowerCase() === rawHost.toLowerCase()) {
    return true;
  }

  return (
    isLocalHostname(originUrl.hostname.toLowerCase()) &&
    isLocalHostname(stripPort(rawHost))
  );
}

function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

function checkRateLimit(clientIp: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const existing = rateBuckets.get(clientIp);
  const recent = (existing?.timestamps ?? []).filter(
    (ts) => now - ts < LONG_WINDOW_MS
  );

  const shortRecent = recent.filter((ts) => now - ts < SHORT_WINDOW_MS);
  if (shortRecent.length >= SHORT_WINDOW_LIMIT) {
    const oldestShort = shortRecent[0];
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldestShort + SHORT_WINDOW_MS - now) / 1000)
    );
    return { allowed: false, retryAfterSec };
  }

  if (recent.length >= LONG_WINDOW_LIMIT) {
    const oldestLong = recent[0];
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldestLong + LONG_WINDOW_MS - now) / 1000)
    );
    return { allowed: false, retryAfterSec };
  }

  recent.push(now);
  if (rateBuckets.has(clientIp)) {
    rateBuckets.delete(clientIp);
  } else if (rateBuckets.size >= MAX_RATE_BUCKET_KEYS) {
    const oldestKey = rateBuckets.keys().next().value;
    if (oldestKey !== undefined) {
      rateBuckets.delete(oldestKey);
    }
  }
  rateBuckets.set(clientIp, { timestamps: recent });

  return { allowed: true };
}

export async function POST(request: Request): Promise<Response> {
  if (!checkSameOrigin(request)) {
    return jsonResponse(403, { error: 'Forbidden origin' });
  }

  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  if (!contentType.includes('application/json')) {
    return jsonResponse(415, { error: 'Content-Type must be application/json' });
  }

  const rateStatus = checkRateLimit(getClientIp(request));
  if (!rateStatus.allowed) {
    return jsonResponse(
      429,
      { error: 'Rate limit exceeded. Please wait before retrying.' },
      { 'Retry-After': String(rateStatus.retryAfterSec ?? 60) }
    );
  }

  const apiKey = (process.env.GROQ_API_KEY || '').trim();
  if (!apiKey) {
    console.error('[api/groq] Server GROQ_API_KEY is not configured');
    return jsonResponse(503, { error: 'AI service is not configured' });
  }

  let parsedBody: unknown;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
      return jsonResponse(413, { error: 'Request payload exceeds 16 KB limit' });
    }
    parsedBody = JSON.parse(raw) as unknown;
  } catch {
    return jsonResponse(400, { error: 'Malformed JSON body' });
  }

  const validation = buildValidatedGroqUpstreamPayload(parsedBody);
  if (!validation.ok) {
    return jsonResponse(validation.status, { error: validation.error });
  }

  try {
    const upstreamRes = await fetch(GROQ_UPSTREAM_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(validation.upstreamPayload),
      signal: AbortSignal.timeout(20000)
    });

    if (!upstreamRes.ok) {
      console.error('[api/groq] Upstream error', {
        model: validation.model,
        status: upstreamRes.status
      });
      return jsonResponse(upstreamRes.status === 429 ? 429 : 502, {
        error: 'AI service temporarily unavailable'
      });
    }

    const upstreamJson = (await upstreamRes.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = upstreamJson?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      console.error('[api/groq] Upstream returned empty completion', {
        model: validation.model
      });
      return jsonResponse(502, { error: 'AI service temporarily unavailable' });
    }

    return jsonResponse(200, {
      choices: [{ message: { content } }]
    });
  } catch (error) {
    console.error('[api/groq] Request failed', {
      model: validation.model,
      message: error instanceof Error ? error.message : 'Unknown error'
    });
    return jsonResponse(502, { error: 'AI service temporarily unavailable' });
  }
}
