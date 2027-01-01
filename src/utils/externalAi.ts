import { BrainConfig } from '../types/os';

export interface ExternalProviderPreset {
  id: BrainConfig['provider'];
  label: string;
  linkMode: BrainConfig['linkMode'];
  url: string;
  model: string;
  needsExternalKey: boolean;
  category: 'built-in' | 'local-oss' | 'cloud-ai';
  hint: string;
}

export const EXTERNAL_AI_PROVIDERS: ExternalProviderPreset[] = [
  {
    id: 'server-ai',
    label: 'Server AI (Gemini)',
    linkMode: 'server-ai',
    url: '/api/ultron',
    model: 'gemini-helium',
    needsExternalKey: false,
    category: 'built-in',
    hint: 'Built-in Server AI with automatic fast fallback',
  },
  {
    id: 'ollama',
    label: 'Ollama (OSS)',
    linkMode: 'open-source',
    url: 'http://127.0.0.1:11434/v1',
    model: 'llama3.2',
    needsExternalKey: false,
    category: 'local-oss',
    hint: 'Local Ollama or https:// Cloudflare/ngrok tunnel',
  },
  {
    id: 'lmstudio',
    label: 'LM Studio (OSS)',
    linkMode: 'open-source',
    url: 'http://127.0.0.1:1234/v1',
    model: 'local-model',
    needsExternalKey: false,
    category: 'local-oss',
    hint: 'LM Studio Local Server on port 1234 or tunnel',
  },
  {
    id: 'llama',
    label: 'llama.cpp (OSS)',
    linkMode: 'open-source',
    url: 'http://127.0.0.1:8080/v1',
    model: 'local',
    needsExternalKey: false,
    category: 'local-oss',
    hint: 'llama.cpp server on port 8080',
  },
  {
    id: 'hermes',
    label: 'vLLM / Hermes',
    linkMode: 'open-source',
    url: 'http://127.0.0.1:8000/v1',
    model: 'hermes-3',
    needsExternalKey: false,
    category: 'local-oss',
    hint: 'vLLM / Hermes / OpenAI-compatible local server',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    linkMode: 'open-source',
    url: 'https://openrouter.ai/api/v1',
    model: 'openrouter/free',
    needsExternalKey: true,
    category: 'cloud-ai',
    hint: 'Access 200+ free & open-source models (sk-or-...)',
  },
  {
    id: 'groq',
    label: 'Groq (Fast OSS)',
    linkMode: 'open-source',
    url: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
    needsExternalKey: true,
    category: 'cloud-ai',
    hint: 'Ultra-fast Llama/Mixtral/Qwen inference (gsk_...)',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    linkMode: 'open-source',
    url: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    needsExternalKey: true,
    category: 'cloud-ai',
    hint: 'DeepSeek V3 / R1 open-weight API',
  },
  {
    id: 'huggingface',
    label: 'HuggingFace',
    linkMode: 'open-source',
    url: 'https://router.huggingface.co/v1',
    model: 'Qwen/Qwen2.5-72B-Instruct',
    needsExternalKey: true,
    category: 'cloud-ai',
    hint: 'HuggingFace Inference Router (hf_...)',
  },
  {
    id: 'together',
    label: 'Together AI',
    linkMode: 'open-source',
    url: 'https://api.together.xyz/v1',
    model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    needsExternalKey: true,
    category: 'cloud-ai',
    hint: 'Open-source cloud models',
  },
  {
    id: 'mistral',
    label: 'Mistral',
    linkMode: 'open-source',
    url: 'https://api.mistral.ai/v1',
    model: 'mistral-small-latest',
    needsExternalKey: true,
    category: 'cloud-ai',
    hint: 'Mistral / Codestral / Mixtral',
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude',
    linkMode: 'open-source',
    url: 'https://api.anthropic.com',
    model: 'claude-sonnet-4-20250514',
    needsExternalKey: true,
    category: 'cloud-ai',
    hint: 'Claude Messages API (sk-ant-...)',
  },
  {
    id: 'openai',
    label: 'OpenAI / ChatGPT',
    linkMode: 'open-source',
    url: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    needsExternalKey: true,
    category: 'cloud-ai',
    hint: 'OpenAI official or compatible API (sk-...)',
  },
  {
    id: 'custom',
    label: 'Any Custom URL',
    linkMode: 'open-source',
    url: '',
    model: 'default',
    needsExternalKey: false,
    category: 'cloud-ai',
    hint: 'Paste any Cloudflare/ngrok tunnel or AI endpoint URL',
  },
];

const BRAIN_PREF_KEY = 'ultron_os_brain_pref_v1';

