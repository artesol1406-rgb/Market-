import type { AmalgamFieldState } from './ephemeris';

export type RegimeId =
  | 'chaos'
  | 'rigidity'
  | 'fractal'
  | 'dead_equilibrium'
  | 'transition';

export interface RegimeDefinition {
  id: RegimeId;
  name: string;
  conditionLabel: string;
  dominantSignature: string;
  aminDecision: string;
  diagnosis: string;
  action: string;
  bias: 'Caja / Hedging' | 'Largo / Gradiente' | 'Largo / Pliegue' | 'Pausa (Ξ)' | 'Táctico / Selectivo';
  riskPosture: string;
  tone: 'crimson' | 'amber' | 'emerald' | 'slate' | 'cyan';
}

export interface RegimeClassification {
  active: RegimeDefinition;
  nearestQuadrant: Exclude<RegimeId, 'transition'>;
  isExactThresholdMatch: boolean;
  coherenceScore: number;
  breathingLabel: string;
  breathingPhase: 'expansion' | 'contraction' | 'equilibrium';
  polarityStance: 'coagulation' | 'gestation' | 'shielding' | 'repose';
  polarityLabel: string;
  polarityCode: '[+1, +1]' | '[-1, +1]' | '[-1, -1]' | '[0, 0]';
}

export const REGIME_CATALOG: Record<Exclude<RegimeId, 'transition'>, RegimeDefinition> = {
  chaos: {
    id: 'chaos',
    name: 'Caos / Pánico',
    conditionLabel: 'τ > 0.70, φc > 0.92 (V > 0.70, I < 0.50)',
    dominantSignature: 'T ≫ 0 · Cancelación activa',
    aminDecision: 'Vaciamiento (V)',
    diagnosis: 'Alta fricción direccional y colapso espectral de la matriz de Gram; disipación en volatilidad pura.',
    action: 'Salida a Cash (USDT/USD) o Hedging defensivo; tamaño de posición direccional: 0%.',
    bias: 'Caja / Hedging',
    riskPosture: 'Exposición direccional 0% · Cobertura de colas · Liquidez total',
    tone: 'crimson',
  },
  rigidity: {
    id: 'rigidity',
    name: 'Rigidez / Tendencia',
    conditionLabel: 'τ < 0.30, φe > 0.45, ρ → 0',
    dominantSignature: 'S · M armónico',
    aminDecision: 'Acompañar Gradiente (∇)',
    diagnosis: 'Proyección isométrica entre planos con concentración espectral alta y memoria estable.',
    action: 'Trend-following a favor del polo N; trailing stop dinámico fijado por la tensión τ.',
    bias: 'Largo / Gradiente',
    riskPosture: 'Seguimiento de tendencia · Trailing stop por θ = arcsin(√τ)',
    tone: 'amber',
  },
  fractal: {
    id: 'fractal',
    name: 'Coherencia Fractal',
    conditionLabel: '0.40 < τ < 0.70 · Oscilación armónica',
    dominantSignature: 'R · E en balance',
    aminDecision: 'Entrada en Pliegue (φc → φe)',
    diagnosis: 'Oscilación armónica estructurada con retrocesos ordenados entre el polo activo y receptivo.',
    action: 'Compra en retroceso sobre soportes clave con riesgo asimétrico (R:R ≥ 1:3).',
    bias: 'Largo / Pliegue',
    riskPosture: 'Entradas en retroceso · Ratio asimétrico R:R ≥ 1:3',
    tone: 'emerald',
  },
  dead_equilibrium: {
    id: 'dead_equilibrium',
    name: 'Equilibrio Muerto',
    conditionLabel: 'τ → 0, φe, φc < 0.30 (ker P)',
    dominantSignature: 'Ξ en reposo [0, 0]',
    aminDecision: 'Pausa (Ξ)',
    diagnosis: 'Vectores en el núcleo ortogonal ker P; silencio por compresión sin direccionalidad.',
    action: 'No operar; esperar que el campo rompa el cero dinámico por resolución de aspecto.',
    bias: 'Pausa (Ξ)',
    riskPosture: 'Sin exposición activa · Espera de ruptura de cero',
    tone: 'slate',
  },
};

