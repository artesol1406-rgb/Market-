import {
  computeAmalgamState,
  CONTRACT_THRESHOLD,
  EXPAND_THRESHOLD,
  type AmalgamFieldState,
} from './ephemeris';
import type { RegimeClassification } from './regimes';
import { HISTORICAL_PRESETS } from './presets';

export type OrderType = 'Long' | 'Short' | 'Cash / Pausa' | 'Hedging';
export type ActionSignal = 'COMPRAR' | 'VENDER' | 'PAUSAR';

export interface DecisionPhaseStep {
  phase: number;
  symbol: string;
  title: string;
  metricLabel: string;
  metricValue: string;
  reading: string;
}

export interface AminVerdict {
  actionSignal: ActionSignal;
  signalHeadline: string;
  convictionPct: number;
  invalidationTau: number;
  signalRationale: string;
  orderType: OrderType;
  exposurePercent: number; // 0..100%
  stopDistancePct: number; // adaptive stop distance calibrated by tauTension
  invalidationAngleDeg: number; // theta = arcsin(sqrt(tau))
  riskRewardTarget: string;
  executionMode: string;
  aminResolutionName: string;
  nearestHistoricalAnalog: {
    label: string;
    distance: number;
    context: string;
  };
  phases: DecisionPhaseStep[];
}

