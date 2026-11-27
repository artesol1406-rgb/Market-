export type OracleMode = 'MEMORY' | 'IMAGINATION';
export type OracleModeOverride = 'AUTO' | 'MEMORY' | 'IMAGINATION';

export interface OracleGateEvaluation {
  tauMarket: number;
  promptUncertainty: number;
  combinedTensionT: number;
  tauThreshold: number;
  alphaWeight: number;
  mode: OracleMode;
  forced: boolean;
  modeLabel: string;
  signature: string;
  attractor: string;
}

const IMAGINATION_MARKERS = [
  'cisne negro',
  'cisnes negros',
  'anomalia',
  'anomalías',
  'anomalias',
  'sin precedentes',
  'bifurcacion',
  'bifurcación',
  'colapso',
  'cuadratura',
  'oposicion',
  'oposición',
  'straddle',
  'convexa',
  'convexo',
  'asimetrica',
  'asimétrica',
  'caos',
  'panico',
  'pánico',
  'cobertura',
  'desborde',
  'ker p',
  'inedito',
  'inédito',
  'extremo',
  'extrema',
  'crash',
  'black swan',
  'ruptura',
  'paradoja',
  'paradojas',
  'imprevisto',
  'imprevistos',
];

const MEMORY_MARKERS = [
  'a_min',
  'hoy',
  'ciclo de hoy',
  'liquidacion',
  'liquidación',
  'apalancadas',
  'apalancamiento',
  'tendencia',
  'soporte',
  'resistencia',
  'backtest',
  'historico',
  'histórico',
  'gram',
  'stop',
  'exposicion',
  'exposición',
  'nivel',
  'niveles',
  'polaridad',
];

export function computePromptUncertainty(promptText: string): number {
  const normalized = promptText.toLowerCase().trim();
  if (!normalized) return 0.25;

  const words = normalized.split(/\s+/).filter(Boolean);
  const uniqueWords = new Set(words);
  const lexicalDiversity = words.length > 0 ? uniqueWords.size / words.length : 0.5;

  let imaginationHits = 0;
  for (const marker of IMAGINATION_MARKERS) {
    if (normalized.includes(marker)) imaginationHits++;
  }

  let memoryHits = 0;
  for (const marker of MEMORY_MARKERS) {
    if (normalized.includes(marker)) memoryHits++;
  }

  const explicitTauMatch = normalized.match(/(?:τ|tau)\s*[=:]?\s*(0?\.\d+|1\.0)/);
  const explicitTauBoost = explicitTauMatch ? parseFloat(explicitTauMatch[1]) * 0.28 : 0;

  const raw =
    0.26 +
    Math.min(0.45, imaginationHits * 0.17) -
    Math.min(0.16, memoryHits * 0.06) +
    (lexicalDiversity - 0.65) * 0.18 +
    explicitTauBoost;

  return Number(Math.max(0.08, Math.min(0.96, raw)).toFixed(3));
}

export function evaluateCoherenceGate(
  tauMarket: number,
  promptText: string,
  alphaWeight = 0.58,
  tauThreshold = 0.5,
  forcedMode: OracleModeOverride = 'AUTO'
): OracleGateEvaluation {
  const promptUncertainty = computePromptUncertainty(promptText);
  const alpha = Math.max(0.1, Math.min(0.95, alphaWeight));
  const combinedTensionT = Number((alpha * tauMarket + (1 - alpha) * promptUncertainty).toFixed(3));

  const autoMode: OracleMode = combinedTensionT >= tauThreshold ? 'IMAGINATION' : 'MEMORY';
  const forced = forcedMode !== 'AUTO';
  const mode: OracleMode = forced ? forcedMode : autoMode;

  return {
    tauMarket: Number(tauMarket.toFixed(3)),
    promptUncertainty,
    combinedTensionT,
    tauThreshold: Number(tauThreshold.toFixed(2)),
    alphaWeight: Number(alpha.toFixed(2)),
    mode,
    forced,
    modeLabel:
      mode === 'IMAGINATION'
        ? forced
          ? 'MODO IMAGINACIÓN (FORZADO)'
          : 'MODO IMAGINACIÓN'
        : forced
        ? 'MODO MEMORIA (FORZADO)'
        : 'MODO MEMORIA',
    signature: mode === 'IMAGINATION' ? 'Ξ { Ω { ∇ { M { V } } } }' : 'Ξ { S { M } }',
    attractor: mode === 'IMAGINATION' ? 'E{R} Asimétrico' : 'S{M} Operativo',
  };
}
