import React from 'react';
import { CheckSquare, Square } from 'lucide-react';
import type { AminVerdict } from '../lib/decision-engine';

interface DecisionTenPhasesProps {
  verdict: AminVerdict;
  pauseVerified: boolean;
  onTogglePause: () => void;
  onJumpToHistorical?: (label: string) => void;
}

const ORDER_COLORS: Record<AminVerdict['orderType'], string> = {
  Long: 'text-emerald-400',
  Short: 'text-amber-400',
  'Cash / Pausa': 'text-cyan-300',
  Hedging: 'text-red-400',
};

export const DecisionTenPhases: React.FC<DecisionTenPhasesProps> = ({
  verdict,
  pauseVerified,
  onTogglePause,
}) => {
  return (
    <div className="space-y-5">
      {/* Top Actionable A_min Summary Strip */}
      <div className="bg-[#0f1420] border border-[#1e283d] rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#1e283d]">
          <div>
            <h3 className="text-base font-semibold text-white">
              Algoritmo de Decisión por Coherencia en 10 Fases (A_min)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Secuencia operativa del Manual Δ desde la pausa Ξ hasta el retorno de memoria P(t+1).
            </p>
          </div>

          <button
            type="button"
            onClick={onTogglePause}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              pauseVerified
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                : 'bg-[#151b2a] border-[#2c3a59] text-slate-200 hover:border-cyan-500/60'
            }`}
          >
            {pauseVerified ? (
              <CheckSquare className="w-4 h-4 text-emerald-400" />
            ) : (
              <Square className="w-4 h-4 text-slate-400" />
            )}
            {pauseVerified ? 'Fase 0 (Ξ) Verificada' : 'Confirmar Pausa Ξ (Fase 0)'}
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 pt-4">
          <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-3">
            <div className="text-xs text-slate-400">Orden A_min</div>
            <div className={`text-lg font-mono font-bold mt-1 ${ORDER_COLORS[verdict.orderType]}`}>
              {verdict.orderType}
            </div>
          </div>

          <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-3">
            <div className="text-xs text-slate-400">Exposición Sugerida</div>
            <div className="text-lg font-mono font-bold text-white mt-1 tabular-nums">
              {verdict.exposurePercent}%
            </div>
          </div>

          <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-3">
            <div className="text-xs text-slate-400">Stop Adaptativo (τ)</div>
            <div className="text-lg font-mono font-bold text-amber-300 mt-1 tabular-nums">
              ±{verdict.stopDistancePct}%
            </div>
          </div>

          <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-3">
            <div className="text-xs text-slate-400">Ratio Objetivo</div>
            <div className="text-lg font-mono font-bold text-cyan-300 mt-1 tabular-nums">
              {verdict.riskRewardTarget}
            </div>
          </div>

          <div className="col-span-2 lg:col-span-1 bg-[#080b11] border border-[#1e283d] rounded-md p-3">
            <div className="text-xs text-slate-400">Análogo Histórico (V,I,D)</div>
            <div
              className="text-xs font-mono font-semibold text-slate-100 mt-1.5 truncate"
              title={`${verdict.nearestHistoricalAnalog.label} (dist. ${verdict.nearestHistoricalAnalog.distance})`}
            >
              {verdict.nearestHistoricalAnalog.label}
            </div>
            <div className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
              Distancia L2: {verdict.nearestHistoricalAnalog.distance.toFixed(3)}
            </div>
          </div>
        </div>
      </div>

      {/* 11-Row Phase Pipeline Table (Fase 0 .. Fase 10) */}
      <div className="bg-[#0f1420] border border-[#1e283d] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#121826] text-slate-400 border-b border-[#1e283d] font-mono">
                <th className="py-2.5 px-4 font-medium">Fase</th>
                <th className="py-2.5 px-4 font-medium">Operador</th>
                <th className="py-2.5 px-4 font-medium">Etapa</th>
                <th className="py-2.5 px-4 font-medium">Medición</th>
                <th className="py-2.5 px-4 font-medium">Lectura Estructural</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1a2235]">
              {verdict.phases.map((step) => {
                const isHighlight = step.phase === 5 || (step.phase === 0 && !pauseVerified);
                return (
                  <tr
                    key={step.phase}
                    className={
                      step.phase === 5
                        ? 'bg-[#162033]'
                        : isHighlight
                        ? 'bg-amber-950/20'
                        : 'hover:bg-[#131a29]'
                    }
                  >
                    <td className="py-2.5 px-4 font-mono text-slate-300 whitespace-nowrap tabular-nums">
                      Fase {step.phase}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-cyan-400 whitespace-nowrap">
                      {step.symbol}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-100 whitespace-nowrap">
                      {step.title}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-200 whitespace-nowrap tabular-nums">
                      {step.metricValue}
                    </td>
                    <td className="py-2.5 px-4 text-slate-300 leading-relaxed">
                      {step.reading}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