export function loadSavedBrainPref(): Partial<BrainConfig> | null {
  try {
    const raw = localStorage.getItem(BRAIN_PREF_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<BrainConfig>;
  } catch {
    return null;
  }
}

export function saveBrainPref(brain: BrainConfig): void {
  try {
    localStorage.setItem(
      BRAIN_PREF_KEY,
      JSON.stringify({
        provider: brain.provider,
        url: brain.url,
        model: brain.model,
        constantSync: brain.constantSync,
        autonomyControl: brain.autonomyControl,
      })
    );
  } catch {
    // Ignore storage limits
  }
}

export function isLocalBrowserEndpoint(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    const h = parsed.hostname.toLowerCase();
    return (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '0.0.0.0' ||
      h.startsWith('192.168.') ||
      h.startsWith('10.') ||
      h.endsWith('.local')
    );
  } catch {
    return false;
  }
}

export function isHttpsMixedContentRisk(rawUrl: string): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.protocol === 'https:' && /^http:\/\//i.test(rawUrl.trim());
}

export function inferPresetFromUrlOrToken(input: string): Partial<ExternalProviderPreset> | null {
  const val = input.trim();
  const lower = val.toLowerCase();
  if (!val) return null;

  if (val.startsWith('sk-or-')) {
    return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'openrouter') ?? null;
  }
  if (val.startsWith('gsk_')) {
    return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'groq') ?? null;
  }
  if (val.startsWith('hf_')) {
    return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'huggingface') ?? null;
  }
  if (val.startsWith('sk-ant-')) {
    return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'anthropic') ?? null;
  }

  if (lower.includes('openrouter.ai')) return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'openrouter') ?? null;
  if (lower.includes('groq.com')) return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'groq') ?? null;
  if (lower.includes('deepseek.com')) return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'deepseek') ?? null;
  if (lower.includes('huggingface.co')) return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'huggingface') ?? null;
  if (lower.includes('together.xyz')) return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'together') ?? null;
  if (lower.includes('mistral.ai')) return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'mistral') ?? null;
  if (lower.includes('anthropic.com')) return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'anthropic') ?? null;
  if (lower.includes('api.openai.com')) return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'openai') ?? null;
  if (lower.includes(':11434')) return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'ollama') ?? null;
  if (lower.includes(':1234')) return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'lmstudio') ?? null;
  if (lower.includes(':8080')) return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'llama') ?? null;
  if (lower.includes(':8000')) return EXTERNAL_AI_PROVIDERS.find((p) => p.id === 'hermes') ?? null;

  return null;
}

export async function scanLocalAiPorts(): Promise<
  Array<{
    provider: BrainConfig['provider'];
    label: string;
    url: string;
    models: string[];
  }>
> {
  const localTargets: Array<{
    provider: BrainConfig['provider'];
    label: string;
    baseUrl: string;
    probePaths: string[];
  }> = [
    {
      provider: 'ollama',
      label: 'Ollama (11434)',
      baseUrl: 'http://127.0.0.1:11434/v1',
      probePaths: ['http://127.0.0.1:11434/api/tags', 'http://127.0.0.1:11434/v1/models'],
    },
    {
      provider: 'lmstudio',
      label: 'LM Studio (1234)',
      baseUrl: 'http://127.0.0.1:1234/v1',
      probePaths: ['http://127.0.0.1:1234/v1/models'],
    },
    {
      provider: 'llama',
      label: 'llama.cpp (8080)',
      baseUrl: 'http://127.0.0.1:8080/v1',
      probePaths: ['http://127.0.0.1:8080/v1/models'],
    },
    {
      provider: 'hermes',
      label: 'vLLM / Hermes (8000)',
      baseUrl: 'http://127.0.0.1:8000/v1',
      probePaths: ['http://127.0.0.1:8000/v1/models'],
    },
  ];

  const results = await Promise.all(
    localTargets.map(async (target) => {
      for (const probe of target.probePaths) {
        try {
          const res = await fetch(probe, { signal: AbortSignal.timeout(1800) });
          if (!res.ok) continue;
          const json = (await res.json()) as {
            data?: Array<{ id?: string }>;
            models?: Array<{ id?: string; name?: string; model?: string }>;
          };
          const ids = [
            ...(json.data ?? []).map((m) => m.id),
            ...(json.models ?? []).map((m) => m.id || m.model || m.name),
          ].filter((id): id is string => Boolean(id));
          return {
            provider: target.provider,
            label: target.label,
            url: target.baseUrl,
            models: Array.from(new Set(ids)).slice(0, 12),
          };
        } catch {
          // Port closed or CORS/HTTPS blocked
        }
      }
      return null;
    })
  );

  return results.filter((r): r is NonNullable<typeof r> => Boolean(r));
}

