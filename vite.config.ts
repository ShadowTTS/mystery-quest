import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { buildValidatedGroqUpstreamPayload } from './src/services/interrogationProtocol.js';

const GROQ_UPSTREAM_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MAX_BODY_BYTES = 16 * 1024;

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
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

    const contentType = String(req.headers['content-type'] ?? '').toLowerCase();
    if (!contentType.includes('application/json')) {
      sendJson(res, 415, { error: 'Content-Type must be application/json' });
      return;
    }

    if (!apiKey) {
      sendJson(res, 503, { error: 'Server GROQ_API_KEY is not configured' });
      return;
    }

    let parsedBody: unknown;
    try {
      const raw = await readJsonBody(req);
      parsedBody = JSON.parse(raw) as unknown;
    } catch (error) {
      if (error instanceof Error && error.message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, { error: 'Request payload exceeds 16 KB limit' });
        return;
      }
      sendJson(res, 400, { error: 'Malformed JSON body' });
      return;
    }

    const validation = buildValidatedGroqUpstreamPayload(parsedBody);
    if (!validation.ok) {
      sendJson(res, validation.status, { error: validation.error });
      return;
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
        console.error('[vite-proxy/groq] Upstream error', {
          model: validation.model,
          status: upstreamRes.status
        });
        sendJson(res, upstreamRes.status === 429 ? 429 : 502, {
          error: 'AI service temporarily unavailable'
        });
        return;
      }

      const upstreamJson = (await upstreamRes.json()) as {
        choices?: Array<{ message?: { content?: unknown } }>;
      };
      const content = upstreamJson?.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || !content.trim()) {
        sendJson(res, 502, { error: 'AI service temporarily unavailable' });
        return;
      }

      sendJson(res, 200, {
        choices: [{ message: { content } }]
      });
    } catch {
      sendJson(res, 502, { error: 'AI service temporarily unavailable' });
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
  const serverApiKey = (env.GROQ_API_KEY || process.env.GROQ_API_KEY || '').trim();

  return {
    base: env.VITE_BASE_PATH || process.env.VITE_BASE_PATH || '/',
    plugins: [react(), tailwindcss(), createGroqProxyPlugin(serverApiKey)]
  };
});
