/**
 * Standalone Portable Quantized Neural Bundle Exporter / Importer for ULTRON-OS.
 * Zero external cross-app dependencies — exports/imports Int8 or Float16 JSON directly.
 */

import {
  QuantizedLayerJson,
  UltronIntentId,
  UltronIntentNeuralEngine,
} from './intentNeuralEngine';

export interface UltronPortableBundle {
  format: 'ultron-intent-bundle-v1';
  lineageHash: string;
  quantization: 'i8' | 'f16';
  samplesSeen: number;
  accuracyPct: number;
  driftStatus: 'NOMINAL' | 'DRIFT_DETECTED';
  featureDim: number;
  hiddenDim: number;
  portableModel: {
    kind: 'mlp_intent';
    layers: QuantizedLayerJson[];
  };
  transitions: Record<string, Record<string, number>>;
  recentSamples: { text: string; intent: UltronIntentId; ts: number }[];
  exportedAt: string;
}

export function exportUltronNeuralBundle(
  engine: UltronIntentNeuralEngine,
  quantization: 'i8' | 'f16' = 'i8'
): UltronPortableBundle {
  const tel = engine.getTelemetry();
  return {
    format: 'ultron-intent-bundle-v1',
    lineageHash: tel.lineageHash,
    quantization,
    samplesSeen: tel.samplesSeen,
    accuracyPct: tel.accuracyPct,
    driftStatus: tel.drift.status,
    featureDim: tel.featureDim,
    hiddenDim: tel.hiddenDim,
    portableModel: {
      kind: 'mlp_intent',
      layers: engine.exportQuantizedLayers(quantization),
    },
    transitions: engine.transitions,
    recentSamples: engine.recentSamples,
    exportedAt: new Date().toISOString(),
  };
}

export function downloadUltronNeuralBundle(
  engine: UltronIntentNeuralEngine,
  quantization: 'i8' | 'f16' = 'i8'
): UltronPortableBundle {
  const bundle = exportUltronNeuralBundle(engine, quantization);
  const blob = new Blob([JSON.stringify(bundle, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ultron_intent_${bundle.lineageHash.toLowerCase()}_${quantization}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return bundle;
}

export function importUltronNeuralBundle(
  jsonText: string,
  engine: UltronIntentNeuralEngine
): { ok: boolean; message: string } {
  try {
    const parsed = JSON.parse(jsonText) as Partial<UltronPortableBundle>;
    if (parsed.format !== 'ultron-intent-bundle-v1' || !parsed.portableModel?.layers?.[1]) {
      return { ok: false, message: 'Invalid ULTRON neural bundle format.' };
    }
    const w2Layer = parsed.portableModel.layers[1].weight;
    const merged = engine.mergeDeltaWeights(w2Layer.data, w2Layer.scale, w2Layer.format, 0.5);
    if (!merged) {
      return { ok: false, message: 'Weight dimensions do not match local intent MLP.' };
    }
    if (parsed.transitions && typeof parsed.transitions === 'object') {
      for (const [fromIntent, targets] of Object.entries(parsed.transitions)) {
        if (!targets || typeof targets !== 'object') continue;
        if (!engine.transitions[fromIntent]) engine.transitions[fromIntent] = {};
        for (const [toIntent, count] of Object.entries(targets)) {
          if (typeof count === 'number' && Number.isFinite(count) && count > 0) {
            engine.transitions[fromIntent][toIntent] = Math.max(
              engine.transitions[fromIntent][toIntent] ?? 0,
              Math.round(count)
            );
          }
        }
      }
    }
    if (Array.isArray(parsed.recentSamples)) {
      for (const s of parsed.recentSamples.slice(0, 20)) {
        if (s?.text && s?.intent) {
          engine.trainSample(s.text, s.intent, 0.04, false);
        }
      }
    }
    engine.saveToStorage();
    return {
      ok: true,
      message: `Merged quantized (${w2Layer.format.toUpperCase()}) weights ${parsed.lineageHash ?? ''}.`,
    };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Failed to parse bundle JSON.' };
  }
}
