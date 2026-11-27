import { useMemo, useState } from 'react';
import { Calendar, Check, Copy, Download, RotateCcw } from 'lucide-react';
import {
  ASSET_PROFILES,
  computeAmalgamState,
  computeTimeSeries,
  CONTRACT_THRESHOLD,
  EXPAND_THRESHOLD,
  type AssetClass,
} from './lib/ephemeris';
import { classifyRegime, REGIME_CATALOG } from './lib/regimes';
import { generateCanonicalDeltaSignature } from './lib/delta-signature';
import { computeTenPhaseDecision } from './lib/decision-engine';
import {
  computePredictiveProjection,
  type PredictiveHorizon,
} from './lib/predictive-window';
import { HISTORICAL_PRESETS } from './lib/presets';
import { exportDeltaPdfReport } from './lib/pdf-report';
import { CelestialMandala } from './components/CelestialMandala';
import { SignalSemaphoreCard } from './components/SignalSemaphoreCard';
import { PredictiveHorizonPanel } from './components/PredictiveHorizonPanel';
import { AprMatrixPanel } from './components/AprMatrixPanel';
import { BreathingTimelineChart } from './components/BreathingTimelineChart';
import { DecisionTenPhases } from './components/DecisionTenPhases';
import { OracleChatPanel } from './components/OracleChatPanel';
import { DeltaSignaturePanel } from './components/DeltaSignaturePanel';
import { EphemerisTables } from './components/EphemerisTables';

function toUtcInputString(date: Date): string {
  return date.toISOString().slice(0, 16);
}

const REGIME_TONE_CLASSES: Record<
  'crimson' | 'amber' | 'emerald' | 'slate' | 'cyan',
  { text: string; bar: string; border: string }
> = {
  crimson: { text: 'text-red-400', bar: 'bg-red-500', border: 'border-red-500/40' },
  amber: { text: 'text-amber-400', bar: 'bg-amber-500', border: 'border-amber-500/40' },
  emerald: { text: 'text-emerald-400', bar: 'bg-emerald-500', border: 'border-emerald-500/40' },
  slate: { text: 'text-slate-300', bar: 'bg-slate-400', border: 'border-slate-500/40' },
  cyan: { text: 'text-cyan-400', bar: 'bg-cyan-500', border: 'border-cyan-500/40' },
};