export async function detectExternalModels(params: {
  url: string;
  apiKey?: string;
  providerHint?: BrainConfig['provider'];
}): Promise<{
  ok: boolean;
  normalizedUrl: string;
  models: string[];
  error?: string;
}> {
  const cleanUrl = params.url.trim().replace(/\/+$/, '');
  if (!cleanUrl) {
    return { ok: false, normalizedUrl: cleanUrl, models: [], error: 'Enter an endpoint URL.' };
  }

  // Local / LAN endpoints must be probed directly from user's browser
  if (isLocalBrowserEndpoint(cleanUrl)) {
    const base = cleanUrl.replace(/\/chat\/completions$/i, '');
    const candidates = Array.from(
      new Set([
        `${base}/models`,
        base.endsWith('/v1') ? `${base}/models` : `${base}/v1/models`,
        `${base.replace(/\/v1$/, '')}/api/tags`,
      ])
    );
    const headers: Record<string, string> = {};
    if (params.apiKey?.trim()) headers.Authorization = `Bearer ${params.apiKey.trim()}`;

    for (const candidate of candidates) {
      try {
        const res = await fetch(candidate, { headers, signal: AbortSignal.timeout(4000) });
        if (!res.ok) continue;
        const json = (await res.json()) as {
          data?: Array<{ id?: string }>;
          models?: Array<{ id?: string; name?: string; model?: string }>;
        };
        const ids = [
          ...(json.data ?? []).map((m) => m.id),
          ...(json.models ?? []).map((m) => m.id || m.model || m.name),
        ].filter((id): id is string => Boolean(id));
        const normalizedUrl = candidate.replace(/\/models$/i, '').replace(/\/api\/tags$/i, '/v1');
        return { ok: true, normalizedUrl, models: Array.from(new Set(ids)).slice(0, 20) };
      } catch {
        // Try next candidate
      }
    }
    return {
      ok: false,
      normalizedUrl: cleanUrl,
      models: [],
      error: isHttpsMixedContentRisk(cleanUrl)
        ? 'Browser blocked http:// local AI on an HTTPS page — use an https:// tunnel URL (Cloudflare / ngrok).'
        : 'Local AI server not reached on that port.',
    };
  }

  // Public HTTPS endpoints & tunnels use server CORS-free relay
  try {
    const res = await fetch('/api/ultron/external-models', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: cleanUrl,
        apiKey: params.apiKey?.trim() || undefined,
        providerHint: params.providerHint,
      }),
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      normalizedUrl?: string;
      models?: string[];
      error?: string;
    };
    return {
      ok: Boolean(res.ok && data.ok),
      normalizedUrl: data.normalizedUrl || cleanUrl,
      models: data.models ?? [],
      error: data.error,
    };
  } catch (err) {
    return {
      ok: false,
      normalizedUrl: cleanUrl,
      models: [],
      error: err instanceof Error ? err.message : 'Model scan failed',
    };
  }
}

export async function callExternalAiChat(params: {
  url: string;
  model: string;
  apiKey?: string;
  providerHint?: BrainConfig['provider'];
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  maxTokens?: number;
}): Promise<{
  ok: boolean;
  reply: string;
  normalizedUrl: string;
  error?: string;
}> {
  const cleanUrl = params.url.trim().replace(/\/+$/, '');
  if (!cleanUrl) {
    return { ok: false, reply: '', normalizedUrl: cleanUrl, error: 'Missing endpoint URL.' };
  }

  // Local / LAN endpoints connect directly from user's browser
  if (isLocalBrowserEndpoint(cleanUrl)) {
    const base = cleanUrl.replace(/\/chat\/completions$/i, '');
    const endpoints = Array.from(
      new Set([
        cleanUrl.endsWith('/chat/completions') ? cleanUrl : `${base}/chat/completions`,
        base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/v1/chat/completions`,
      ])
    );
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (params.apiKey?.trim()) headers.Authorization = `Bearer ${params.apiKey.trim()}`;

    let lastErr = 'Local server unreachable';
    for (const ep of endpoints) {
      try {
        const res = await fetch(ep, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: params.model,
            messages: params.messages,
            max_tokens: params.maxTokens ?? 200,
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          return {
            ok: true,
            reply: data.choices?.[0]?.message?.content?.trim() || 'Connected.',
            normalizedUrl: ep.replace(/\/chat\/completions$/i, ''),
          };
        }
        lastErr = `HTTP ${res.status}`;
      } catch (err) {
        lastErr = err instanceof Error ? err.message : 'Connection blocked';
      }
    }

    return {
      ok: false,
      reply: '',
      normalizedUrl: cleanUrl,
      error: isHttpsMixedContentRisk(cleanUrl)
        ? `HTTPS page cannot reach ${cleanUrl} directly — start an https:// tunnel (cloudflared / ngrok) and paste its URL.`
        : lastErr,
    };
  }

  // Public HTTPS endpoints & tunnels route cleanly through Express CORS-free relay
  try {
    const res = await fetch('/api/ultron/external-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: cleanUrl,
        model: params.model,
        apiKey: params.apiKey?.trim() || undefined,
        providerHint: params.providerHint,
        messages: params.messages,
        maxTokens: params.maxTokens ?? 200,
      }),
      signal: AbortSignal.timeout(13000),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      reply?: string;
      normalizedUrl?: string;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        reply: '',
        normalizedUrl: cleanUrl,
        error: data.error || `HTTP ${res.status}`,
      };
    }
    return {
      ok: true,
      reply: data.reply || 'Connected.',
      normalizedUrl: data.normalizedUrl || cleanUrl,
    };
  } catch (err) {
    return {
      ok: false,
      reply: '',
      normalizedUrl: cleanUrl,
      error: err instanceof Error ? err.message : 'Relay failed',
    };
  }
}
