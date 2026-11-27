import React, { useState } from 'react';
import type { AmalgamFieldState } from '../lib/ephemeris';

interface EphemerisTablesProps {
  state: AmalgamFieldState;
  selectedPlanetId: string | null;
  onSelectPlanet: (id: string | null) => void;
}

export const EphemerisTables: React.FC<EphemerisTablesProps> = ({
  state,
  selectedPlanetId,
  onSelectPlanet,
}) => {
  const [aspectFilter, setAspectFilter] = useState<'all' | 'tension' | 'harmony'>('all');

  const filteredAspects = state.aspects.filter((asp) => {
    if (aspectFilter === 'all') return true;
    return asp.category === aspectFilter;
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: 10 Planets Table */}
      <div className="lg:col-span-6 bg-[#0f1420] border border-[#1e283d] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1e283d] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">
            Posiciones Planetarias en S¹ (0°–360°)
          </h3>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            {state.retrogradeCount} retrógrados
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#121826] text-slate-400 border-b border-[#1e283d] font-mono">
                <th className="py-2.5 px-3 font-medium">Cuerpo</th>
                <th className="py-2.5 px-3 font-medium">Polo</th>
                <th className="py-2.5 px-3 font-medium text-right">Longitud</th>
                <th className="py-2.5 px-3 font-medium">Signo</th>
                <th className="py-2.5 px-3 font-medium text-right">Vel. (°/d)</th>
                <th className="py-2.5 px-3 font-medium text-right">Peso</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1a2235] tabular-nums">
              {state.planets.map((p) => {
                const isSelected = selectedPlanetId === p.id;
                return (
                  <tr
                    key={p.id}
                    onClick={() => onSelectPlanet(isSelected ? null : p.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-cyan-950/35' : 'hover:bg-[#151c2c]'
                    }`}
                  >
                    <td className="py-2 px-3 font-medium text-slate-100 whitespace-nowrap">
                      <span className="font-mono mr-1.5 text-slate-300">{p.glyph}</span>
                      {p.name}
                    </td>
                    <td className="py-2 px-3 font-mono">
                      <span className={p.poleRole === 'N' ? 'text-amber-400' : 'text-cyan-400'}>
                        [{p.poleRole}]
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono text-right text-slate-200">
                      {p.longitude.toFixed(2)}°
                    </td>
                    <td className="py-2 px-3 text-slate-300 whitespace-nowrap">
                      <span className="font-mono mr-1 text-slate-400">{p.signGlyph}</span>
                      {p.sign} {p.degreeInSign.toFixed(1)}°
                    </td>
                    <td
                      className={`py-2 px-3 font-mono text-right ${
                        p.retrograde ? 'text-red-400' : 'text-slate-300'
                      }`}
                    >
                      {p.speed >= 0 ? '+' : ''}
                      {p.speed.toFixed(3)} {p.retrograde ? 'Rx' : ''}
                    </td>
                    <td className="py-2 px-3 font-mono text-right text-slate-400">
                      {p.weight.toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right: Major Aspect Network Table */}
      <div className="lg:col-span-6 bg-[#0f1420] border border-[#1e283d] rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[#1e283d] flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">
            Red de Aspectos Mayores (≤ {state.maxOrb}°)
          </h3>

          <div className="flex items-center gap-1 p-0.5 bg-[#080b11] border border-[#1e283d] rounded-md">
            {(
              [
                { id: 'all', label: `Todos (${state.aspects.length})` },
                {
                  id: 'tension',
                  label: `Tensión (${state.aspects.filter((a) => a.category === 'tension').length})`,
                },
                {
                  id: 'harmony',
                  label: `Armonía (${state.aspects.filter((a) => a.category === 'harmony').length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAspectFilter(tab.id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  aspectFilter === tab.id
                    ? 'bg-[#1a2438] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
          {filteredAspects.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              No hay aspectos activos en esta categoría para el orbe configurado ({state.maxOrb}°).
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#121826] text-slate-400 border-b border-[#1e283d] font-mono">
                  <th className="py-2.5 px-3 font-medium">Par Planetario</th>
                  <th className="py-2.5 px-3 font-medium">Aspecto</th>
                  <th className="py-2.5 px-3 font-medium">Contribución</th>
                  <th className="py-2.5 px-3 font-medium text-right">Orbe</th>
                  <th className="py-2.5 px-3 font-medium text-right">Exactitud</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1a2235] tabular-nums">
                {filteredAspects.map((asp) => (
                  <tr
                    key={asp.id}
                    onClick={() => onSelectPlanet(asp.p1.id)}
                    className="hover:bg-[#151c2c] cursor-pointer transition-colors"
                  >
                    <td className="py-2 px-3 font-medium text-slate-100 whitespace-nowrap">
                      <span className="font-mono text-slate-400 mr-1">{asp.p1.glyph}</span>
                      {asp.p1.name}
                      <span className="text-slate-500 mx-1.5">·</span>
                      <span className="font-mono text-slate-400 mr-1">{asp.p2.glyph}</span>
                      {asp.p2.name}
                    </td>
                    <td className="py-2 px-3 text-slate-300 whitespace-nowrap font-mono">
                      {asp.symbol} {asp.name} ({asp.exactAngle}°)
                    </td>
                    <td className="py-2 px-3 font-mono whitespace-nowrap">
                      <span
                        className={
                          asp.category === 'tension' ? 'text-red-400' : 'text-emerald-400'
                        }
                      >
                        {asp.category === 'tension' ? 'Tensión → V' : 'Información → I'}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono text-right text-slate-300">
                      {asp.orb.toFixed(2)}°
                    </td>
                    <td className="py-2 px-3 font-mono text-right text-slate-200">
                      {(asp.tightness * 100).toFixed(0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
