import React, { useState } from 'react';
import { CalendarClock, TrendingUp, TrendingDown } from 'lucide-react';
import type { ActionSignal } from '../lib/decision-engine';
import type {
  PredictiveHorizon,
  PredictiveProjection,
} from '../lib/predictive-window';

interface PredictiveHorizonPanelProps {
  horizon: PredictiveHorizon;
  onChangeHorizon: (h: PredictiveHorizon) => void;
  projection: PredictiveProjection;
  activeSignal: ActionSignal;
  invalidationTau: number;
  onSelectDateIso: (iso: string) => void;
}

const HORIZON_TABS: Array<{ value: PredictiveHorizon; label: string }> = [
  { value: '24h', label: '24 Horas' },
  { value: '7d', label: '7 Días' },
  { value: '30d', label: '30 Días' },
];

const MATRIX_ROWS: Array<{
  signal: ActionSignal;
  title: string;
  condition: string;
  breathing: string;
  action: string;
}> = [
  {
    signal: 'COMPRAR',
    title: 'COMPRAR (Acumulación / Long)',
    condition: 'τ < 0.35 (trígonos/sextiles) · I > 0.65, D < 0.40 · Proyección V_i ⊆ V_j',
    breathing: 'φc → φe · Cero dinámico π > 0.60 · Polaridad [+1, +1] (Coagula)',
    action: 'Exposición 60%–100%. Entrada en pliegue de retroceso; take-profit en cresta φe.',
  },
  {
    signal: 'VENDER',
    title: 'VENDER (Distribución / Short / Take-Profit)',
    condition: 'τ > 0.70 (cuadraturas/oposiciones) · V > 0.75, I < 0.45 · Ruptura Gram ρ > 0.60',
    breathing: 'Contracción φc > 0.92 · Cero dinámico π < 0.35 · Polaridad [-1, -1]',
    action: 'Cerrar largos / abrir cortos o cobertura. Stop ajustado al ángulo θ = arcsin(√τ).',
  },
  {
    signal: 'PAUSAR',
    title: 'PAUSAR (Ξ) (Cash / Espera / Neutral)',
    condition: 'X ∈ ker P · Equilibrio muerto (V < 0.25, I < 0.30) · Sin gradiente (∇P ≈ 0)',
    breathing: 'Pulso ΔP ≈ 0 · Cero dinámico π ≈ 0.50 · Polaridad [0, 0] (Reposo)',
    action: '100% Liquidez (Cash/USDT). Cero exposición; esperar ruptura del silencio Ξ.',
  },
];

