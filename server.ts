import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const PRIMARY_SERVER_MODEL = 'gemini-helium';
const FAST_FALLBACK_MODEL = 'gemini-3.5-flash-lite';
let primaryCooldownUntil = 0;

function getServerAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' }, timeout: 10000 },
  });
}

function isQuotaOrTimeoutError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /429|RESOURCE_EXHAUSTED|rate limit|quota|timeout|timed out|aborted|503|UNAVAILABLE/i.test(msg);
}

function withFastTimeout<T>(promise: Promise<T>, ms = 8000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Server AI timed out after ${ms}ms`)), ms)
    ),
  ]);
}

function selectActiveServerModel(requested?: string): string {
  if (requested === FAST_FALLBACK_MODEL) return FAST_FALLBACK_MODEL;
  if (Date.now() < primaryCooldownUntil) return FAST_FALLBACK_MODEL;
  if (requested === PRIMARY_SERVER_MODEL) return PRIMARY_SERVER_MODEL;
  return PRIMARY_SERVER_MODEL;
}

async function runInteractionWithFallback<T>(
  requestedModel: string | undefined,
  run: (model: string) => Promise<T>
): Promise<{ interaction: T; modelUsed: string }> {
  const chosen = selectActiveServerModel(requestedModel);
  try {
    const interaction = await withFastTimeout(run(chosen), 8000);
    return { interaction, modelUsed: chosen };
  } catch (err) {
    if (chosen !== FAST_FALLBACK_MODEL && isQuotaOrTimeoutError(err)) {
      primaryCooldownUntil = Date.now() + 10 * 60 * 1000;
      const fallbackInteraction = await withFastTimeout(run(FAST_FALLBACK_MODEL), 10000);
      return { interaction: fallbackInteraction, modelUsed: FAST_FALLBACK_MODEL };
    }
    throw err;
  }
}

function checkPublicRelayUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: 'Invalid URL format.' };
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return { ok: false, error: 'Only http/https URLs allowed.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    host.endsWith('.internal')
  ) {
    return { ok: false, error: 'Local/private IP — browser connects directly without server relay.' };
  }
  return { ok: true, url: parsed };
}

async function fallbackPublicWebLookup(query: string): Promise<{
  summary: string;
  sources: Array<{ url: string; title?: string }>;
}> {
  const sources: Array<{ url: string; title?: string }> = [];
  const snippets: string[] = [];

  try {
    const ddgRes = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (ddgRes.ok) {
      const ddg = (await ddgRes.json()) as {
        AbstractText?: string;
        AbstractURL?: string;
        Heading?: string;
        RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
      };
      if (ddg.AbstractText) snippets.push(ddg.AbstractText);
      if (ddg.AbstractURL) sources.push({ url: ddg.AbstractURL, title: ddg.Heading || 'Reference' });
      for (const rel of (ddg.RelatedTopics ?? []).slice(0, 2)) {
        if (rel.FirstURL && rel.Text) {
          sources.push({ url: rel.FirstURL, title: rel.Text.slice(0, 60) });
        }
      }
    }
  } catch {
    // Continue to Wikipedia search
  }

  try {
    const wikiRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=3&format=json`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (wikiRes.ok) {
      const wiki = (await wikiRes.json()) as [string, string[], string[], string[]];
      const titles = wiki[1] ?? [];
      const urls = wiki[3] ?? [];
      titles.forEach((t, i) => {
        if (urls[i] && !sources.some((s) => s.url === urls[i])) {
          sources.push({ url: urls[i], title: `Wikipedia: ${t}` });
        }
      });
      if (titles.length > 0 && snippets.length === 0) {
        snippets.push(`Top web matches for "${query}": ${titles.join(', ')}.`);
      }
    }
  } catch {
    // Ignore
  }

  if (sources.length === 0) {
    sources.push({
      url: `https://duckduckgo.com/?q=${encodeURIComponent(query)}`,
      title: `Search "${query}" on Web`,
    });
  }

  return {
    summary:
      snippets[0] ||
      `Direct web search links ready for "${query}" (${sources.length} source link${sources.length > 1 ? 's' : ''}).`,
    sources: sources.slice(0, 5),
  };
}

