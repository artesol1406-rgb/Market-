import React, { useState } from 'react';
import { ArrowUpRight, ArrowDownRight, PauseCircle } from 'lucide-react';
import type { AmalgamFieldState } from '../lib/ephemeris';
import type { RegimeClassification } from '../lib/regimes';
import type { ActionSignal, AminVerdict } from '../lib/decision-engine';
import type { PredictiveProjection } from '../lib/predictive-window';

interface SignalSemaphoreCardProps {
  state: AmalgamFieldState;
  regime: RegimeClassification;
  verdict: AminVerdict;
  projection: PredictiveProjection;
  onJumpToDateIso: (iso: string) => void;
}

interface MatrixRowInfo {
  signal: ActionSignal;
  title: string;
  subtitle: string;
  aprCondition: string;
  breathingPolarity: string;
  concreteAction: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
  lampBg: string;
}

const SEMAPHORE_DEFINITIONS: MatrixRowInfo[] = [
  {
    signal: 'COMPRAR',
    title: 'COMPRAR',
    subtitle: 'Acumulación / Long',
    aprCondition:
      'Tensión τ < 0.35 (trígonos/sextiles), Información I > 0.65, Diversidad D < 0.40 y proyección ortogonal fluida (V_i ⊆ V_j).',
    breathingPolarity:
      'Transición φc → φe (inhalación de liquidez), cero dinámico π > 0.60, polaridad [+1, +1] (Coagula).',
    concreteAction:
      'Abrir posición alcista: exposición 60%–100%. Entrada en el pliegue de retroceso y take-profit en la cresta de φe.',
    activeBg: 'bg-emerald-950/35',
    activeBorder: 'border-emerald-400/70',
    activeText: 'text-emerald-300',
    lampBg: 'bg-emerald-400',
  },
  {
    signal: 'VENDER',
    title: 'VENDER',
    subtitle: 'Distribución / Short',
    aprCondition:
      'Tensión τ > 0.70 en aumento (cuadraturas/oposiciones), Volatilidad V > 0.75, Información I < 0.45 o ruptura de Gram (ρ > 0.60).',
    breathingPolarity:
      'Fase contractiva crítica (φc > 0.92), cero dinámico π < 0.35, polaridad [-1, -1] (Cancelación activa).',
    concreteAction:
      'Cerrar largos / abrir cortos o cobertura. Stop ajustado al ángulo geométrico θ = arcsin(√τ).',
    activeBg: 'bg-red-950/35',
    activeBorder: 'border-red-400/70',
    activeText: 'text-red-300',
    lampBg: 'bg-red-400',
  },
  {
    signal: 'PAUSAR',
    title: 'PAUSAR (Ξ)',
    subtitle: 'Cash / Espera',
    aprCondition:
      'Vectores en el núcleo ortogonal X ∈ ker P, equilibrio muerto o compresión (V < 0.25, I < 0.30) sin gradiente (∇P ≈ 0).',
    breathingPolarity:
      'Pulso neutro (ΔP ≈ 0), cero dinámico equilibrado (π ≈ 0.50), polaridad [0, 0] (Reposo).',
    concreteAction:
      '100% Liquidez (Cash/USDT): cero exposición de capital. Esperar ruptura por resolución del cero dinámico.',
    activeBg: 'bg-amber-950/30',
    activeBorder: 'border-amber-400/70',
    activeText: 'text-amber-300',
    lampBg: 'bg-amber-400',
  },
];

