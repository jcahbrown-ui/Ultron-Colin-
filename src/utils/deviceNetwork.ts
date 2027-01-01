import { DeviceNetworkState } from '../types/os';

interface NavigatorConnectionLike {
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

export function getNavigatorConnection(): NavigatorConnectionLike | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as unknown as {
    connection?: NavigatorConnectionLike;
    mozConnection?: NavigatorConnectionLike;
    webkitConnection?: NavigatorConnectionLike;
  };
  return nav.connection ?? nav.mozConnection ?? nav.webkitConnection ?? null;
}

export function readDeviceNetworkSnapshot(
  prevEnabled = true,
  lastWebQuery: string | null = null,
  lastWebSources: { url: string; title?: string }[] = []
): DeviceNetworkState {
  const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const conn = getNavigatorConnection();
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;

  return {
    deviceOnline: online,
    internetAccessEnabled: prevEnabled,
    effectiveType: conn?.effectiveType ? conn.effectiveType.toUpperCase() : online ? 'NET' : 'OFFLINE',
    downlinkMbps: typeof conn?.downlink === 'number' ? conn.downlink : null,
    rttMs: typeof conn?.rtt === 'number' ? conn.rtt : null,
    hardwareCores: cores,
    lastWebQuery,
    lastWebSources,
  };
}

export async function runUltronInternetLookup(params: {
  queryOrUrl: string;
  deviceNet: DeviceNetworkState;
}): Promise<{
  ok: boolean;
  via: 'device-direct' | 'server-relay' | 'google-search';
  summary: string;
  sources: { url: string; title?: string }[];
  error?: string;
}> {
  const { queryOrUrl, deviceNet } = params;
  if (!deviceNet.deviceOnline) {
    return {
      ok: false,
      via: 'device-direct',
      summary: 'Device offline (navigator.onLine = false).',
      sources: [],
      error: 'Device has no active internet connection.',
    };
  }
  if (!deviceNet.internetAccessEnabled) {
    return {
      ok: false,
      via: 'device-direct',
      summary: 'Ultron Internet Access is disabled in Settings.',
      sources: [],
      error: 'Enable Ultron Device Internet Access in Settings > AI Server.',
    };
  }

  const trimmed = queryOrUrl.trim();
  const isUrl = /^https?:\/\//i.test(trimmed);

  // If URL, try direct browser device fetch first; fall back to backend relay if CORS blocks
  if (isUrl) {
    try {
      const directRes = await fetch(trimmed, {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
      });
      if (directRes.ok) {
        const text = await directRes.text();
        const excerpt = text
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 420);
        return {
          ok: true,
          via: 'device-direct',
          summary: excerpt || `Device fetched ${trimmed} (HTTP ${directRes.status}).`,
          sources: [{ url: trimmed, title: 'Device Direct Fetch' }],
        };
      }
    } catch {
      // Browser CORS likely blocked direct fetch — fall through to relay
    }

    try {
      const relayRes = await fetch('/api/ultron/device-fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
        signal: AbortSignal.timeout(9000),
      });
      const data = (await relayRes.json()) as {
        ok?: boolean;
        excerpt?: string;
        url?: string;
        error?: string;
      };
      if (relayRes.ok && data.ok) {
        return {
          ok: true,
          via: 'server-relay',
          summary: data.excerpt || `Fetched ${trimmed}.`,
          sources: [{ url: data.url ?? trimmed, title: 'Fetched URL' }],
        };
      }
      return {
        ok: false,
        via: 'server-relay',
        summary: data.error || 'URL fetch failed.',
        sources: [],
        error: data.error || 'URL fetch failed.',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Relay fetch failed';
      return { ok: false, via: 'server-relay', summary: msg, sources: [], error: msg };
    }
  }

  // Natural language web query -> grounded Google Search via Server AI
  try {
    const searchRes = await fetch('/api/ultron/web-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: trimmed,
        deviceNet: {
          online: deviceNet.deviceOnline,
          effectiveType: deviceNet.effectiveType,
          downlinkMbps: deviceNet.downlinkMbps ?? undefined,
        },
      }),
      signal: AbortSignal.timeout(14000),
    });
    const data = (await searchRes.json()) as {
      ok?: boolean;
      summary?: string;
      sources?: { url: string; title?: string }[];
      error?: string;
    };
    if (!searchRes.ok || !data.ok) {
      return {
        ok: false,
        via: 'google-search',
        summary: data.error || `HTTP ${searchRes.status}`,
        sources: [],
        error: data.error || `HTTP ${searchRes.status}`,
      };
    }
    return {
      ok: true,
      via: 'google-search',
      summary: data.summary || 'Search complete.',
      sources: data.sources ?? [],
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Web search failed';
    return { ok: false, via: 'google-search', summary: msg, sources: [], error: msg };
  }
}