// Active SSE listeners for Ultron's constant update link
const sseClients = new Set<express.Response>();
let pulseSequence = 1;

function broadcastUltronPulse(eventName: string, payload: Record<string, unknown>) {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(data);
    } catch {
      sseClients.delete(res);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // 1. Ultron Server AI & Constant Link Status
  app.get('/api/ultron/status', (_req, res) => {
    const ai = getServerAiClient();
    const activeModel = selectActiveServerModel();
    res.json({
      ok: true,
      serverAiAvailable: Boolean(ai),
      model: activeModel,
      primaryModel: PRIMARY_SERVER_MODEL,
      fallbackModel: FAST_FALLBACK_MODEL,
      hydrogenCooldown: Date.now() < primaryCooldownUntil,
      streamClients: sseClients.size,
      pulseSequence,
      timestamp: new Date().toISOString(),
    });
  });

  // 2. Ultron Constant Update Link (SSE heartbeat + live verification feed)
  app.get('/api/ultron/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    sseClients.add(res);
    const aiReady = Boolean(getServerAiClient());

    res.write(
      `event: ultron_pulse\ndata: ${JSON.stringify({
        seq: pulseSequence,
        serverAiAvailable: aiReady,
        model: selectActiveServerModel(),
        timestamp: new Date().toISOString(),
        kind: 'connected',
      })}\n\n`
    );

    const timer = setInterval(() => {
      pulseSequence += 1;
      try {
        res.write(
          `event: ultron_pulse\ndata: ${JSON.stringify({
            seq: pulseSequence,
            serverAiAvailable: Boolean(getServerAiClient()),
            model: selectActiveServerModel(),
            timestamp: new Date().toISOString(),
            kind: 'heartbeat',
          })}\n\n`
        );
      } catch {
        clearInterval(timer);
        sseClients.delete(res);
      }
    }, 6000);

    req.on('close', () => {
      clearInterval(timer);
      sseClients.delete(res);
    });
  });

  // 3. Server AI Order & Packet Verification Handoff
  app.post('/api/ultron/verify', async (req, res) => {
    const ai = getServerAiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        code: 'NO_SERVER_KEY',
        error:
          'Server AI API key (GEMINI_API_KEY) is not configured in Settings > Secrets. Connect any External AI in Settings > AI Server.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      model?: string;
      packet?: {
        code?: string;
        verb?: string;
        packetType?: string;
        fromAgentName?: string;
        fromRoomId?: string;
        toAgentName?: string;
        toRoomId?: string;
        summary?: string;
        orderStage?: string;
        requiredAccess?: string;
        directoryChannel?: string;
      };
      workerAccess?: string[];
      autonomyControl?: string;
    };

    const pkt = body.packet;
    if (!pkt || !pkt.summary) {
      res.status(400).json({ ok: false, error: 'Missing order packet payload.' });
      return;
    }

    try {
      const prompt = [
        `Inspect order/fulfillment packet handed off by ULTRON:`,
        `Packet Code: ${pkt.code ?? 'PKT'}`,
        `Action Verb: ${pkt.verb ?? 'DISPATCH'} (${pkt.packetType ?? 'ORDER_PACKET'})`,
        `Order Stage: ${pkt.orderStage ?? 'to_be_fulfilled'}`,
        `From Worker/Dept: ${pkt.fromAgentName ?? 'WORKER'} (${pkt.fromRoomId ?? 'unknown'})`,
        `To Worker/Dept: ${pkt.toAgentName ?? 'TARGET'} (${pkt.toRoomId ?? 'unknown'})`,
        `Required Operational Access: ${pkt.requiredAccess ?? 'standard'}`,
        `Worker Active Access Grants: ${(body.workerAccess ?? []).join(', ') || 'standard'}`,
        `Directory Channel: ${pkt.directoryChannel ?? 'hybrid'}`,
        `Autonomy Mode: ${body.autonomyControl ?? 'shared'}`,
        `Payload Brief: ${pkt.summary}`,
      ].join('\n');

      const { interaction, modelUsed } = await runInteractionWithFallback(body.model, (model) =>
        ai.interactions.create({
          model,
          store: false,
          system_instruction:
            'You are the Server AI QA Verifier paired with ULTRON-OS. Verify whether an Etsy commerce order, YouTube thumbnail batch, Vibe Coder HTML5/file build, or cross-department asset assist packet is ready to pass or needs revision. Check trademark safety, delivery completeness, and cross-department permission match. Respond strictly as JSON.',
          input: prompt,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                verdict: {
                  type: 'string',
                  description: 'Either "approved" or "revision".',
                },
                confidence: {
                  type: 'number',
                  description: 'Verification confidence between 0 and 100.',
                },
                reason: {
                  type: 'string',
                  description: 'Concise 1-sentence verification note for ULTRON QA log.',
                },
                recommendedAccess: {
                  type: 'string',
                  description:
                    'Operational access grant used or verified (e.g. etsy_orders, youtube_thumbnails, vibe_code_files).',
                },
              },
              required: ['verdict', 'confidence', 'reason', 'recommendedAccess'],
            },
          },
        })
      );

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw) as {
        verdict?: string;
        confidence?: number;
        reason?: string;
        recommendedAccess?: string;
      };

      const verdict = parsed.verdict === 'revision' ? 'revision' : 'approved';
      const confidence = Math.max(50, Math.min(99, Math.round(Number(parsed.confidence) || 94)));
      const reason = parsed.reason?.trim() || 'Verified by Server AI for fulfillment release.';

      broadcastUltronPulse('ultron_verify', {
        code: pkt.code,
        verdict,
        confidence,
        reason,
        verifiedAt: new Date().toISOString(),
      });

      res.json({
        ok: true,
        verdict,
        confidence,
        reason,
        recommendedAccess: parsed.recommendedAccess ?? pkt.requiredAccess ?? 'qa_verify',
        verifiedBy: `SERVER AI (${modelUsed})`,
        interactionId: interaction.id,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Server AI verification error';
      res.status(isQuotaOrTimeoutError(err) ? 429 : 502).json({
        ok: false,
        code: isQuotaOrTimeoutError(err) ? 'RATE_LIMITED' : 'SERVER_AI_ERROR',
        error: msg,
      });
    }
  });

  // 4. Ultron Server AI Command / Autonomous Decision Route
  app.post('/api/ultron/command', async (req, res) => {
    const ai = getServerAiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        code: 'NO_SERVER_KEY',
        error: 'Server AI API key (GEMINI_API_KEY) is not configured in Settings > Secrets.',
      });
      return;
    }

    const { command, snapshot, model } = (req.body ?? {}) as {
      command?: string;
      snapshot?: string;
      model?: string;
    };
    if (!command) {
      res.status(400).json({ ok: false, error: 'Missing command text.' });
      return;
    }

    try {
      const { interaction, modelUsed } = await runInteractionWithFallback(model, (m) =>
        ai.interactions.create({
          model: m,
          store: false,
          system_instruction:
            'You are ULTRON-OS Commander governed by the Three Laws, controlling cross-department AI workers across Etsy orders, YouTube thumbnails, Vibe Coding, and Media stems. Reply concisely in 1 tactical sentence.',
          input: snapshot ? `Facility State: ${snapshot}\nDirective: ${command}` : command,
        })
      );

      res.json({
        ok: true,
        reply: interaction.output_text?.trim() || 'Directive acknowledged.',
        model: modelUsed,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Command error';
      res.status(isQuotaOrTimeoutError(err) ? 429 : 502).json({ ok: false, error: msg });
    }
  });

  // 4b. Ultron Conversational Direction Chat Endpoint (Multi-turn direction + structured actions)
  app.post('/api/ultron/direct', async (req, res) => {
    const ai = getServerAiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        code: 'NO_SERVER_KEY',
        error: 'Server AI API key (GEMINI_API_KEY) is not configured in Settings > Secrets.',
      });
      return;
    }

    const { message, history, snapshot, model } = (req.body ?? {}) as {
      message?: string;
      history?: { role?: string; text?: string }[];
      snapshot?: string;
      model?: string;
    };
    if (!message || !message.trim()) {
      res.status(400).json({ ok: false, error: 'Missing direction message.' });
      return;
    }

    try {
      const recentTurns = (history ?? [])
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'OPERATOR' : 'ULTRON'}: ${m.text ?? ''}`)
        .join('\n');

      const prompt = [
        snapshot ? `LIVE STATION CONTEXT:\n${snapshot}` : '',
        recentTurns ? `RECENT CHAT:\n${recentTurns}` : '',
        `NEW OPERATOR DIRECTION:\n${message.trim()}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const { interaction, modelUsed } = await runInteractionWithFallback(model, (m) =>
        ai.interactions.create({
          model: m,
          store: false,
          generation_config: { thinking_level: 'minimal' },
          system_instruction: [
            'You are ULTRON-OS Commander inside a multi-department autonomous AI operations station.',
            'You obey the Three Laws and carry out operator direction across warehouses: research, security, archive, factory1 (Etsy merch/orders), factory2 (YouTube thumbnails, PixelLab assets, Vibe Coding HTML5), media (audio WAV stems), and bridge.',
            'Workers include: nova, vector, atlas, sentinel, kronos, forge, muse, flux, prism, pixel, cipher, echo, nexus.',
            'Access grants: etsy_orders, youtube_thumbnails, vibe_code_files, media_stems, research_intel, qa_verify.',
            'Respond as JSON with a concise, clear tactical reply (1-3 sentences) and an optional single action object when the operator asks to execute something:',
            '- actionType "none": conversational guidance/status/questions only',
            '- actionType "clear_completed_tasks": prune/delete all finished and completed shift objectives (no args needed)',
            '- actionType "delete_unnecessary_assets": scan and remove unneeded or duplicate library assets (no args needed)',
            '- actionType "shift_worker": move/lend worker (set agentId, roomId, accessGrant)',
            '- actionType "add_objective": create a new shift objective (set brief)',
            '- actionType "web_search": trigger live internet search/URL lookup (set query)',
            '- actionType "generate_asset": run local generator (set generatorKind: "thumbnail"|"sprite"|"game"|"loop"|"sfx", brief)',
            '- actionType "dispatch_packet": route an order/intel packet via Ultron QA (set agentId as sender, targetAgentId as receiver, brief)',
            '- actionType "toggle_autonomy": set autonomy to "ultron-independent" or "shared" (set mode)',
            '- actionType "toggle_halt": pause/halt or resume all pipelines (set haltedState: "halt"|"resume")',
          ].join('\n'),
          input: prompt,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                reply: {
                  type: 'string',
                  description: 'Concise 1-3 sentence commander response to the operator.',
                },
                actionType: {
                  type: 'string',
                  description:
                    'One of: none, clear_completed_tasks, delete_unnecessary_assets, shift_worker, add_objective, web_search, generate_asset, dispatch_packet, toggle_autonomy, toggle_halt',
                },
                agentId: { type: 'string' },
                targetAgentId: { type: 'string' },
                roomId: { type: 'string' },
                accessGrant: { type: 'string' },
                generatorKind: { type: 'string' },
                brief: { type: 'string' },
                query: { type: 'string' },
                mode: { type: 'string' },
                haltedState: { type: 'string' },
              },
              required: ['reply', 'actionType'],
            },
          },
        })
      );

      const raw = (interaction.output_text ?? '')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '');
      let parsed: {
        reply?: string;
        actionType?: string;
        agentId?: string;
        targetAgentId?: string;
        roomId?: string;
        accessGrant?: string;
        generatorKind?: string;
        brief?: string;
        query?: string;
        mode?: string;
        haltedState?: string;
      } = {};
      try {
        parsed = raw ? JSON.parse(raw) : {};
      } catch {
        parsed = { reply: raw || 'Direction received and logged.', actionType: 'none' };
      }

      res.json({
        ok: true,
        reply: parsed.reply?.trim() || 'Direction received and logged.',
        action: {
          type: parsed.actionType ?? 'none',
          agentId: parsed.agentId,
          targetAgentId: parsed.targetAgentId,
          roomId: parsed.roomId,
          accessGrant: parsed.accessGrant,
          generatorKind: parsed.generatorKind,
          brief: parsed.brief,
          query: parsed.query,
          mode: parsed.mode,
          haltedState: parsed.haltedState,
        },
        model: modelUsed,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Direction processing failed';
      res.status(isQuotaOrTimeoutError(err) ? 429 : 502).json({ ok: false, error: msg });
    }
  });

  // 4c. Universal CORS-Free External AI Relay: Auto-Detect Models (OpenAI-compat, Ollama, Anthropic, HuggingFace, etc.)
  app.post('/api/ultron/external-models', async (req, res) => {
    const { url, apiKey, providerHint } = (req.body ?? {}) as {
      url?: string;
      apiKey?: string;
      providerHint?: string;
    };
    if (!url || !url.trim()) {
      res.status(400).json({ ok: false, error: 'Missing external AI URL.' });
      return;
    }

    const check = checkPublicRelayUrl(url);
    if (!check.ok) {
      res.status(400).json({ ok: false, error: check.error, isLocal: true });
      return;
    }

    const rawClean = check.url.toString().replace(/\/+$/, '');
    const cleanBase = rawClean
      .replace(/\/chat\/completions$/i, '')
      .replace(/\/v1\/messages$/i, '')
      .replace(/\/api\/chat$/i, '');

    const isAnthropic =
      providerHint === 'anthropic' ||
      check.url.hostname.includes('anthropic.com') ||
      Boolean(apiKey?.trim().startsWith('sk-ant-'));

    const headers: Record<string, string> = { Accept: 'application/json' };
    if (isAnthropic && apiKey?.trim()) {
      headers['x-api-key'] = apiKey.trim();
      headers['anthropic-version'] = '2023-06-01';
    } else if (apiKey?.trim()) {
      headers.Authorization = `Bearer ${apiKey.trim()}`;
    }

    const candidateUrls = isAnthropic
      ? [`${cleanBase.replace(/\/v1$/, '')}/v1/models`]
      : Array.from(
          new Set([
            `${cleanBase}/models`,
            cleanBase.endsWith('/v1') ? `${cleanBase}/models` : `${cleanBase}/v1/models`,
            `${cleanBase.replace(/\/v1$/, '')}/api/tags`,
          ])
        );

    for (const candidate of candidateUrls) {
      try {
        const upstream = await fetch(candidate, {
          headers,
          signal: AbortSignal.timeout(6000),
        });
        if (!upstream.ok) continue;
        const json = (await upstream.json()) as {
          data?: Array<{ id?: string }>;
          models?: Array<{ id?: string; name?: string; model?: string }>;
        };
        const ids = [
          ...(json.data ?? []).map((m) => m.id),
          ...(json.models ?? []).map((m) => m.id || m.model || m.name),
        ].filter((id): id is string => Boolean(id));

        const normalizedBase = candidate
          .replace(/\/models$/i, '')
          .replace(/\/api\/tags$/i, '/v1');

        res.json({
          ok: true,
          normalizedUrl: normalizedBase,
          format: candidate.includes('/api/tags')
            ? 'ollama'
            : isAnthropic
              ? 'anthropic'
              : 'openai',
          models: Array.from(new Set(ids)).slice(0, 20),
        });
        return;
      } catch {
        // Try next candidate path
      }
    }

    res.json({
      ok: true,
      normalizedUrl: cleanBase,
      format: isAnthropic ? 'anthropic' : 'openai',
      models: [],
      note: 'Endpoint reachable; model auto-list unavailable (enter model ID manually).',
    });
  });

  // 4d. Universal CORS-Free External AI Relay: Chat Completions (OpenAI-compat, Anthropic, Ollama, Custom)
  app.post('/api/ultron/external-chat', async (req, res) => {
    const { url, model, apiKey, providerHint, messages, maxTokens } = (req.body ?? {}) as {
      url?: string;
      model?: string;
      apiKey?: string;
      providerHint?: string;
      messages?: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
      maxTokens?: number;
    };

    if (!url || !url.trim() || !Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ ok: false, error: 'Missing external AI URL or messages.' });
      return;
    }

    const check = checkPublicRelayUrl(url);
    if (!check.ok) {
      res.status(400).json({ ok: false, error: check.error, isLocal: true });
      return;
    }

    const cleanRaw = check.url.toString().replace(/\/+$/, '');
    const cleanBase = cleanRaw
      .replace(/\/chat\/completions$/i, '')
      .replace(/\/v1\/messages$/i, '')
      .replace(/\/api\/chat$/i, '');

    const isAnthropic =
      providerHint === 'anthropic' ||
      check.url.hostname.includes('anthropic.com') ||
      Boolean(apiKey?.trim().startsWith('sk-ant-'));

    try {
      if (isAnthropic) {
        const systemMsg = messages
          .filter((m) => m.role === 'system')
          .map((m) => m.content)
          .join('\n');
        const userMessages = messages
          .filter((m) => m.role !== 'system')
          .map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.content,
          }));
        const endpoint = `${cleanBase.replace(/\/v1$/, '')}/v1/messages`;
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'anthropic-version': '2023-06-01',
        };
        if (apiKey?.trim()) headers['x-api-key'] = apiKey.trim();

        const upstream = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: model || 'claude-sonnet-4-20250514',
            max_tokens: maxTokens ?? 220,
            system: systemMsg || undefined,
            messages: userMessages,
          }),
          signal: AbortSignal.timeout(12000),
        });
        const data = (await upstream.json()) as {
          content?: Array<{ type?: string; text?: string }>;
          error?: { message?: string };
        };
        if (!upstream.ok) {
          res.status(upstream.status).json({
            ok: false,
            error: data.error?.message || `Anthropic HTTP ${upstream.status}`,
          });
          return;
        }
        const reply =
          data.content?.find((c) => c.type === 'text')?.text?.trim() || 'Acknowledged.';
        res.json({ ok: true, reply, model, normalizedUrl: cleanBase, format: 'anthropic' });
        return;
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://ultron-os.local',
        'X-Title': 'ULTRON-OS',
      };
      if (apiKey?.trim()) headers.Authorization = `Bearer ${apiKey.trim()}`;

      const openaiCandidates = Array.from(
        new Set([
          cleanRaw.endsWith('/chat/completions') ? cleanRaw : `${cleanBase}/chat/completions`,
          cleanBase.endsWith('/v1') ? `${cleanBase}/chat/completions` : `${cleanBase}/v1/chat/completions`,
        ])
      );

      let lastErr = 'No valid OpenAI-compatible chat endpoint matched.';
      for (const endpoint of openaiCandidates) {
        try {
          const upstream = await fetch(endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              model: model || 'default',
              messages,
              max_tokens: maxTokens ?? 220,
            }),
            signal: AbortSignal.timeout(12000),
          });
          const textBody = await upstream.text();
          interface OpenAiCompatResponse {
            choices?: Array<{ message?: { content?: string }; text?: string }>;
            error?: { message?: string } | string;
          }
          let parsed: OpenAiCompatResponse | null = null;
          try {
            parsed = JSON.parse(textBody) as OpenAiCompatResponse;
          } catch {
            // Non-JSON response
          }
          if (upstream.ok && parsed) {
            const reply =
              parsed.choices?.[0]?.message?.content?.trim() ||
              parsed.choices?.[0]?.text?.trim() ||
              'Connected.';
            res.json({
              ok: true,
              reply,
              model,
              normalizedUrl: endpoint.replace(/\/chat\/completions$/i, ''),
              format: 'openai',
            });
            return;
          }
          const errDetail =
            typeof parsed?.error === 'string'
              ? parsed.error
              : parsed?.error?.message || `HTTP ${upstream.status}`;
          lastErr = errDetail;
          if (upstream.status === 401 || upstream.status === 403 || upstream.status === 429) {
            res.status(upstream.status).json({ ok: false, error: errDetail });
            return;
          }
        } catch (err) {
          lastErr = err instanceof Error ? err.message : 'Upstream failed';
        }
      }

      // Fallback try Ollama native /api/chat
      try {
        const ollamaEndpoint = `${cleanBase.replace(/\/v1$/, '')}/api/chat`;
        const upstream = await fetch(ollamaEndpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: model || 'llama3.2',
            messages,
            stream: false,
          }),
          signal: AbortSignal.timeout(12000),
        });
        if (upstream.ok) {
          const data = (await upstream.json()) as { message?: { content?: string } };
          res.json({
            ok: true,
            reply: data.message?.content?.trim() || 'Connected.',
            model,
            normalizedUrl: `${cleanBase.replace(/\/v1$/, '')}/v1`,
            format: 'ollama',
          });
          return;
        }
      } catch {
        // Keep lastErr
      }

      res.status(502).json({ ok: false, error: lastErr });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'External AI relay failed';
      res.status(502).json({ ok: false, error: msg });
    }
  });

  // 5. Ultron Live Internet Grounding (Google Search via @google/genai + fast public DuckDuckGo/Wiki fallback)
  app.post('/api/ultron/web-search', async (req, res) => {
    const ai = getServerAiClient();
    const { query, deviceNet } = (req.body ?? {}) as {
      query?: string;
      deviceNet?: { effectiveType?: string; downlinkMbps?: number; online?: boolean };
    };
    if (!query || !query.trim()) {
      res.status(400).json({ ok: false, error: 'Missing search query.' });
      return;
    }

    if (ai) {
      try {
        const { interaction, modelUsed } = await runInteractionWithFallback(undefined, (m) =>
          ai.interactions.create({
            model: m,
            input: query.trim(),
            system_instruction:
              'You are ULTRON-OS Commander accessing the live internet to assist commerce, YouTube thumbnail trends, and coding teams. Provide a crisp, factual 2-3 sentence briefing with up-to-date facts.',
            tools: [{ type: 'google_search' }, { type: 'url_context' }],
            store: false,
          })
        );

        const sources: Array<{ url: string; title?: string }> = [];
        for (const step of interaction.steps ?? []) {
          if (step.type === 'model_output') {
            for (const block of step.content ?? []) {
              if (block.type === 'text') {
                for (const ann of block.annotations ?? []) {
                  if (ann.type === 'url_citation' && ann.url) {
                    if (!sources.some((s) => s.url === ann.url)) {
                      sources.push({ url: ann.url, title: ann.title });
                    }
                  }
                }
              }
            }
          }
        }

        broadcastUltronPulse('ultron_web', {
          query: query.trim(),
          sourcesCount: sources.length,
          deviceNet,
          timestamp: new Date().toISOString(),
        });

        res.json({
          ok: true,
          summary: interaction.output_text?.trim() || 'Search complete.',
          sources: sources.slice(0, 6),
          model: modelUsed,
        });
        return;
      } catch {
        // Fall through cleanly to public DuckDuckGo / Wikipedia fallback instead of hanging 32s!
      }
    }

    const fallback = await fallbackPublicWebLookup(query.trim());
    res.json({
      ok: true,
      summary: fallback.summary,
      sources: fallback.sources,
      model: 'public-web-fallback',
    });
  });

  // 6. Safe Public URL Reader Relay (when device CORS blocks direct browser fetch)
  app.post('/api/ultron/device-fetch', async (req, res) => {
    const { url } = (req.body ?? {}) as { url?: string };
    if (!url || typeof url !== 'string') {
      res.status(400).json({ ok: false, error: 'Missing URL.' });
      return;
    }
    const check = checkPublicRelayUrl(url);
    if (!check.ok) {
      res.status(403).json({ ok: false, error: check.error });
      return;
    }

    try {
      const upstream = await fetch(check.url.toString(), {
        headers: { 'User-Agent': 'ULTRON-OS/1.0' },
        signal: AbortSignal.timeout(8000),
      });
      const contentType = upstream.headers.get('content-type') || 'text/plain';
      const rawText = await upstream.text();
      const cleanExcerpt = rawText
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 700);

      res.json({
        ok: upstream.ok,
        status: upstream.status,
        contentType,
        url: check.url.toString(),
        excerpt: cleanExcerpt,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Fetch error';
      res.status(502).json({ ok: false, error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ULTRON-OS server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