export const PredictiveHorizonPanel: React.FC<PredictiveHorizonPanelProps> = ({
  horizon,
  onChangeHorizon,
  projection,
  activeSignal,
  invalidationTau,
  onSelectDateIso,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const { points, inflectionDates } = projection;

  const width = 920;
  const height = 235;
  const padL = 46;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const getX = (idx: number) =>
    padL + (idx / Math.max(1, points.length - 1)) * plotW;
  const getY = (tau: number) => padT + (1 - Math.max(0, Math.min(1, tau))) * plotH;

  const tauPath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(pt.tau).toFixed(1)}`)
    .join(' ');
  const infoPath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(pt.I).toFixed(1)}`)
    .join(' ');

  const activeIdx = hoverIdx !== null && points[hoverIdx] ? hoverIdx : 0;
  const activePt = points[activeIdx];

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clampedX = Math.max(padL, Math.min(width - padR, relX));
    const idx = Math.round(((clampedX - padL) / plotW) * (points.length - 1));
    setHoverIdx(Math.max(0, Math.min(points.length - 1, idx)));
  };

  return (
    <div className="space-y-6">
      {/* Forward Tension Timeline Card */}
      <div className="bg-[#0f1420] border border-[#1e283d] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-white">
              Proyecciones Temporales a Futuro — Línea de Tensión τ(t)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Órbitas deterministas hacia adelante: zonas rojas (τ &gt; 0.70 = venta/protección) y valles verdes (τ &lt; 0.35 = compra óptima).
            </p>
          </div>

          <div className="inline-flex bg-[#080b11] border border-[#1e283d] rounded-md p-0.5 gap-0.5">
            {HORIZON_TABS.map((tab) => {
              const active = horizon === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => onChangeHorizon(tab.value)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-cyan-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hover Telemetry Bar */}
        {activePt && (
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums bg-[#080b11] border border-[#1e283d] rounded-md px-3.5 py-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-white font-semibold">{activePt.label}</span>
              <span className="text-slate-500">|</span>
              <span className="text-amber-300">τ(t) = {activePt.tau.toFixed(3)}</span>
              <span className="text-cyan-300">I = {activePt.I.toFixed(2)}</span>
              <span className={activePt.deltaP >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                ΔP = {activePt.deltaP >= 0 ? '+' : ''}
                {activePt.deltaP.toFixed(2)}
              </span>
              <span className="text-slate-400 hidden sm:inline">· {activePt.topAspectSummary}</span>
            </div>
            <span
              className={`font-bold ${
                activePt.signal === 'COMPRAR'
                  ? 'text-emerald-400'
                  : activePt.signal === 'VENDER'
                  ? 'text-red-400'
                  : 'text-amber-300'
              }`}
            >
              SEÑAL: {activePt.signal === 'PAUSAR' ? 'PAUSAR (Ξ)' : activePt.signal}
            </span>
          </div>
        )}

        {/* SVG Future Tension Chart */}
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto cursor-crosshair select-none bg-[#0a0f18] border border-[#1e283d] rounded-md"
          onMouseMove={handleSvgMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
          onClick={() => {
            if (hoverIdx !== null && points[hoverIdx]) {
              onSelectDateIso(points[hoverIdx].dateIso);
            }
          }}
          role="img"
          aria-label="Línea de tiempo predictiva de tensión τ(t)"
        >
          {/* Red Sell/Protection Zone (tau > 0.70) */}
          <rect
            x={padL}
            y={getY(1)}
            width={plotW}
            height={getY(0.7) - getY(1)}
            fill="#ef4444"
            fillOpacity={0.1}
          />
          <text
            x={padL + 8}
            y={getY(0.86)}
            fill="#f87171"
            fontSize="9.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            ZONA CRÍTICA τ &gt; 0.70 (VENDER / PROTECCIÓN)
          </text>

          {/* Green Buy Zone (tau < 0.35) */}
          <rect
            x={padL}
            y={getY(0.35)}
            width={plotW}
            height={getY(0) - getY(0.35)}
            fill="#10b981"
            fillOpacity={0.1}
          />
          <text
            x={padL + 8}
            y={getY(0.14)}
            fill="#34d399"
            fontSize="9.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            VALLE ARMÓNICO τ &lt; 0.35 (VENTANA DE COMPRA)
          </text>

          {/* Grid lines */}
          {[0.35, 0.5, 0.7].map((val) => {
            const y = getY(val);
            return (
              <g key={`tau-grid-${val}`}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke={val === 0.7 ? '#ef4444' : val === 0.35 ? '#10b981' : '#334155'}
                  strokeOpacity={0.45}
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={8}
                  y={y + 3}
                  fill="#94a3b8"
                  fontSize="9.5"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {val.toFixed(2)}
                </text>
              </g>
            );
          })}

          {/* Invalidation threshold line */}
          <line
            x1={padL}
            y1={getY(invalidationTau)}
            x2={width - padR}
            y2={getY(invalidationTau)}
            stroke="#f59e0b"
            strokeOpacity={0.65}
            strokeDasharray="6 3"
            strokeWidth="1.2"
          />

          {/* Information I(t) reference */}
          <path
            d={infoPath}
            fill="none"
            stroke="#06b6d4"
            strokeWidth="1.4"
            strokeOpacity={0.55}
            strokeDasharray="4 3"
          />

          {/* Primary Tension tau(t) curve */}
          <path d={tauPath} fill="none" stroke="#f59e0b" strokeWidth="2.4" />

          {/* Hover crosshair */}
          {hoverIdx !== null && points[hoverIdx] && (
            <g>
              <line
                x1={getX(hoverIdx)}
                y1={padT}
                x2={getX(hoverIdx)}
                y2={height - padB}
                stroke="#e2e8f0"
                strokeWidth="1"
              />
              <circle
                cx={getX(hoverIdx)}
                cy={getY(points[hoverIdx].tau)}
                r="4"
                fill="#f59e0b"
              />
              <circle
                cx={getX(hoverIdx)}
                cy={getY(points[hoverIdx].I)}
                r="3.2"
                fill="#06b6d4"
              />
            </g>
          )}

          {/* X-axis ticks */}
          {points.map((pt, idx) => {
            const step = Math.max(1, Math.floor(points.length / 6));
            if (idx % step !== 0 && idx !== points.length - 1) return null;
            return (
              <text
                key={`tick-${pt.dateIso}`}
                x={getX(idx)}
                y={height - 10}
                textAnchor="middle"
                fill="#64748b"
                fontSize="9.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                {pt.shortLabel}
              </text>
            );
          })}
        </svg>

        {/* Key Inflection Dates (Next 30 Days) */}
        <div className="pt-2 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200">
              <CalendarClock className="w-4 h-4 text-cyan-400" />
              Detección de Fechas Clave (Puntos de Inflexión — Próximos 30 días)
            </div>
            {projection.nextZeroCrossLabel && (
              <span className="text-xs font-mono text-slate-400">
                Próximo cruce ΔP = 0: {projection.nextZeroCrossLabel}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {inflectionDates.map((ev) => {
              const isSell = ev.kind === 'SELL_PEAK';
              return (
                <button
                  key={`${ev.kind}-${ev.dateIso}`}
                  type="button"
                  onClick={() => onSelectDateIso(ev.dateIso)}
                  className={`text-left rounded-md p-3.5 border transition-colors cursor-pointer ${
                    isSell
                      ? 'bg-red-950/20 border-red-500/35 hover:border-red-400/70'
                      : 'bg-emerald-950/20 border-emerald-500/35 hover:border-emerald-400/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        isSell ? 'text-red-300' : 'text-emerald-300'
                      }`}
                    >
                      {isSell ? (
                        <TrendingDown className="w-3.5 h-3.5" />
                      ) : (
                        <TrendingUp className="w-3.5 h-3.5" />
                      )}
                      {ev.dateLabel}
                    </span>
                    <span className="text-slate-400 tabular-nums">
                      τ {ev.tau.toFixed(2)} · I {ev.I.toFixed(2)}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-100 mt-1.5">
                    {ev.headline}
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">{ev.narrative}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Quantitative Decision Matrix Table */}
      <div className="bg-[#0f1420] border border-[#1e283d] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 bg-[#121826] border-b border-[#1e283d] flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">
            Matriz de Decisión Cuantitativa (COMPRAR · VENDER · PAUSAR Ξ)
          </h3>
          <span className="text-xs font-mono text-cyan-300">
            Orden Activa: {activeSignal === 'PAUSAR' ? 'PAUSAR (Ξ)' : activeSignal}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0b1019] text-slate-400 border-b border-[#1e283d] font-mono">
                <th className="py-2.5 px-4 font-medium">Señal</th>
                <th className="py-2.5 px-4 font-medium">Condición de Campo (APR v2 + Observables)</th>
                <th className="py-2.5 px-4 font-medium">Respiración Δ y Polaridad</th>
                <th className="py-2.5 px-4 font-medium">Acción Concreta (A_min)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1a2235]">
              {MATRIX_ROWS.map((row) => {
                const isActive = row.signal === activeSignal;
                const colorClass =
                  row.signal === 'COMPRAR'
                    ? 'text-emerald-300'
                    : row.signal === 'VENDER'
                    ? 'text-red-300'
                    : 'text-amber-300';
                return (
                  <tr
                    key={row.signal}
                    className={isActive ? 'bg-[#162033]' : 'hover:bg-[#121928]'}
                  >
                    <td className="py-3 px-4 font-semibold whitespace-nowrap align-top">
                      <div className={colorClass}>{row.title}</div>
                      {isActive && (
                        <div className="text-[11px] font-mono text-cyan-300 mt-1">
                          SEÑAL VIGENTE
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-300 leading-relaxed align-top">
                      {row.condition}
                    </td>
                    <td className="py-3 px-4 text-slate-300 leading-relaxed align-top">
                      {row.breathing}
                    </td>
                    <td className="py-3 px-4 text-slate-100 leading-relaxed align-top">
                      {row.action}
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