export const SignalSemaphoreCard: React.FC<SignalSemaphoreCardProps> = ({
  state,
  regime,
  verdict,
  projection,
  onJumpToDateIso,
}) => {
  const [inspectedSignal, setInspectedSignal] = useState<ActionSignal | null>(null);

  const displayedSignal = inspectedSignal ?? verdict.actionSignal;
  const displayedDef =
    SEMAPHORE_DEFINITIONS.find((d) => d.signal === displayedSignal) ??
    SEMAPHORE_DEFINITIONS[2];
  const isViewingActive = displayedSignal === verdict.actionSignal;

  const nextKeyEvent =
    verdict.actionSignal === 'COMPRAR'
      ? projection.nextSellPeak
      : verdict.actionSignal === 'VENDER'
      ? projection.nextBuyWindow
      : projection.nextBuyWindow ?? projection.nextSellPeak;

  return (
    <div className="bg-[#0f1420] border border-[#1e283d] rounded-lg p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-mono text-slate-400">
            Semáforo Operativo · Matriz de Decisión A_min
          </div>
          <h2 className="text-lg font-bold text-white mt-0.5">{verdict.signalHeadline}</h2>
        </div>

        <div className="text-right font-mono tabular-nums">
          <div className="text-xs text-slate-400">Exposición · Convicción</div>
          <div className="text-sm font-bold text-cyan-300 mt-0.5">
            {verdict.exposurePercent}% · {verdict.convictionPct}%
          </div>
        </div>
      </div>

      {/* 3-State Interactive Semaphore */}
      <div className="grid grid-cols-3 gap-2.5">
        {SEMAPHORE_DEFINITIONS.map((item) => {
          const isActive = item.signal === verdict.actionSignal;
          const isSelected = item.signal === displayedSignal;
          const Icon =
            item.signal === 'COMPRAR'
              ? ArrowUpRight
              : item.signal === 'VENDER'
              ? ArrowDownRight
              : PauseCircle;

          return (
            <button
              key={item.signal}
              type="button"
              onClick={() =>
                setInspectedSignal(item.signal === verdict.actionSignal ? null : item.signal)
              }
              className={`text-left rounded-md p-3 border transition-colors cursor-pointer ${
                isActive
                  ? `${item.activeBg} ${item.activeBorder}`
                  : isSelected
                  ? 'bg-[#141c2c] border-cyan-500/50'
                  : 'bg-[#080b11] border-[#1e283d] hover:border-[#2c3a59]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-white">
                  <span
                    className={`w-2.5 h-2.5 rounded-sm ${
                      isActive ? item.lampBg : 'bg-slate-700'
                    }`}
                    aria-hidden="true"
                  />
                  {item.title}
                </span>
                <Icon
                  className={`w-3.5 h-3.5 ${isActive ? item.activeText : 'text-slate-500'}`}
                />
              </div>
              <div className="text-[11px] text-slate-400 mt-1 truncate">{item.subtitle}</div>
              <div className="text-[10px] font-mono mt-1.5 text-slate-500">
                {isActive ? 'SEÑAL VIGENTE' : isSelected ? 'INSPECCIONANDO' : 'Ver umbral'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Inspected / Active Quantitative Condition Readout */}
      <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-3.5 space-y-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#162033]">
          <span className={`font-mono font-semibold ${displayedDef.activeText}`}>
            {isViewingActive
              ? `Regla Activa [${displayedDef.title}]`
              : `Referencia Matriz [${displayedDef.title}]`}
          </span>
          {!isViewingActive && (
            <button
              type="button"
              onClick={() => setInspectedSignal(null)}
              className="text-[11px] font-mono text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              Volver a señal vigente
            </button>
          )}
        </div>

        <p className="text-slate-300 leading-relaxed">
          <span className="font-semibold text-slate-100">Condición APR v2: </span>
          {displayedDef.aprCondition}
        </p>
        <p className="text-slate-300 leading-relaxed">
          <span className="font-semibold text-slate-100">Respiración y Polaridad: </span>
          {displayedDef.breathingPolarity}
        </p>
        <p className="text-slate-200 leading-relaxed">
          <span className="font-semibold text-cyan-300">Acción Mínima (A_min): </span>
          {displayedDef.concreteAction}
        </p>
      </div>

      {/* Compact Telemetry & Next Inflection Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono tabular-nums">
        <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-2.5">
          <div className="text-[11px] text-slate-400">Tensión APR (τ)</div>
          <div className="text-amber-300 font-semibold mt-0.5">
            {state.tauTension.toFixed(2)} (inv. {verdict.invalidationTau.toFixed(2)})
          </div>
        </div>
        <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-2.5">
          <div className="text-[11px] text-slate-400">Cero Dinámico (π)</div>
          <div className="text-slate-100 font-semibold mt-0.5">
            {state.piBalance.toFixed(2)} · {regime.polarityCode}
          </div>
        </div>
        <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-2.5">
          <div className="text-[11px] text-slate-400">Stop θ = arcsin(√τ)</div>
          <div className="text-slate-100 font-semibold mt-0.5">
            {verdict.invalidationAngleDeg.toFixed(1)}° (±{verdict.stopDistancePct}%)
          </div>
        </div>
        <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-2.5">
          <div className="text-[11px] text-slate-400">Próxima Inflexión</div>
          {nextKeyEvent ? (
            <button
              type="button"
              onClick={() => onJumpToDateIso(nextKeyEvent.dateIso)}
              className={`font-semibold mt-0.5 text-left hover:underline cursor-pointer ${
                nextKeyEvent.kind === 'SELL_PEAK' ? 'text-red-300' : 'text-emerald-300'
              }`}
              title={nextKeyEvent.headline}
            >
              {nextKeyEvent.dateLabel} (τ {nextKeyEvent.tau.toFixed(2)})
            </button>
          ) : (
            <div className="text-slate-300 mt-0.5">Sin pico extremo</div>
          )}
        </div>
      </div>
    </div>
  );
};