export function computeTenPhaseDecision(
  state: AmalgamFieldState,
  regime: RegimeClassification,
  pauseVerified: boolean
): AminVerdict {
  let actionSignal: ActionSignal = 'PAUSAR';
  let signalHeadline = 'PAUSAR (Ξ) · 100% CASH';
  let orderType: OrderType = 'Cash / Pausa';
  let exposurePercent = 0;
  let riskRewardTarget = 'Espera de ruptura';
  let executionMode = regime.active.action;
  let signalRationale =
    'Compresión o equilibrio neutro (ΔP ≈ 0, π ≈ 0.50): mantener 100% liquidez hasta resolución del cero dinámico.';
  let invalidationTau = 0.55;
  const aminResolutionName = regime.active.aminDecision;

  const isBuyMatrix =
    (state.tauTension < 0.35 && state.I > 0.65 && state.D < 0.4) ||
    (state.piBalance > 0.6 && regime.polarityCode === '[+1, +1]' && state.tauTension < 0.55);

  const isSellMatrix =
    (state.tauTension > 0.7 &&
      (state.V > 0.75 || state.I < 0.45 || state.apr.rhoMemory > 0.6)) ||
    (state.phiC > CONTRACT_THRESHOLD && state.piBalance < 0.35) ||
    (regime.polarityCode === '[-1, -1]' && state.tauTension > 0.66);

  const isDeadOrKerP =
    (state.V < 0.25 && state.I < 0.3) ||
    regime.polarityCode === '[0, 0]' ||
    regime.active.id === 'dead_equilibrium';

  if (isDeadOrKerP) {
    actionSignal = 'PAUSAR';
    signalHeadline = 'PAUSAR (Ξ) · NÚCLEO ORTOGONAL ker P';
    orderType = 'Cash / Pausa';
    exposurePercent = 0;
    invalidationTau = 0.45;
    riskRewardTarget = 'Sin exposición';
    signalRationale =
      'Vectores en ker P (V < 0.25, I < 0.30 o polaridad [0, 0]). Cero exposición hasta ruptura direccional.';
  } else if (isSellMatrix) {
    actionSignal = 'VENDER';
    signalHeadline =
      state.phiC >= CONTRACT_THRESHOLD
        ? 'VENDER (DISTRIBUCIÓN / COBERTURA CRÍTICA)'
        : 'VENDER (SHORT / TAKE-PROFIT)';
    orderType = state.phiC >= CONTRACT_THRESHOLD ? 'Hedging' : 'Short';
    exposurePercent = state.phiC >= CONTRACT_THRESHOLD ? 20 : 65;
    invalidationTau = 0.48;
    riskRewardTarget = 'Protección / R:R 1 : 2.5';
    signalRationale = `Tensión τ = ${state.tauTension.toFixed(2)}, φc = ${state.phiC.toFixed(2)}, π = ${state.piBalance.toFixed(2)}. Presión contractiva / cancelación activa.`;
  } else if (isBuyMatrix || regime.active.id === 'rigidity' || regime.active.id === 'fractal') {
    if (
      (regime.active.id === 'rigidity' || regime.active.id === 'fractal') &&
      state.deltaP < -0.08 &&
      state.tauTension > 0.62
    ) {
      actionSignal = 'VENDER';
      signalHeadline = 'VENDER (REVERSIÓN EN CONTRACCIÓN)';
      orderType = 'Short';
      exposurePercent = 50;
      invalidationTau = 0.45;
      riskRewardTarget = '1 : 2.5';
      signalRationale =
        'Pliegue contractivo dominante con tensión creciente; priorizar distribución o cobertura corta.';
    } else if (state.tauTension < 0.68 && state.deltaP >= -0.06) {
      actionSignal = 'COMPRAR';
      signalHeadline =
        regime.active.id === 'rigidity'
          ? 'COMPRAR (SEGUIMIENTO DE GRADIENTE)'
          : 'COMPRAR (LONG ASIMÉTRICO)';
      orderType = 'Long';
      exposurePercent = state.tauTension < 0.35 && state.I > 0.65 ? 85 : 70;
      invalidationTau = 0.55;
      riskRewardTarget = 'R:R ≥ 1 : 3';
      signalRationale = `Tensión controlada (τ = ${state.tauTension.toFixed(2)}), I = ${state.I.toFixed(2)}, φe = ${state.phiE.toFixed(2)}. Flujo isométrico abierto.`;
    } else {
      actionSignal = 'PAUSAR';
      signalHeadline = 'PAUSAR (Ξ) · ESPERA DE PLIEGUE';
      orderType = 'Cash / Pausa';
      exposurePercent = 0;
      invalidationTau = 0.5;
      riskRewardTarget = 'Espera de ruptura';
    }
  } else if (regime.active.id === 'chaos') {
    actionSignal = state.piBalance < 0.35 ? 'VENDER' : 'PAUSAR';
    signalHeadline =
      actionSignal === 'VENDER'
        ? 'VENDER (COBERTURA DE CAOS)'
        : 'PAUSAR (Ξ) · CANCELACIÓN ACTIVA';
    orderType = actionSignal === 'VENDER' ? 'Hedging' : 'Cash / Pausa';
    exposurePercent = 0;
    invalidationTau = 0.55;
    riskRewardTarget = 'Preservación de capital';
    signalRationale =
      'Régimen de caos o cancelación activa: evitar apalancamiento direccional y resguardar liquidez.';
  } else {
    if (state.tauTension > 0.66 && state.deltaP < -0.04) {
      actionSignal = 'VENDER';
      signalHeadline = 'VENDER (COBERTURA TÁCTICA)';
      orderType = 'Hedging';
      exposurePercent = 25;
      invalidationTau = 0.48;
      riskRewardTarget = 'Cobertura 1 : 2';
      signalRationale = `Tensión elevada (τ = ${state.tauTension.toFixed(2)}) con respiración negativa (ΔP = ${state.deltaP.toFixed(2)}).`;
    } else if (state.I > 0.58 && state.deltaP > 0.03 && state.tauTension < 0.52) {
      actionSignal = 'COMPRAR';
      signalHeadline = 'COMPRAR (ACUMULACIÓN SELECTIVA)';
      orderType = 'Long';
      exposurePercent = 60;
      invalidationTau = 0.58;
      riskRewardTarget = '1 : 2.5';
      signalRationale = `Información coherente (I = ${state.I.toFixed(2)}) con expansión positiva (ΔP = +${state.deltaP.toFixed(2)}).`;
    } else {
      actionSignal = 'PAUSAR';
      signalHeadline = 'PAUSAR (Ξ) · 100% CASH';
      orderType = 'Cash / Pausa';
      exposurePercent = 0;
      invalidationTau = 0.55;
      riskRewardTarget = 'Esperar cruce ΔP';
      signalRationale = `Sin gradiente limpio (τ = ${state.tauTension.toFixed(2)}, π = ${state.piBalance.toFixed(2)}). Prohibido operar por inercia.`;
    }
  }

  const convictionRaw =
    actionSignal === 'COMPRAR'
      ? 55 + regime.coherenceScore * 32 + (0.6 - Math.min(0.6, state.tauTension)) * 22
      : actionSignal === 'VENDER'
      ? 58 + Math.min(0.35, Math.max(0, state.tauTension - 0.5)) * 70 + (1 - state.I) * 14
      : 62 + (1 - Math.abs(state.deltaP)) * 28;
  const convictionPct = Math.round(Math.max(48, Math.min(96, convictionRaw)));

  const assetMultiplier =
    state.assetClass === 'crypto' ? 2.2 : state.assetClass === 'commodities' ? 1.4 : 1.0;
  const stopDistancePct = Number(
    ((0.8 + (1 - state.tauTension) * 1.4 + state.V * 0.9) * assetMultiplier).toFixed(2)
  );
  const invalidationAngleDeg = state.apr.invalidationAngleDeg;

  let nearest = {
    label: HISTORICAL_PRESETS[0].label,
    distance: 99,
    context: HISTORICAL_PRESETS[0].historicalContext,
  };
  for (const preset of HISTORICAL_PRESETS) {
    const pState = computeAmalgamState(new Date(preset.isoDate), state.assetClass, state.maxOrb);
    const dist = Math.hypot(state.V - pState.V, state.I - pState.I, state.D - pState.D);
    if (dist < nearest.distance) {
      nearest = {
        label: preset.label,
        distance: Number(dist.toFixed(3)),
        context: preset.historicalContext,
      };
    }
  }

  const phases: DecisionPhaseStep[] = [
    {
      phase: 0,
      symbol: 'Ξ',
      title: 'Pausa Obligatoria',
      metricLabel: 'Estado de intervalo',
      metricValue: pauseVerified ? 'Verificada (No reactividad)' : 'Pendiente de confirmar',
      reading:
        'Sostener el intervalo silencioso Ξ en el espacio proyectivo H antes de emitir cualquier orden.',
    },
    {
      phase: 1,
      symbol: '(V,I,D)',
      title: 'Espectro de Gram y Régimen',
      metricLabel: 'Concentración espectral',
      metricValue: `V ${state.V.toFixed(2)} · I ${state.I.toFixed(2)} · PR ${state.apr.participationRatio.toFixed(2)}`,
      reading: `Régimen clasificado: ${regime.active.name} (${regime.active.dominantSignature}).`,
    },
    {
      phase: 2,
      symbol: 'N ↔ D',
      title: 'Polaridades Relacionales',
      metricLabel: 'Emisión A/S vs Contenedor R/D',
      metricValue: `A/S ${state.activeImpulseAS.toFixed(2)} · R/D ${state.receptiveContainerRD.toFixed(2)} (${regime.polarityCode})`,
      reading: `${regime.polarityLabel}.`,
    },
    {
      phase: 3,
      symbol: '√(A·B)+∇',
      title: 'Cálculo de la Amalgama',
      metricLabel: 'Amalgama + Curvatura',
      metricValue: `${state.amalgama.toFixed(3)} (∇ ${state.curvature.toFixed(2)})`,
      reading: 'Síntesis tensorial entre impulso activo A/S, contenedor receptivo R/D y curvatura ∇.',
    },
    {
      phase: 4,
      symbol: 'π',
      title: 'Cero Dinámico',
      metricLabel: 'Balance π / value(Ξ)',
      metricValue: `π = ${state.piBalance.toFixed(3)} · Ξ = ${state.zeroCancellation >= 0 ? '+' : ''}${state.zeroCancellation.toFixed(3)}`,
      reading: 'Resolución del funcional value(Ξ) = π·(R/D) − (1−π)·(A/S) entre espera y ejecución.',
    },
    {
      phase: 5,
      symbol: 'A_min',
      title: 'Geodésica de Mínima Disipación',
      metricLabel: 'Señal Ejecutable y Exposición',
      metricValue: `${actionSignal} (${orderType}) · ${exposurePercent}%`,
      reading: `${signalRationale} Objetivo ${riskRewardTarget}.`,
    },
    {
      phase: 6,
      symbol: 'S₁',
      title: 'Ejecución del Primer Paso',
      metricLabel: 'Protocolo de gatillo',
      metricValue: pauseVerified ? 'Habilitado sin narrativa' : 'Requiere confirmar Ξ',
      reading: 'Ejecutar la geodésica mínima calculada sin esperar confirmación subjetiva.',
    },
    {
      phase: 7,
      symbol: '∇_t',
      title: 'Lectura del Gradiente',
      metricLabel: 'Pérdida de proyección',
      metricValue: `τ_APR = ${state.apr.meanTau.toFixed(3)} · ∇_t = ${state.curvature.toFixed(3)}`,
      reading: 'Evalúa la pérdida de proyección entre planos tras la entrada en el campo.',
    },
    {
      phase: 8,
      symbol: 'φe/φc',
      title: 'Verificación de Respiración',
      metricLabel: `EXPAND ${EXPAND_THRESHOLD} / CONTRACT ${CONTRACT_THRESHOLD}`,
      metricValue: `φe ${state.phiE.toFixed(2)} · φc ${state.phiC.toFixed(2)}`,
      reading: state.contractCritical
        ? 'Contracción crítica (φc ≥ 0.92): colapso hacia ker P.'
        : state.expandActive
        ? 'Expansión activa (φe ≥ 0.45): flujo isométrico abierto.'
        : 'Respiración contenida en banda neutral.',
    },
    {
      phase: 9,
      symbol: 'θ / ρ',
      title: 'Invalidación Angular y Memoria ρ',
      metricLabel: 'θ = arcsin(√τ) y ρ(t, t−1)',
      metricValue: `θ = ${invalidationAngleDeg.toFixed(1)}° (Stop ±${stopDistancePct}%) · ρ = ${state.apr.rhoMemory.toFixed(3)}`,
      reading: `Invalidación geométrica fijada por θ = arcsin(√τ); persistencia de Gram medida por ρ.`,
    },
    {
      phase: 10,
      symbol: 'P(t+1)',
      title: 'Retorno a Fase 0 (Ξ)',
      metricLabel: 'Cierre de ciclo',
      metricValue: `Orbe ≤ ${state.maxOrb}° · ${state.aspects.length} aspectos`,
      reading: 'Registrar transición de la matriz de Gram en memoria M y reabrir pausa Ξ.',
    },
  ];

  return {
    actionSignal,
    signalHeadline,
    convictionPct,
    invalidationTau,
    signalRationale,
    orderType,
    exposurePercent,
    stopDistancePct,
    invalidationAngleDeg,
    riskRewardTarget,
    executionMode,
    aminResolutionName,
    nearestHistoricalAnalog: nearest,
    phases,
  };
}

