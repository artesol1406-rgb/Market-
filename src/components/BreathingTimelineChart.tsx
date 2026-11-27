import React, { useState } from 'react';
import type { TimeSeriesPoint } from '../lib/ephemeris';

interface BreathingTimelineChartProps {
  series: TimeSeriesPoint[];
  currentIso: string;
  onSelectDateIso: (iso: string) => void;
}

export const BreathingTimelineChart: React.FC<BreathingTimelineChartProps> = ({
  series,
  currentIso,
  onSelectDateIso,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (series.length === 0) {
    return (
      <div className="p-8 text-center text-sm text-slate-400 border border-[#1e283d] rounded-md">
        No hay datos temporales disponibles para el intervalo seleccionado.
      </div>
    );
  }

  const width = 920;
  const topH = 148;
  const botH = 118;
  const totalH = topH + botH + 34;
  const padL = 46;
  const padR = 18;
  const plotW = width - padL - padR;

  const getX = (idx: number) =>
    padL + (idx / Math.max(1, series.length - 1)) * plotW;

  const getYTop = (val: number) => 16 + (1 - val) * (topH - 28);
  const getYBot = (deltaP: number) => {
    // deltaP ranges roughly -0.6 to +0.6
    const clamped = Math.max(-0.6, Math.min(0.6, deltaP));
    const norm = (clamped + 0.6) / 1.2; // 0..1
    return topH + 22 + (1 - norm) * (botH - 28);
  };

  const buildPath = (fn: (pt: TimeSeriesPoint) => number) =>
    series
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${fn(pt).toFixed(1)}`)
      .join(' ');

  const vPath = buildPath((p) => getYTop(p.V));
  const iPath = buildPath((p) => getYTop(p.I));
  const dPath = buildPath((p) => getYTop(p.D));
  const breathPath = buildPath((p) => getYBot(p.deltaP));
  const zeroBreathY = getYBot(0);

  const centerIdx = Math.floor(series.length / 2);
  const activeIdx = hoverIdx !== null ? hoverIdx : centerIdx;
  const activePt = series[activeIdx];
  const currentDayStr = currentIso.slice(0, 10);

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clampedX = Math.max(padL, Math.min(width - padR, relX));
    const ratio = (clampedX - padL) / plotW;
    const idx = Math.round(ratio * (series.length - 1));
    setHoverIdx(Math.max(0, Math.min(series.length - 1, idx)));
  };

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-4 text-slate-300">
          <span className="text-red-400">― V (Tensión)</span>
          <span className="text-cyan-400">― I (Información)</span>
          <span className="text-amber-400">- - D (Diversidad)</span>
          <span className="text-emerald-400">― ΔP = φe − φc (Respiración)</span>
        </div>
        {activePt && (
          <div className="text-slate-300 flex flex-wrap items-center gap-2.5">
            <span className="text-white font-semibold">{activePt.label}</span>
            <span className="text-slate-500">·</span>
            <span>V {activePt.V.toFixed(2)}</span>
            <span>I {activePt.I.toFixed(2)}</span>
            <span>D {activePt.D.toFixed(2)}</span>
            <span className="text-slate-500">·</span>
            <span className={activePt.deltaP >= 0 ? 'text-emerald-400' : 'text-red-400'}>
              ΔP {activePt.deltaP >= 0 ? '+' : ''}{activePt.deltaP.toFixed(3)}
            </span>
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${totalH}`}
        className="w-full h-auto cursor-crosshair select-none bg-[#0a0f18] border border-[#1e283d] rounded-md"
        onMouseMove={handleSvgMouseMove}
        onMouseLeave={() => setHoverIdx(null)}
        onClick={() => {
          if (hoverIdx !== null && series[hoverIdx]) {
            onSelectDateIso(series[hoverIdx].dateIso);
          }
        }}
        role="img"
        aria-label="Serie temporal de estado (V, I, D) y respiración del mercado ΔP"
      >
        {/* Top grid lines for V, I, D */}
        {[0.25, 0.5, 0.75].map((val) => {
          const y = getYTop(val);
          return (
            <g key={`grid-${val}`}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#162033" strokeWidth="1" />
              <text x={8} y={y + 3} fill="#64748b" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
                {val.toFixed(2)}
              </text>
            </g>
          );
        })}

        {/* V, I, D Curves */}
        <path d={dPath} fill="none" stroke="#f59e0b" strokeWidth="1.4" strokeDasharray="4 3" strokeOpacity="0.8" />
        <path d={vPath} fill="none" stroke="#ef4444" strokeWidth="2" />
        <path d={iPath} fill="none" stroke="#06b6d4" strokeWidth="2" />

        {/* Divider between top and breathing panel */}
        <line x1={padL} y1={topH + 8} x2={width - padR} y2={topH + 8} stroke="#1e283d" strokeWidth="1" />
        <text x={padL} y={topH + 20} fill="#94a3b8" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
          RESPIRACIÓN DEL MERCADO (ΔP = φe − φc)
        </text>

        {/* Zero line for Breathing */}
        <line
          x1={padL}
          y1={zeroBreathY}
          x2={width - padR}
          y2={zeroBreathY}
          stroke="#334155"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <text x={12} y={zeroBreathY + 3} fill="#64748b" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
          0.00
        </text>

        {/* Breathing Bars + Curve */}
        {series.map((pt, idx) => {
          const x = getX(idx);
          const yVal = getYBot(pt.deltaP);
          const barTop = Math.min(yVal, zeroBreathY);
          const barH = Math.max(1.5, Math.abs(yVal - zeroBreathY));
          return (
            <rect
              key={`bar-${pt.label}`}
              x={x - 3}
              y={barTop}
              width={6}
              height={barH}
              fill={pt.deltaP >= 0 ? '#10b981' : '#ef4444'}
              fillOpacity={0.35}
            />
          );
        })}
        <path d={breathPath} fill="none" stroke="#34d399" strokeWidth="1.8" />

        {/* Center / Current Selected Day Marker */}
        {series.map((pt, idx) => {
          if (pt.label !== currentDayStr && idx !== centerIdx) return null;
          if (idx !== centerIdx) return null;
          const x = getX(idx);
          return (
            <line
              key="selected-marker"
              x1={x}
              y1={10}
              x2={x}
              y2={totalH - 22}
              stroke="#e2e8f0"
              strokeWidth="1.2"
              strokeDasharray="2 2"
            />
          );
        })}

        {/* Interactive Hover Crosshair */}
        {hoverIdx !== null && (
          <g>
            <line
              x1={getX(hoverIdx)}
              y1={10}
              x2={getX(hoverIdx)}
              y2={totalH - 22}
              stroke="#06b6d4"
              strokeWidth="1"
            />
            <circle cx={getX(hoverIdx)} cy={getYTop(series[hoverIdx].V)} r="3.5" fill="#ef4444" />
            <circle cx={getX(hoverIdx)} cy={getYTop(series[hoverIdx].I)} r="3.5" fill="#06b6d4" />
            <circle cx={getX(hoverIdx)} cy={getYBot(series[hoverIdx].deltaP)} r="3.5" fill="#10b981" />
          </g>
        )}

        {/* X-Axis date ticks */}
        {series.map((pt, idx) => {
          if (idx % 7 !== 0 && idx !== series.length - 1) return null;
          return (
            <text
              key={`date-${pt.label}`}
              x={getX(idx)}
              y={totalH - 7}
              textAnchor="middle"
              fill="#64748b"
              fontSize="9.5"
              fontFamily="IBM Plex Mono, monospace"
            >
              {pt.label.slice(5)}
            </text>
          );
        })}
      </svg>
      <p className="mt-2 text-xs text-slate-400">
        Haz clic en cualquier punto de la serie temporal (±28 días) para trasladar la rueda celestial y la Firma Δ a esa fecha.
      </p>
    </div>
  );
};
