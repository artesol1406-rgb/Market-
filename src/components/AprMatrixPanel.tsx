import React, { useState } from 'react';
import type { AmalgamFieldState } from '../lib/ephemeris';

interface AprMatrixPanelProps {
  state: AmalgamFieldState;
}

function tauColorStyle(tau: number, isDiag: boolean): string {
  if (isDiag) return 'rgba(15, 23, 42, 0.9)';
  if (tau >= 0.7) {
    // High dissonance -> crimson
    const alpha = 0.25 + (tau - 0.7) * 2.1;
    return `rgba(239, 68, 68, ${Math.min(0.85, alpha).toFixed(2)})`;
  }
  if (tau <= 0.35) {
    // Isometric alignment -> gold
    const alpha = 0.22 + (0.35 - tau) * 1.6;
    return `rgba(245, 158, 11, ${Math.min(0.75, alpha).toFixed(2)})`;
  }
  // Intermediate oscillation -> cyan
  return 'rgba(6, 182, 212, 0.28)';
}

export const AprMatrixPanel: React.FC<AprMatrixPanelProps> = ({ state }) => {
  const [hoveredCell, setHoveredCell] = useState<{ i: number; j: number } | null>(null);
  const { apr, planets } = state;

  const maxEig = Math.max(0.01, ...apr.eigenvalues);
  const activeCell = hoveredCell
    ? {
        p1: planets[hoveredCell.i],
        p2: planets[hoveredCell.j],
        tau: apr.tauMatrix[hoveredCell.i][hoveredCell.j],
        theta: apr.thetaMatrixDeg[hoveredCell.i][hoveredCell.j],
        gram: apr.gramMatrix[hoveredCell.i][hoveredCell.j],
      }
    : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: 10x10 Directional Tension Heatmap tau_ij */}
      <div className="lg:col-span-7 bg-[#0f1420] border border-[#1e283d] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-white">
              Matriz de Tensiones APR (τ_ij = sin² θ_ij)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Pérdida de proyección entre subespacios planetarios V_i y V_j en el espacio de Hilbert H.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-mono text-slate-300">
            <span className="text-amber-400">■ τ → 0 (Isométrico)</span>
            <span className="text-cyan-400">■ 0.35–0.70</span>
            <span className="text-red-400">■ τ → 1 (ker P_j)</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-center font-mono text-[11px] tabular-nums select-none">
            <thead>
              <tr>
                <th className="p-1 text-slate-500 text-left">P_i \ P_j</th>
                {planets.map((p) => (
                  <th key={`col-${p.id}`} className="p-1 text-slate-300 font-semibold" title={p.name}>
                    {p.glyph}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {planets.map((rowPlanet, i) => (
                <tr key={`row-${rowPlanet.id}`}>
                  <td className="p-1 text-left text-slate-300 font-semibold whitespace-nowrap">
                    <span className="mr-1">{rowPlanet.glyph}</span>
                    <span className="hidden sm:inline text-[10px] text-slate-400">
                      {rowPlanet.name.slice(0, 3)}
                    </span>
                  </td>
                  {planets.map((colPlanet, j) => {
                    const tau = apr.tauMatrix[i][j];
                    const isDiag = i === j;
                    const isHovered = hoveredCell?.i === i && hoveredCell?.j === j;
                    return (
                      <td
                        key={`${rowPlanet.id}-${colPlanet.id}`}
                        onMouseEnter={() => setHoveredCell({ i, j })}
                        onMouseLeave={() => setHoveredCell(null)}
                        style={{ backgroundColor: tauColorStyle(tau, isDiag) }}
                        className={`p-1.5 border border-[#080b11] cursor-crosshair transition-colors ${
                          isDiag
                            ? 'text-slate-600'
                            : isHovered
                            ? 'text-white ring-1 ring-white'
                            : 'text-slate-100'
                        }`}
                      >
                        {isDiag ? '—' : tau.toFixed(2)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Cell Probe */}
        <div className="px-3 py-2 bg-[#080b11] border border-[#1e283d] rounded-md text-xs font-mono text-slate-300 tabular-nums min-h-[36px] flex items-center justify-between gap-2">
          {activeCell ? (
            <>
              <span>
                {activeCell.p1.glyph} {activeCell.p1.name} → {activeCell.p2.glyph} {activeCell.p2.name}
              </span>
              <span className="text-slate-200">
                τ = {activeCell.tau.toFixed(4)} · θ = {activeCell.theta.toFixed(1)}° · G = {activeCell.gram.toFixed(3)}
              </span>
            </>
          ) : (
            <span className="text-slate-400">
              Pasa el cursor sobre cualquier celda para inspeccionar τ_ij, el ángulo θ_ij y el producto interno G_ab.
            </span>
          )}
        </div>
      </div>

      {/* Right: Gram Spectral Distribution & Frobenius Resonance Memory rho */}
      <div className="lg:col-span-5 bg-[#0f1420] border border-[#1e283d] rounded-lg p-5 space-y-5">
        <div>
          <h3 className="text-base font-semibold text-white">
            Matriz de Gram G(t) y Memoria de Resonancia ρ
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Descomposición espectral de G_ab = ⟨X_a, X_b⟩ y tasa de variación Frobenius respecto a t − 24h.
          </p>
        </div>

        {/* Key Tensor Metrics */}
        <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
          <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-3">
            <div className="text-slate-400">Memoria ρ(t, t−1)</div>
            <div className="text-lg font-bold text-cyan-300 mt-1">{apr.rhoMemory.toFixed(4)}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {apr.rhoMemory < 0.08 ? 'Régimen persistente' : 'Transición de estructura'}
            </div>
          </div>

          <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-3">
            <div className="text-slate-400">Rango Participación (PR)</div>
            <div className="text-lg font-bold text-white mt-1">{apr.participationRatio.toFixed(2)}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              I_spec = {apr.spectralInfo.toFixed(2)} · D_spec = {apr.spectralDiversity.toFixed(2)}
            </div>
          </div>

          <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-3">
            <div className="text-slate-400">Tensión Proyectiva τ_APR</div>
            <div className="text-lg font-bold text-amber-300 mt-1">{apr.meanTau.toFixed(4)}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Media ponderada sin²θ</div>
          </div>

          <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-3">
            <div className="text-slate-400">Ángulo Invalidación θ</div>
            <div className="text-lg font-bold text-slate-100 mt-1">
              {apr.invalidationAngleDeg.toFixed(2)}°
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">θ = arcsin(√τ)</div>
          </div>
        </div>

        {/* Eigenvalue Spectrum Bars */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span>Autovalores de G(t) (λ₁ … λ₆)</span>
            <span>Modos dominantes</span>
          </div>
          <div className="space-y-1.5 bg-[#080b11] border border-[#1e283d] rounded-md p-3">
            {apr.eigenvalues.slice(0, 6).map((lam, idx) => (
              <div key={`eig-${idx}`} className="flex items-center gap-2.5 text-xs font-mono tabular-nums">
                <span className="w-7 text-slate-400">λ{idx + 1}</span>
                <div className="flex-1 h-2 bg-[#151b2a] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-cyan-400 rounded-full transition-all duration-200"
                    style={{ width: `${Math.round((lam / maxEig) * 100)}%` }}
                  />
                </div>
                <span className="w-12 text-right text-slate-200">{lam.toFixed(3)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