export default function App() {
  const [selectedIso, setSelectedIso] = useState<string>(() => new Date().toISOString());
  const [assetClass, setAssetClass] = useState<AssetClass>('indices');
  const [maxOrb, setMaxOrb] = useState<number>(5);
  const [selectedPlanetId, setSelectedPlanetId] = useState<string | null>(null);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [copiedQuickSig, setCopiedQuickSig] = useState(false);
  const [pauseVerified, setPauseVerified] = useState<boolean>(true);
  const [predictiveHorizon, setPredictiveHorizon] = useState<PredictiveHorizon>('30d');

  const currentDate = useMemo(() => {
    const parsed = new Date(selectedIso);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }, [selectedIso]);

  const fieldState = useMemo(
    () => computeAmalgamState(currentDate, assetClass, maxOrb),
    [currentDate, assetClass, maxOrb]
  );

  const regime = useMemo(() => classifyRegime(fieldState), [fieldState]);

  const signature = useMemo(
    () => generateCanonicalDeltaSignature(fieldState, regime),
    [fieldState, regime]
  );

  const verdict = useMemo(
    () => computeTenPhaseDecision(fieldState, regime, pauseVerified),
    [fieldState, regime, pauseVerified]
  );

  const predictiveProjection = useMemo(
    () =>
      computePredictiveProjection(
        currentDate,
        assetClass,
        maxOrb,
        predictiveHorizon,
        verdict
      ),
    [currentDate, assetClass, maxOrb, predictiveHorizon, verdict]
  );

  const timeSeries = useMemo(
    () => computeTimeSeries(currentDate, assetClass, maxOrb, 28),
    [currentDate, assetClass, maxOrb]
  );

  const activePreset = HISTORICAL_PRESETS.find((p) => p.id === activePresetId) ?? null;
  const toneStyle = REGIME_TONE_CLASSES[regime.active.tone];

  const handleApplyPreset = (presetId: string) => {
    const found = HISTORICAL_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(found.id);
    setSelectedIso(found.isoDate);
    setAssetClass(found.recommendedAsset);
  };

  const handleResetLive = () => {
    setActivePresetId(null);
    setSelectedIso(new Date().toISOString());
  };

  const handleQuickCopySignature = async () => {
    try {
      await navigator.clipboard.writeText(signature.rawText);
      setCopiedQuickSig(true);
      setTimeout(() => setCopiedQuickSig(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="min-h-screen bg-[#080b11] text-slate-100 flex flex-col">
      {/* Top Bar Contract: 3 exact zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#080b11]/95 backdrop-blur-sm border-b border-[#1e283d]">
        <div className="max-w-[1400px] mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <a
            href="#campo"
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Amalgam Δ
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
            <a
              href="#campo"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Radar Celestial
            </a>
            <a
              href="#apr"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Matriz APR
            </a>
            <a
              href="#proyecciones"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Proyecciones
            </a>
            <a
              href="#decision"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Decisión A_min
            </a>
            <a
              href="#oraculo"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Oráculo IA
            </a>
            <a
              href="#firma"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Firma Δ
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => exportDeltaPdfReport(fieldState, regime, signature, verdict)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 rounded-md hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar PDF
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-6 py-8 space-y-12">
        {/* Workspace Title & Calibration Toolbar */}
        <section id="campo" className="space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                Motor Cuantitativo de Geometría Celeste y Firma Δ
              </h1>
              <p className="mt-1.5 text-sm text-slate-400 max-w-2xl">
                Traducción de efemérides analíticas en S¹ (0°–360°) y red de aspectos mayores al espacio de estado (V, I, D) y las cinco invariantes del Manual Δ.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-400 tabular-nums">
              <span>{currentDate.toISOString().replace('T', ' ').slice(0, 19)} UTC</span>
              <span aria-hidden="true">·</span>
              <span>{ASSET_PROFILES[assetClass].reference}</span>
              <span aria-hidden="true">·</span>
              <span>Orbe ≤ {maxOrb}°</span>
            </div>
          </div>

          {/* Calibration Controls Strip */}
          <div className="bg-[#0f1420] border border-[#1e283d] rounded-lg p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              {/* UTC Date & Time */}
              <div className="md:col-span-4 space-y-1.5">
                <label
                  htmlFor="utc-datetime"
                  className="block text-xs font-medium text-slate-300"
                >
                  Fecha y Hora de Observación (UTC)
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="utc-datetime"
                      type="datetime-local"
                      value={toUtcInputString(currentDate)}
                      onChange={(e) => {
                        if (!e.target.value) return;
                        setActivePresetId(null);
                        setSelectedIso(`${e.target.value}:00Z`);
                      }}
                      className="w-full bg-[#080b11] border border-[#1e283d] focus:border-cyan-500 rounded-md pl-9 pr-3 py-2 text-xs font-mono text-slate-100 outline-none tabular-nums"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleResetLive}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#151b2a] border border-[#2c3a59] rounded-md hover:border-cyan-500/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    En Vivo
                  </button>
                </div>
              </div>

              {/* Asset Calibration */}
              <div className="md:col-span-5 space-y-1.5">
                <span className="block text-xs font-medium text-slate-300">
                  Calibración de Activo de Referencia
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#080b11] border border-[#1e283d] rounded-md">
                  {(Object.keys(ASSET_PROFILES) as AssetClass[]).map((key) => {
                    const prof = ASSET_PROFILES[key];
                    const active = assetClass === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setAssetClass(key)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap truncate cursor-pointer ${
                          active
                            ? 'bg-[#1a2438] text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                        title={prof.reference}
                      >
                        {key === 'indices'
                          ? 'Índices (S&P)'
                          : key === 'crypto'
                          ? 'Cripto (BTC)'
                          : 'Materias (Oro)'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Orb Tolerance Slider */}
              <div className="md:col-span-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="orb-slider" className="font-medium text-slate-300">
                    Orbe Máximo
                  </label>
                  <span className="font-mono text-cyan-400 tabular-nums">≤ {maxOrb.toFixed(1)}°</span>
                </div>
                <input
                  id="orb-slider"
                  type="range"
                  min={1}
                  max={8}
                  step={0.5}
                  value={maxOrb}
                  onChange={(e) => setMaxOrb(parseFloat(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>

            {/* Historical Event Presets */}
            <div className="pt-3 border-t border-[#1a2235] flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 mr-1">Eventos Históricos:</span>
              {HISTORICAL_PRESETS.map((preset) => {
                const isSelected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-500/15 border-cyan-400 text-cyan-300'
                        : 'bg-[#080b11] border-[#1e283d] text-slate-300 hover:border-[#2c3a59] hover:text-white'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                );
              })}
            </div>

            {activePreset && (
              <p className="text-xs text-slate-300 bg-[#080b11] border border-[#1e283d] rounded-md px-3 py-2">
                <span className="font-semibold text-cyan-300">{activePreset.label}:</span>{' '}
                {activePreset.historicalContext}
              </p>
            )}
          </div>

          {/* Asymmetric Split: Mandala Focal Anchor (Left) + Quantitative & Decision Panel (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Focal Anchor: Celestial Mandala */}
            <div className="lg:col-span-6 bg-[#0f1420] border border-[#1e283d] rounded-lg p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-4 mb-2">
                <h2 className="text-base font-semibold text-white">
                  Rueda del Campo (Mandala Celestial S¹)
                </h2>
                <span className="text-xs font-mono text-slate-400 tabular-nums">
                  {fieldState.planets.length} cuerpos · {fieldState.aspects.length} aspectos
                </span>
              </div>
              <CelestialMandala
                state={fieldState}
                selectedPlanetId={selectedPlanetId}
                onSelectPlanet={setSelectedPlanetId}
              />
            </div>

            {/* Right Panel: Interactive Signal Semaphore + (V, I, D) Gauges & Execution */}
            <div className="lg:col-span-6 flex flex-col gap-6">
              <SignalSemaphoreCard
                state={fieldState}
                regime={regime}
                verdict={verdict}
                projection={predictiveProjection}
                onJumpToDateIso={(iso) => {
                  setActivePresetId(null);
                  setSelectedIso(iso);
                }}
              />

              {/* Quantitative (V, I, D) + Breathing */}
              <div className="bg-[#0f1420] border border-[#1e283d] rounded-lg p-5 space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-base font-semibold text-white">
                    Tablero Cuantitativo (V, I, D) y Respiración
                  </h2>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    Coherencia {(regime.coherenceScore * 100).toFixed(0)}%
                  </span>
                </div>

                {/* V, I, D Primary Readout Grid */}
                <div className="grid grid-cols-3 gap-4">
                  {[
                    {
                      key: 'V',
                      label: 'Volatilidad (Tensión)',
                      val: fieldState.V,
                      color: fieldState.V > 0.7 ? 'bg-red-500' : fieldState.V > 0.4 ? 'bg-amber-400' : 'bg-cyan-400',
                      textColor: fieldState.V > 0.7 ? 'text-red-400' : 'text-white',
                      hint: '90°, 180° · Rx',
                    },
                    {
                      key: 'I',
                      label: 'Información (Coherencia)',
                      val: fieldState.I,
                      color: fieldState.I > 0.6 ? 'bg-emerald-400' : 'bg-cyan-400',
                      textColor: fieldState.I > 0.6 ? 'text-emerald-400' : 'text-white',
                      hint: '0°, 60°, 120°',
                    },
                    {
                      key: 'D',
                      label: 'Diversidad (Dispersión)',
                      val: fieldState.D,
                      color: 'bg-amber-400',
                      textColor: 'text-white',
                      hint: 'Entropía S¹',
                    },
                  ].map((metric) => (
                    <div
                      key={metric.key}
                      className="bg-[#080b11] border border-[#1e283d] rounded-md p-3.5"
                    >
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs font-mono font-semibold text-slate-400">
                          {metric.key}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {metric.hint}
                        </span>
                      </div>
                      <div className={`mt-1 text-2xl font-mono font-bold tabular-nums ${metric.textColor}`}>
                        {metric.val.toFixed(3)}
                      </div>
                      <div className="mt-2.5 h-1.5 w-full bg-[#151b2a] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${metric.color}`}
                          style={{ width: `${Math.round(metric.val * 100)}%` }}
                        />
                      </div>
                      <div className="mt-1.5 text-[11px] text-slate-400 truncate">
                        {metric.label}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Breathing Bar: ΔP = φe - φc */}
                <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-200">
                      Respiración del Mercado (ΔP = φe − φc)
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        fieldState.deltaP >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {fieldState.deltaP >= 0 ? '+' : ''}
                      {fieldState.deltaP.toFixed(3)} · {regime.breathingLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                    <div>
                      <div className="flex justify-between text-slate-400 mb-1">
                        <span>φe (EXPAND ≥ {EXPAND_THRESHOLD})</span>
                        <span className={fieldState.expandActive ? 'text-emerald-400' : 'text-slate-300'}>
                          {fieldState.phiE.toFixed(3)}
                        </span>
                      </div>
                      <div className="relative h-1.5 bg-[#151b2a] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-400 rounded-full"
                          style={{ width: `${Math.round(fieldState.phiE * 100)}%` }}
                        />
                        <div
                          className="absolute top-0 bottom-0 w-0.5 bg-slate-200/70"
                          style={{ left: `${EXPAND_THRESHOLD * 100}%` }}
                          title={`Umbral EXPAND ${EXPAND_THRESHOLD}`}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-slate-400 mb-1">
                        <span>φc (CONTRACT ≥ {CONTRACT_THRESHOLD})</span>
                        <span className={fieldState.contractCritical ? 'text-red-400 font-semibold' : 'text-red-400'}>
                          {fieldState.phiC.toFixed(3)}
                        </span>
                      </div>
                      <div className="relative h-1.5 bg-[#151b2a] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-red-400 rounded-full"
                          style={{ width: `${Math.round(fieldState.phiC * 100)}%` }}
                        />
                        <div
                          className="absolute top-0 bottom-0 w-0.5 bg-slate-200/70"
                          style={{ left: `${CONTRACT_THRESHOLD * 100}%` }}
                          title={`Umbral CONTRACT ${CONTRACT_THRESHOLD}`}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Trader Execution Console (A_min) */}
              <div className={`bg-[#0f1420] border ${toneStyle.border} rounded-lg p-5 flex-1 flex flex-col justify-between space-y-4`}>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono text-slate-400">
                        Consola de Ejecución · {regime.active.conditionLabel}
                      </div>
                      <h2 className={`text-xl font-bold mt-0.5 ${toneStyle.text}`}>
                        {regime.active.name}
                      </h2>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-mono text-slate-400">Orden A_min</div>
                      <div className="text-sm font-mono font-bold text-white mt-0.5 tabular-nums">
                        {verdict.orderType} · {verdict.exposurePercent}%
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 text-sm text-slate-300 leading-relaxed">
                    <p>
                      <span className="font-semibold text-slate-100">Diagnóstico: </span>
                      {regime.active.diagnosis}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-100">Acción Mínima: </span>
                      {regime.active.action}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 text-xs font-mono">
                    <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-2.5">
                      <div className="text-slate-400">Polaridad [N ↔ D]</div>
                      <div className="text-slate-100 mt-0.5 tabular-nums">
                        {regime.polarityCode} · {regime.polarityLabel.split('(')[0].trim()}
                      </div>
                    </div>
                    <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-2.5">
                      <div className="text-slate-400">Invalidación θ = arcsin(√τ)</div>
                      <div className="text-amber-300 mt-0.5 tabular-nums">
                        {verdict.invalidationAngleDeg.toFixed(1)}° · Stop ±{verdict.stopDistancePct}%
                      </div>
                    </div>
                    <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-2.5">
                      <div className="text-slate-400">Decisión A_min</div>
                      <div className="text-cyan-300 mt-0.5 truncate" title={verdict.aminResolutionName}>
                        {verdict.aminResolutionName}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick Canonical Signature Action Bar */}
                <div className="pt-3 border-t border-[#1e283d] flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-mono text-slate-400 tabular-nums">
                    Linter Δ: {signature.passedCount}/{signature.totalCount} invariantes validadas
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href="#firma"
                      className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#151b2a] border border-[#2c3a59] rounded-md hover:border-cyan-500/60 transition-colors whitespace-nowrap shrink-0"
                    >
                      Inspeccionar Firma Δ
                    </a>
                    <button
                      type="button"
                      onClick={handleQuickCopySignature}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-950 bg-cyan-400 rounded-md hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedQuickSig ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedQuickSig ? 'Copiada' : 'Copiar Firma'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* APR v2 Tensor Matrix & Gram Spectral Memory */}
        <section id="apr" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-white">
              Álgebra de Planos Relacionales (APR v2) en Espacio Proyectivo H
            </h2>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              τ_APR = {fieldState.apr.meanTau.toFixed(3)} · ρ(t, t−1) = {fieldState.apr.rhoMemory.toFixed(3)} · PR = {fieldState.apr.participationRatio.toFixed(2)}
            </span>
          </div>
          <AprMatrixPanel state={fieldState} />
        </section>

        {/* 4-Quadrant Market Regime Matrix */}
        <section id="regimenes" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-white">
              Resoluciones de Decisión (Tensión τ, Firma Δ y Mínima Acción A_min)
            </h2>
            <span className="text-xs font-mono text-slate-400">
              {regime.isExactThresholdMatch
                ? `Cuadrante exacto: ${REGIME_CATALOG[regime.nearestQuadrant].name}`
                : `Proximidad vectorial: ${REGIME_CATALOG[regime.nearestQuadrant].name}`}
            </span>
          </div>

          <div className="bg-[#0f1420] border border-[#1e283d] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#121826] text-slate-400 border-b border-[#1e283d] font-mono text-xs">
                    <th className="py-3 px-4 font-medium">Régimen</th>
                    <th className="py-3 px-4 font-medium">Tensión τ y Respiración</th>
                    <th className="py-3 px-4 font-medium">Firma Dominante</th>
                    <th className="py-3 px-4 font-medium">Decisión (A_min)</th>
                    <th className="py-3 px-4 font-medium">Ejecución en Mercado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1a2235]">
                  {(Object.keys(REGIME_CATALOG) as Array<keyof typeof REGIME_CATALOG>).map((key) => {
                    const item = REGIME_CATALOG[key];
                    const isActive =
                      regime.active.id === item.id ||
                      (regime.active.id === 'transition' && regime.nearestQuadrant === item.id);
                    const tone = REGIME_TONE_CLASSES[item.tone];
                    return (
                      <tr
                        key={item.id}
                        className={isActive ? 'bg-[#162033]' : 'hover:bg-[#121928]'}
                      >
                        <td className="py-3.5 px-4 font-semibold whitespace-nowrap">
                          <div className={tone.text}>{item.name}</div>
                          {isActive && (
                            <div className="text-[11px] font-mono text-cyan-300 mt-0.5">
                              {regime.active.id === 'transition' ? 'Atractor más cercano' : 'Estado actual'}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-300 tabular-nums">
                          {item.conditionLabel}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-200 whitespace-nowrap">
                          {item.dominantSignature}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-cyan-300 whitespace-nowrap">
                          {item.aminDecision}
                        </td>
                        <td className="py-3.5 px-4 text-slate-200 leading-relaxed">
                          {item.action}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Future Predictive Window (24h, 7d, 30d) & Quantitative Decision Matrix */}
        <section id="proyecciones" className="space-y-4">
          <PredictiveHorizonPanel
            horizon={predictiveHorizon}
            onChangeHorizon={setPredictiveHorizon}
            projection={predictiveProjection}
            activeSignal={verdict.actionSignal}
            invalidationTau={verdict.invalidationTau}
            onSelectDateIso={(iso) => {
              setActivePresetId(null);
              setSelectedIso(iso);
            }}
          />
        </section>

        {/* 10-Phase A_min Decision Algorithm */}
        <section id="decision" className="space-y-4">
          <DecisionTenPhases
            verdict={verdict}
            pauseVerified={pauseVerified}
            onTogglePause={() => setPauseVerified((prev) => !prev)}
          />
        </section>

        {/* AI Field & Possibilities Oracle (Coherence Generation Algorithm) */}
        <section id="oraculo" className="space-y-4">
          <OracleChatPanel
            state={fieldState}
            regime={regime}
            signature={signature}
            verdict={verdict}
            projection={predictiveProjection}
          />
        </section>

        {/* Backtesting & Breathing Time-Series */}
        <section id="backtesting" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-white">
              Línea de Tiempo, Respiración del Mercado y Backtesting (±28 días)
            </h2>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              Amalgama √(V·I) + ∇ = {fieldState.amalgama.toFixed(3)} · Curvatura ∇ = {fieldState.curvature.toFixed(3)}
            </span>
          </div>

          <div className="bg-[#0f1420] border border-[#1e283d] rounded-lg p-5">
            <BreathingTimelineChart
              series={timeSeries}
              currentIso={fieldState.timestamp}
              onSelectDateIso={(iso) => {
                setActivePresetId(null);
                setSelectedIso(iso);
              }}
            />
          </div>
        </section>

        {/* Canonical Delta Signature & Linter */}
        <section id="firma" className="space-y-4">
          <h2 className="text-lg font-semibold text-white">
            Generación y Verificación de la Firma Δ Canónica
          </h2>
          <DeltaSignaturePanel state={fieldState} signature={signature} />
        </section>

        {/* Ephemeris & Aspect Tables */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-white">
            Efemérides y Red de Aspectos Activos
          </h2>
          <EphemerisTables
            state={fieldState}
            selectedPlanetId={selectedPlanetId}
            onSelectPlanet={setSelectedPlanetId}
          />
        </section>
      </main>

      <footer className="border-t border-[#1e283d] bg-[#080b11] py-5 px-6">
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Amalgam Market & Delta Financial Engine · Formalismo Manual Δ (2026.9.2)</span>
          <a
            href="/assets/aistudio/manual_delta__3__e28ee7ac.html"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-400 hover:text-cyan-300 transition-colors"
          >
            Consultar Manual Δ Completo
          </a>
        </div>
      </footer>
    </div>
  );
}
