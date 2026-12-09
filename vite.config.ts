import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const GROQ_UPSTREAM_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MAX_BODY_BYTES = 64 * 1024;
const ALLOWED_MODELS = new Set([
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b'
]);

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function readJsonBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        req.destroy();
        reject(new Error('PAYLOAD_TOO_LARGE'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function createGroqProxyPlugin(apiKey: string): Plugin {
  const middleware = async (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void
  ) => {
    const pathname = req.url?.split('?')[0];
    if (pathname !== '/api/groq') {
      next();
      return;
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    if (!apiKey) {
      sendJson(res, 503, { error: 'Server GROQ_API_KEY is not configured' });
      return;
    }

    let parsedBody: Record<string, unknown>;
    try {
      const raw = await readJsonBody(req);
      const json = JSON.parse(raw) as unknown;
      if (!json || typeof json !== 'object' || Array.isArray(json)) {
        sendJson(res, 400, { error: 'Invalid request body' });
        return;
      }
      parsedBody = json as Record<string, unknown>;
    } catch (error) {
      if (error instanceof Error && error.message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, { error: 'Request payload exceeds 64 KB limit' });
        return;
      }
      sendJson(res, 400, { error: 'Malformed JSON body' });
      return;
    }

    const model = parsedBody.model;
    if (typeof model !== 'string' || !ALLOWED_MODELS.has(model)) {
      sendJson(res, 400, { error: 'Unsupported model requested' });
      return;
    }

    if (!Array.isArray(parsedBody.messages)) {
      sendJson(res, 400, { error: 'Missing messages array' });
      return;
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

      const responseText = await upstreamRes.text();
      res.statusCode = upstreamRes.status;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(responseText);
    } catch {
      sendJson(res, 502, { error: 'Upstream Groq request failed' });
    }
  };

  return {
    name: 'mystery-quest-groq-proxy',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const serverApiKey = (
    env.GROQ_API_KEY ||
    env.VITE_GROQ_API_KEY ||
    process.env.GROQ_API_KEY ||
    ''
  ).trim();

  return {
    base: env.VITE_BASE_PATH || process.env.VITE_BASE_PATH || '/',
    plugins: [react(), tailwindcss(), createGroqProxyPlugin(serverApiKey)]
  };
});