export function classifyRegime(state: AmalgamFieldState): RegimeClassification {
  const { V, I, D, phiE, phiC, deltaP, tauTension } = state;

  let matched: RegimeDefinition | null = null;

  if ((tauTension > 0.7 && phiC > 0.92) || (V > 0.7 && I < 0.5)) {
    matched = REGIME_CATALOG.chaos;
  } else if ((tauTension < 0.3 && phiE > 0.45) || (V < 0.3 && I > 0.7 && D < 0.4)) {
    matched = REGIME_CATALOG.rigidity;
  } else if ((tauTension > 0.4 && tauTension < 0.7 && I > 0.55) || (V > 0.4 && V < 0.7 && I > 0.6)) {
    matched = REGIME_CATALOG.fractal;
  } else if ((tauTension < 0.3 && phiE < 0.3 && phiC < 0.3) || (V < 0.3 && I < 0.5)) {
    matched = REGIME_CATALOG.dead_equilibrium;
  }

  const distances: Array<{ id: Exclude<RegimeId, 'transition'>; dist: number }> = [
    { id: 'chaos', dist: Math.hypot(Math.max(0, 0.75 - tauTension), Math.max(0, I - 0.48)) },
    { id: 'rigidity', dist: Math.hypot(Math.max(0, tauTension - 0.28), Math.max(0, 0.5 - phiE), Math.max(0, 0.7 - I)) },
    { id: 'fractal', dist: Math.hypot(tauTension - 0.52, Math.max(0, 0.6 - I)) },
    { id: 'dead_equilibrium', dist: Math.hypot(Math.max(0, tauTension - 0.25), Math.max(0, phiE - 0.35), Math.max(0, I - 0.48)) },
  ];
  distances.sort((a, b) => a.dist - b.dist);
  const nearestQuadrant = distances[0].id;

  const active: RegimeDefinition =
    matched ?? {
      id: 'transition',
      name: `Transición (${REGIME_CATALOG[nearestQuadrant].name})`,
      conditionLabel: `τ=${tauTension.toFixed(2)} · V=${V.toFixed(2)}, I=${I.toFixed(2)}`,
      dominantSignature: REGIME_CATALOG[nearestQuadrant].dominantSignature,
      aminDecision: REGIME_CATALOG[nearestQuadrant].aminDecision,
      diagnosis: `Estado proyectivo intermedio orientado hacia ${REGIME_CATALOG[nearestQuadrant].name}.`,
      action:
        tauTension > 0.65
          ? 'Reducir apalancamiento y priorizar preservación hasta normalizar τ.'
          : I > 0.55
          ? 'Operar selectivamente en el sentido del polo N con tamaño moderado.'
          : 'Mantener pausa táctica y vigilar convergencia de la matriz de Gram.',
      bias: tauTension > 0.65 ? 'Caja / Hedging' : I > 0.55 ? 'Táctico / Selectivo' : 'Pausa (Ξ)',
      riskPosture: 'Exposición calibrada · Invalidación en ángulo θ = arcsin(√τ)',
      tone: 'cyan',
    };

  let breathingPhase: RegimeClassification['breathingPhase'] = 'equilibrium';
  let breathingLabel = 'Equilibrio metaestable (ΔP ≈ 0)';
  if (deltaP > 0.04) {
    breathingPhase = 'expansion';
    breathingLabel = 'Exhalación / Expansión (φe domina)';
  } else if (deltaP < -0.04) {
    breathingPhase = 'contraction';
    breathingLabel = 'Inhalación / Contracción (φc domina)';
  }

  let polarityStance: RegimeClassification['polarityStance'] = 'gestation';
  let polarityLabel = 'Gesta (Acumulación silenciosa)';
  let polarityCode: RegimeClassification['polarityCode'] = '[-1, +1]';

  if (tauTension < 0.28 && phiE < 0.35 && phiC < 0.35) {
    polarityStance = 'repose';
    polarityLabel = 'Reposo / Pausa (Ξ — compresión previa a quiebre)';
    polarityCode = '[0, 0]';
  } else if (tauTension > 0.66 && deltaP < -0.04) {
    polarityStance = 'shielding';
    polarityLabel = 'Blindaje (Cancelación activa en volatilidad pura)';
    polarityCode = '[-1, -1]';
  } else if (I > 0.6 && deltaP > 0.02) {
    polarityStance = 'coagulation';
    polarityLabel = 'Coagula (Expansión direccional limpia)';
    polarityCode = '[+1, +1]';
  }

  const coherenceScore = Number(
    Math.max(0, Math.min(1, I * 0.5 + state.apr.spectralInfo * 0.25 + (1 - tauTension) * 0.25)).toFixed(3)
  );

  return {
    active,
    nearestQuadrant,
    isExactThresholdMatch: Boolean(matched),
    coherenceScore,
    breathingLabel,
    breathingPhase,
    polarityStance,
    polarityLabel,
    polarityCode,
  };
}
