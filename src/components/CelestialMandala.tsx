import React, { useMemo, useState } from 'react';
import type { AmalgamFieldState, PlanetaryAspect, PlanetPosition } from '../lib/ephemeris';

interface CelestialMandalaProps {
  state: AmalgamFieldState;
  selectedPlanetId: string | null;
  onSelectPlanet: (id: string | null) => void;
}

const ZODIAC_GLYPHS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];

function degToRad(deg: number): number {
  // 0 deg at 9 o'clock (180 deg SVG) advancing counterclockwise
  return ((180 - deg) * Math.PI) / 180;
}

function polarToXY(cx: number, cy: number, radius: number, deg: number) {
  const rad = degToRad(deg);
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

export const CelestialMandala: React.FC<CelestialMandalaProps> = ({
  state,
  selectedPlanetId,
  onSelectPlanet,
}) => {
  const [hoveredAspect, setHoveredAspect] = useState<PlanetaryAspect | null>(null);
  const [hoveredPlanet, setHoveredPlanet] = useState<PlanetPosition | null>(null);

  const cx = 260;
  const cy = 260;
  const outerR = 232;
  const signInnerR = 204;
  const planetTrackR = 176;
  const chordR = 148;

  // Separate overlapping planetary glyphs slightly along radial/tangential offsets
  const positionedPlanets = useMemo(() => {
    const sorted = [...state.planets].sort((a, b) => a.longitude - b.longitude);
    const items: Array<PlanetPosition & { displayLon: number; displayR: number }> = [];

    for (let i = 0; i < sorted.length; i++) {
      const curr = sorted[i];
      let radialOffset = 0;
      let angularOffset = 0;

      for (let j = 0; j < items.length; j++) {
        const prev = items[j];
        let diff = Math.abs(curr.longitude - prev.longitude);
        if (diff > 180) diff = 360 - diff;
        if (diff < 8) {
          radialOffset = radialOffset === 0 ? -18 : radialOffset === -18 ? 14 : -32;
          angularOffset = diff < 3 ? (i % 2 === 0 ? 3.2 : -3.2) : 0;
        }
      }

      items.push({
        ...curr,
        displayLon: curr.longitude + angularOffset,
        displayR: planetTrackR + radialOffset,
      });
    }
    return items;
  }, [state.planets]);

  const activePlanet = hoveredPlanet ?? state.planets.find((p) => p.id === selectedPlanetId) ?? null;

  return (
    <div className="relative flex flex-col items-center justify-center w-full">
      <svg
        viewBox="0 0 520 520"
        className="w-full max-w-[540px] h-auto select-none cursor-crosshair"
        role="img"
        aria-label="Rueda del Campo Celestial S¹ con posiciones planetarias y red de aspectos"
      >
        <defs>
          <radialGradient id="mandalaCoreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0f172a" stopOpacity="0.95" />
            <stop offset="75%" stopColor="#0a0f1c" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#080b11" stopOpacity="1" />
          </radialGradient>
        </defs>

        {/* Background disk */}
        <circle cx={cx} cy={cy} r={outerR} fill="url(#mandalaCoreGlow)" stroke="#1e283d" strokeWidth="1.2" />

        {/* Concentric reference rings */}
        <circle cx={cx} cy={cy} r={signInnerR} fill="none" stroke="#1e283d" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={planetTrackR} fill="none" stroke="#162033" strokeWidth="1" strokeDasharray="3 4" />
        <circle cx={cx} cy={cy} r={chordR} fill="none" stroke="#1e283d" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={44} fill="none" stroke="#172034" strokeWidth="1" />

        {/* Crosshair cardinal axes */}
        {[0, 90, 180, 270].map((deg) => {
          const p1 = polarToXY(cx, cy, 44, deg);
          const p2 = polarToXY(cx, cy, chordR, deg);
          return (
            <line
              key={`axis-${deg}`}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke="#141d2e"
              strokeWidth="1"
            />
          );
        })}

        {/* 30-deg zodiacal sectors + 5-deg precision ticks */}
        {Array.from({ length: 72 }, (_, idx) => {
          const deg = idx * 5;
          const isSignBoundary = deg % 30 === 0;
          const inner = isSignBoundary ? signInnerR : outerR - 6;
          const p1 = polarToXY(cx, cy, inner, deg);
          const p2 = polarToXY(cx, cy, outerR, deg);
          return (
            <line
              key={`tick-${deg}`}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={isSignBoundary ? '#2c3a59' : '#1b2438'}
              strokeWidth={isSignBoundary ? 1.2 : 0.8}
            />
          );
        })}

        {/* Zodiac Sign Glyphs & Degree Labels */}
        {ZODIAC_GLYPHS.map((glyph, idx) => {
          const midDeg = idx * 30 + 15;
          const pos = polarToXY(cx, cy, (outerR + signInnerR) / 2, midDeg);
          const boundaryPos = polarToXY(cx, cy, outerR + 12, idx * 30);
          return (
            <g key={`sign-${idx}`}>
              <text
                x={pos.x}
                y={pos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#64748b"
                fontSize="12"
                fontFamily="IBM Plex Mono, monospace"
              >
                {glyph}
              </text>
              {idx % 3 === 0 && (
                <text
                  x={boundaryPos.x}
                  y={boundaryPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#475569"
                  fontSize="9"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {idx * 30}°
                </text>
              )}
            </g>
          );
        })}

        {/* Aspect Chords */}
        {state.aspects.map((asp) => {
          const p1 = polarToXY(cx, cy, chordR, asp.p1.longitude);
          const p2 = polarToXY(cx, cy, chordR, asp.p2.longitude);
          const isTension = asp.category === 'tension';
          const isHighlighted =
            hoveredAspect?.id === asp.id ||
            (activePlanet && (asp.p1.id === activePlanet.id || asp.p2.id === activePlanet.id));
          const isDimmed = activePlanet !== null && !isHighlighted;

          const baseColor =
            asp.tauIJ >= 0.65 || isTension
              ? '#ef4444'
              : asp.tauIJ <= 0.38
              ? '#f59e0b'
              : '#06b6d4';

          const strokeWidth = 0.8 + asp.tightness * 2.4 + (isHighlighted ? 0.9 : 0);
          const opacity = isDimmed ? 0.14 : 0.35 + asp.tightness * 0.65;

          return (
            <line
              key={asp.id}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={baseColor}
              strokeWidth={strokeWidth}
              strokeOpacity={opacity}
              strokeDasharray={asp.type === 'sextile' ? '4 3' : undefined}
              onMouseEnter={() => setHoveredAspect(asp)}
              onMouseLeave={() => setHoveredAspect(null)}
              className="transition-opacity duration-150 cursor-pointer"
            />
          );
        })}

        {/* Radial projection markers & Planetary Nodes */}
        {positionedPlanets.map((planet) => {
          const exactChord = polarToXY(cx, cy, chordR, planet.longitude);
          const exactTick = polarToXY(cx, cy, signInnerR, planet.longitude);
          const nodePos = polarToXY(cx, cy, planet.displayR, planet.displayLon);
          const isSelected = activePlanet?.id === planet.id;
          const isFast = planet.poleRole === 'N';

          return (
            <g
              key={planet.id}
              onMouseEnter={() => setHoveredPlanet(planet)}
              onMouseLeave={() => setHoveredPlanet(null)}
              onClick={() => onSelectPlanet(selectedPlanetId === planet.id ? null : planet.id)}
              className="cursor-pointer"
            >
              {/* Exact longitude tick on inner rim */}
              <line
                x1={exactChord.x}
                y1={exactChord.y}
                x2={exactTick.x}
                y2={exactTick.y}
                stroke={isSelected ? '#22d3ee' : '#1e293b'}
                strokeWidth={isSelected ? 1.4 : 0.7}
              />
              <circle cx={exactChord.x} cy={exactChord.y} r={isSelected ? 3.5 : 2.2} fill={isFast ? '#f59e0b' : '#22d3ee'} />

              {/* Planet glyph badge */}
              <circle
                cx={nodePos.x}
                cy={nodePos.y}
                r={13}
                fill={isSelected ? '#162238' : '#0f1420'}
                stroke={isSelected ? '#06b6d4' : isFast ? '#f59e0b80' : '#38bdf880'}
                strokeWidth={isSelected ? 1.8 : 1.1}
              />
              <text
                x={nodePos.x}
                y={nodePos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill={isSelected ? '#ffffff' : isFast ? '#fbbf24' : '#67e8f9'}
                fontSize="13"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
              >
                {planet.glyph}
              </text>
              {planet.retrograde && (
                <text
                  x={nodePos.x + 11}
                  y={nodePos.y - 9}
                  fill="#f87171"
                  fontSize="8"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="700"
                >
                  R
                </text>
              )}
            </g>
          );
        })}

        {/* Center Readout */}
        <circle cx={cx} cy={cy} r={43} fill="#080b11" stroke="#1e283d" strokeWidth="1" />
        <text
          x={cx}
          y={cy - 10}
          textAnchor="middle"
          fill="#94a3b8"
          fontSize="9"
          fontFamily="IBM Plex Mono, monospace"
        >
          AMALGAMA
        </text>
        <text
          x={cx}
          y={cy + 6}
          textAnchor="middle"
          fill="#06b6d4"
          fontSize="16"
          fontWeight="700"
          fontFamily="IBM Plex Mono, monospace"
        >
          {state.amalgama.toFixed(2)}
        </text>
        <text
          x={cx}
          y={cy + 21}
          textAnchor="middle"
          fill="#64748b"
          fontSize="9"
          fontFamily="IBM Plex Mono, monospace"
        >
          {state.aspects.length} asp.
        </text>
      </svg>

      {/* Interactive Probe Telemetry Bar */}
      <div className="w-full mt-3 px-3 py-2.5 bg-[#0a0f18] border border-[#1e283d] rounded-md flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums min-h-[42px]">
        {hoveredAspect ? (
          <div className="flex flex-wrap items-center gap-2.5 text-slate-200">
            <span className={hoveredAspect.category === 'tension' ? 'text-red-400 font-semibold' : 'text-amber-300 font-semibold'}>
              {hoveredAspect.p1.glyph} {hoveredAspect.p1.name} {hoveredAspect.symbol} {hoveredAspect.p2.glyph} {hoveredAspect.p2.name}
            </span>
            <span className="text-slate-500">·</span>
            <span>{hoveredAspect.name} ({hoveredAspect.exactAngle}°)</span>
            <span className="text-slate-500">·</span>
            <span>Orbe {hoveredAspect.orb.toFixed(2)}°</span>
            <span className="text-slate-500">·</span>
            <span className="text-cyan-300">
              τ_ij = {hoveredAspect.tauIJ.toFixed(2)} (θ = {hoveredAspect.thetaIJ.toFixed(1)}°)
            </span>
          </div>
        ) : activePlanet ? (
          <div className="flex items-center gap-3 text-slate-200">
            <span className={activePlanet.poleRole === 'N' ? 'text-amber-400 font-semibold' : 'text-cyan-400 font-semibold'}>
              {activePlanet.glyph} {activePlanet.name} [Polo {activePlanet.poleRole}]
            </span>
            <span className="text-slate-500">·</span>
            <span>{activePlanet.longitude.toFixed(2)}° ({activePlanet.sign} {activePlanet.degreeInSign.toFixed(1)}°)</span>
            <span className="text-slate-500">·</span>
            <span>Vel: {activePlanet.speed >= 0 ? '+' : ''}{activePlanet.speed.toFixed(3)}°/d</span>
            {activePlanet.retrograde && (
              <>
                <span className="text-slate-500">·</span>
                <span className="text-red-400">Retrógrado</span>
              </>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between w-full text-slate-400">
            <span>Pasa el cursor o haz clic en un planeta o cuerda para inspeccionar su coordenada en S¹.</span>
            <span className="flex items-center gap-3 shrink-0">
              <span className="text-red-400">― τ → 1 (90°, 180°)</span>
              <span className="text-amber-400">― τ → 0 (0°, 120°)</span>
              <span className="text-cyan-400">― Intermedio</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
