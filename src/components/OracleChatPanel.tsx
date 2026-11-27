import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Send,
  AlertCircle,
  Trash2,
  Copy,
  Check,
  MessageSquare,
  Briefcase,
  Package,
  Coins,
} from 'lucide-react';
import { ASSET_PROFILES, type AmalgamFieldState } from '../lib/ephemeris';
import type { RegimeClassification } from '../lib/regimes';
import type { GeneratedDeltaSignature } from '../lib/delta-signature';
import type { AminVerdict } from '../lib/decision-engine';
import type { PredictiveProjection } from '../lib/predictive-window';
import {
  evaluateCoherenceGate,
  type OracleGateEvaluation,
  type OracleModeOverride,
} from '../lib/oracle-gate';

export type ProposalCategory = 'CAPITAL' | 'BIENES' | 'SERVICIOS';
type ComposerMode = 'CHAT' | ProposalCategory;

export interface ProposalDraft {
  category: ProposalCategory;
  title: string;
  amount: string;
  currency: string;
  horizon: string;
  objective: string;
}

interface ProposalEvaluation {
  presente: boolean;
  categoria: string;
  veredictoPropuesta: 'APROBAR' | 'AJUSTAR' | 'POSPONER (PAUSA Ξ)';
  analisisViabilidad: string;
  estructuraRecomendada: string;
}

interface OracleChatPanelProps {
  state: AmalgamFieldState;
  regime: RegimeClassification;
  signature: GeneratedDeltaSignature;
  verdict: AminVerdict;
  projection: PredictiveProjection;
}

interface ChatMessageEntry {
  id: string;
  timestamp: string;
  userText: string;
  proposal: ProposalDraft | null;
  gate: OracleGateEvaluation;
  respuestaConversacional: string;
  evaluacionPropuesta: ProposalEvaluation;
  senalVigente: 'COMPRAR' | 'VENDER' | 'PAUSAR (Ξ)';
  veredictoTitulo: string;
  ventanaEntrada: string;
  objetivoSalida: string;
  nivelInvalidacion: string;
  tamanoPosicion: string;
  diagnosticoCampo: string;
  posibilidadEmergente: string;
  isomorfismo: string;
  minimaAccion: string;
  resonanciaRho: number;
  retainedInSilence: boolean;
}

const QUICK_ACTIONS: Array<{
  label: string;
  prompt: string;
  mode: ComposerMode;
  presetProposal?: Omit<ProposalDraft, 'category'>;
}> = [
  {
    label: 'Conversar sobre oportunidades y riesgos hoy',
    prompt:
      'Hablemos del campo de hoy: ¿cómo interpretas las tensiones actuales y qué decisiones prácticas tomarías?',
    mode: 'CHAT',
  },
  {
    label: 'Propuesta de Capital ($10,000 USD)',
    prompt:
      'Evalúa esta propuesta de capital y dime en qué tramos o fechas conviene ejecutarla.',
    mode: 'CAPITAL',
    presetProposal: {
      title: 'Asignación escalonada de liquidez y cobertura en tramos',
      amount: '10000',
      currency: 'USD',
      horizon: 'Mediano plazo (30 días)',
      objective: 'Preservación asimétrica y crecimiento controlado',
    },
  },
  {
    label: 'Propuesta de Bienes (Inventario / Activo físico)',
    prompt:
      'Analiza si conviene adquirir estos bienes ahora o esperar a una ventana armónica más favorable.',
    mode: 'BIENES',
    presetProposal: {
      title: 'Adquisición de inventario estratégico y equipamiento operativo',
      amount: '15000',
      currency: 'USD',
      horizon: 'Mediano plazo (30 días)',
      objective: 'Expansión / Stock productivo',
    },
  },
  {
    label: 'Propuesta de Servicios (Contrato B2B por hitos)',
    prompt:
      '¿Cómo estructurarías esta propuesta de servicios en precios, anticipos y hitos para proteger el flujo?',
    mode: 'SERVICIOS',
    presetProposal: {
      title: 'Contrato de servicios técnicos/consultoría con pagos por hitos',
      amount: '4500',
      currency: 'USD',
      horizon: 'Corto plazo (7 días)',
      objective: 'Flujo de caja recurrente',
    },
  },
];

const MODE_OPTIONS: Array<{ value: OracleModeOverride; label: string }> = [
  { value: 'AUTO', label: 'Automático' },
  { value: 'MEMORY', label: 'Forzar Memoria' },
  { value: 'IMAGINATION', label: 'Forzar Imaginación' },
];

const COMPOSER_TABS: Array<{
  value: ComposerMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { value: 'CHAT', label: 'Conversar Libre', icon: MessageSquare },
  { value: 'CAPITAL', label: 'Propuesta: Capital', icon: Coins },
  { value: 'BIENES', label: 'Propuesta: Bienes', icon: Package },
  { value: 'SERVICIOS', label: 'Propuesta: Servicios', icon: Briefcase },
];

const CURRENCY_OPTIONS = ['USD', 'USDT', 'EUR', 'COP', 'BTC', 'ETH'];
const HORIZON_OPTIONS = [
  'Inmediato (0–48h)',
  'Corto plazo (7 días)',
  'Mediano plazo (30 días)',
  'Estructural (> 90 días)',
];

function extractTopTauPairs(state: AmalgamFieldState): string[] {
  const { vectors, tauMatrix } = state.apr;
  const pairs: Array<{ label: string; tau: number }> = [];

  for (let i = 0; i < vectors.length; i++) {
    for (let j = i + 1; j < vectors.length; j++) {
      const tau = tauMatrix[i]?.[j] ?? 0;
      pairs.push({
        label: `${vectors[i].name}-${vectors[j].name} (τ=${tau.toFixed(2)})`,
        tau,
      });
    }
  }

  return pairs
    .sort((a, b) => b.tau - a.tau)
    .slice(0, 5)
    .map((p) => p.label);
}

export const OracleChatPanel: React.FC<OracleChatPanelProps> = ({
  state,
  regime,
  signature,
  verdict,
  projection,
}) => {
  const [promptInput, setPromptInput] = useState<string>('');
  const [composerMode, setComposerMode] = useState<ComposerMode>('CHAT');
  const [proposalTitle, setProposalTitle] = useState<string>('');
  const [proposalAmount, setProposalAmount] = useState<string>('');
  const [proposalCurrency, setProposalCurrency] = useState<string>('USD');
  const [proposalHorizon, setProposalHorizon] = useState<string>('Mediano plazo (30 días)');
  const [proposalObjective, setProposalObjective] = useState<string>('Preservación de valor');

  const [alphaWeight, setAlphaWeight] = useState<number>(0.58);
  const [tauThreshold, setTauThreshold] = useState<number>(0.5);
  const [forcedMode, setForcedMode] = useState<OracleModeOverride>('AUTO');

  const [messages, setMessages] = useState<ChatMessageEntry[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [pendingUserPreview, setPendingUserPreview] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (messages.length > 0 || isLoading) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages.length, isLoading]);

  const activeDraftProposal: ProposalDraft | null =
    composerMode !== 'CHAT' && proposalTitle.trim().length > 0
      ? {
          category: composerMode,
          title: proposalTitle.trim(),
          amount: proposalAmount.trim(),
          currency: proposalCurrency,
          horizon: proposalHorizon,
          objective: proposalObjective.trim(),
        }
      : null;

  const previewText = useMemo(() => {
    if (activeDraftProposal) {
      return `${promptInput ? promptInput + ' ' : ''}[PROPUESTA ${activeDraftProposal.category}: ${activeDraftProposal.title}]`;
    }
    return promptInput || 'Conversación sobre el campo actual y propuestas de asignación';
  }, [activeDraftProposal, promptInput]);

  const liveGate = useMemo(
    () =>
      evaluateCoherenceGate(
        state.tauTension,
        previewText,
        alphaWeight,
        tauThreshold,
        forcedMode
      ),
    [state.tauTension, previewText, alphaWeight, tauThreshold, forcedMode]
  );

  const sendMessage = async (
    customPrompt?: string,
    customProposal?: ProposalDraft | null
  ) => {
    const textToSend = (customPrompt ?? promptInput).trim();
    const proposalToSend =
      customProposal !== undefined ? customProposal : activeDraftProposal;

    if ((!textToSend && !proposalToSend) || isLoading) return;

    const finalUserDisplay = proposalToSend
      ? `${textToSend ? textToSend + ' — ' : ''}Propuesta (${proposalToSend.category}): ${proposalToSend.title}${
          proposalToSend.amount
            ? ` (${proposalToSend.amount} ${proposalToSend.currency})`
            : ''
        }`
      : textToSend;

    setIsLoading(true);
    setPendingUserPreview(finalUserDisplay);
    setErrorMessage(null);

    try {
      const profile = ASSET_PROFILES[state.assetClass];
      const topAspects = state.aspects
        .slice(0, 6)
        .map(
          (a) =>
            `${a.p1.name} ${a.name} ${a.p2.name} (${a.exactAngle}°, orbe ${a.orb.toFixed(1)}°, τ=${a.tauIJ.toFixed(2)})`
        );
      const topTauPairs = extractTopTauPairs(state);

      // Build multi-turn conversation history for continuity
      const historyPayload = messages.slice(-6).flatMap((m) => [
        { role: 'user' as const, text: m.userText },
        {
          role: 'assistant' as const,
          text: `${m.respuestaConversacional}${
            m.evaluacionPropuesta.presente
              ? ` [Veredicto Propuesta: ${m.evaluacionPropuesta.veredictoPropuesta} | Señal: ${m.senalVigente}]`
              : ` [Señal: ${m.senalVigente}]`
          }`,
        },
      ]);

      const response = await fetch('/api/oracle/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: textToSend || `Evalúa esta propuesta de ${proposalToSend?.category.toLowerCase()}.`,
          proposal: proposalToSend,
          history: historyPayload,
          fieldContext: {
            timestamp: state.timestamp,
            assetLabel: profile.label,
            assetReference: profile.reference,
            V: state.V,
            I: state.I,
            D: state.D,
            tauMarket: state.tauTension,
            phiE: state.phiE,
            phiC: state.phiC,
            deltaP: state.deltaP,
            piBalance: state.piBalance,
            rhoMemory: state.apr.rhoMemory,
            participationRatio: state.apr.participationRatio,
            invalidationAngleDeg: verdict.invalidationAngleDeg,
            invalidationTau: verdict.invalidationTau,
            regimeName: regime.active.name,
            polarityCode: regime.polarityCode,
            polarityLabel: regime.polarityLabel,
            activeImpulseAS: state.activeImpulseAS,
            receptiveContainerRD: state.receptiveContainerRD,
            zeroCancellation: state.zeroCancellation,
            actionSignal: verdict.actionSignal,
            signalHeadline: verdict.signalHeadline,
            aminOrder: verdict.orderType,
            exposurePercent: verdict.exposurePercent,
            stopDistancePct: verdict.stopDistancePct,
            canonicalSignature: signature.rawText,
            topAspects,
            topTauPairs,
            predictiveSummary: {
              entryWindowText: projection.entryWindowText,
              takeProfitTargetText: projection.takeProfitTargetText,
              invalidationRuleText: projection.invalidationRuleText,
              nextZeroCrossLabel: projection.nextZeroCrossLabel,
              inflectionHeadlines: projection.inflectionDates.map(
                (ev) => `${ev.headline} -> ${ev.narrative}`
              ),
            },
            alphaWeight,
            tauThreshold,
            forcedMode,
          },
        }),
      });

      const data = (await response.json()) as Partial<ChatMessageEntry> & {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || `Solicitud rechazada (${response.status}).`);
      }

      if (data.gate && (data.respuestaConversacional || data.diagnosticoCampo)) {
        const fallbackSig =
          verdict.actionSignal === 'PAUSAR' ? 'PAUSAR (Ξ)' : verdict.actionSignal;
        const newEntry: ChatMessageEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toISOString().slice(11, 16) + ' UTC',
          userText: finalUserDisplay,
          proposal: proposalToSend,
          gate: data.gate,
          respuestaConversacional:
            data.respuestaConversacional ?? data.diagnosticoCampo ?? '',
          evaluacionPropuesta: data.evaluacionPropuesta ?? {
            presente: Boolean(proposalToSend),
            categoria: proposalToSend?.category ?? 'CAPITAL',
            veredictoPropuesta: 'AJUSTAR',
            analisisViabilidad: '',
            estructuraRecomendada: '',
          },
          senalVigente: data.senalVigente ?? fallbackSig,
          veredictoTitulo: data.veredictoTitulo ?? verdict.signalHeadline,
          ventanaEntrada: data.ventanaEntrada ?? projection.entryWindowText,
          objetivoSalida: data.objetivoSalida ?? projection.takeProfitTargetText,
          nivelInvalidacion: data.nivelInvalidacion ?? projection.invalidationRuleText,
          tamanoPosicion:
            data.tamanoPosicion ?? `${verdict.exposurePercent}% del capital de riesgo`,
          diagnosticoCampo: data.diagnosticoCampo ?? '',
          posibilidadEmergente: data.posibilidadEmergente ?? '',
          isomorfismo: data.isomorfismo ?? '',
          minimaAccion: data.minimaAccion ?? '',
          resonanciaRho: data.resonanciaRho ?? 0.9,
          retainedInSilence: Boolean(data.retainedInSilence),
        };

        setMessages((prev) => [...prev, newEntry]);
        setPromptInput('');
        if (customProposal === undefined && proposalToSend) {
          setProposalTitle('');
          setProposalAmount('');
        }
      }
    } catch (err) {
      setErrorMessage(
        (err as Error).message || 'No se pudo completar la conversación con el Oráculo.'
      );
    } finally {
      setIsLoading(false);
      setPendingUserPreview(null);
    }
  };

  const handleExportDecision = async (entry: ChatMessageEntry) => {
    const proposalLines = entry.evaluacionPropuesta.presente
      ? [
          `PROPUESTA (${entry.evaluacionPropuesta.categoria}): ${entry.evaluacionPropuesta.veredictoPropuesta}`,
          `Viabilidad: ${entry.evaluacionPropuesta.analisisViabilidad}`,
          `Estructura Recomendada: ${entry.evaluacionPropuesta.estructuraRecomendada}`,
        ]
      : [];

    const exportPayload = [
      `VEREDICTO DE CAMPO: ${entry.veredictoTitulo} · ${state.timestamp}`,
      `Señal Vigente: ${entry.senalVigente} | Convicción / Resonancia (ρ): ${Math.round(entry.resonanciaRho * 100)}%`,
      `Modo: [${entry.gate.modeLabel}] | Tensión T = ${entry.gate.combinedTensionT.toFixed(2)} (Umbral: ${entry.gate.tauThreshold.toFixed(2)})`,
      `Firma Activa: ${entry.gate.signature} | Atractor: ${entry.gate.attractor}`,
      `Firma Canónica del Campo: ${signature.rawText}`,
      `Mensaje: ${entry.userText}`,
      `Respuesta IA: ${entry.respuestaConversacional}`,
      ...proposalLines,
      `1. Ventana de Entrada: ${entry.ventanaEntrada}`,
      `2. Objetivo de Salida: ${entry.objetivoSalida}`,
      `3. Nivel de Invalidación: ${entry.nivelInvalidacion}`,
      `4. Tamaño Sugerido de Posición: ${entry.tamanoPosicion}`,
      `Decisión de Mínima Acción (A_min): ${entry.minimaAccion}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(exportPayload);
      setCopiedId(entry.id);
      setTimeout(() => {
        setCopiedId((current) => (current === entry.id ? null : current));
      }, 2000);
    } catch {
      setErrorMessage('No se pudo copiar al portapapeles en este navegador.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Live 5-Layer Field Telemetry */}
      <div className="bg-[#0f1420] border border-[#1e283d] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#1e283d]">
          <div>
            <h3 className="text-base font-semibold text-white">
              Chat IA Conversacional · Oráculo de Campo y Mesa de Propuestas (Capital, Bienes y Servicios)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Conversa libremente en múltiples turnos con la IA o adjunta propuestas de capital, bienes o servicios para evaluarlas bajo APR v2 y coherencia ρ ≥ 0.85.
            </p>
          </div>

          <div className="text-right font-mono text-xs tabular-nums">
            <div
              className={`font-semibold ${
                liveGate.mode === 'IMAGINATION' ? 'text-amber-300' : 'text-cyan-300'
              }`}
            >
              [{liveGate.modeLabel}]
            </div>
            <div className="text-slate-300 mt-0.5">Firma: {liveGate.signature}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Atractor: {liveGate.attractor}
            </div>
          </div>
        </div>

        {/* Live 5-Part Field Ingestion Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-[11px] font-mono tabular-nums">
          <div className="bg-[#080b11] border border-[#1e283d] rounded-md px-3 py-2">
            <div className="text-slate-400">1. Vector (V, I, D)</div>
            <div className="text-slate-100 mt-0.5">
              {state.V.toFixed(2)} · {state.I.toFixed(2)} · {state.D.toFixed(2)}
            </div>
          </div>
          <div className="bg-[#080b11] border border-[#1e283d] rounded-md px-3 py-2">
            <div className="text-slate-400">2. Matriz APR τ_media</div>
            <div className="text-amber-300 mt-0.5">
              {state.tauTension.toFixed(3)} · PR {state.apr.participationRatio.toFixed(2)}
            </div>
          </div>
          <div className="bg-[#080b11] border border-[#1e283d] rounded-md px-3 py-2">
            <div className="text-slate-400">3. Respiración ΔP</div>
            <div className="text-cyan-300 mt-0.5">
              φe {state.phiE.toFixed(2)} / φc {state.phiC.toFixed(2)} ({state.deltaP >= 0 ? '+' : ''}
              {state.deltaP.toFixed(2)})
            </div>
          </div>
          <div className="bg-[#080b11] border border-[#1e283d] rounded-md px-3 py-2">
            <div className="text-slate-400">4. Señal / Régimen</div>
            <div className="text-slate-100 mt-0.5 truncate" title={regime.active.name}>
              {verdict.actionSignal === 'PAUSAR' ? 'PAUSAR (Ξ)' : verdict.actionSignal} · {regime.active.name}
            </div>
          </div>
          <div className="bg-[#080b11] border border-[#1e283d] rounded-md px-3 py-2 col-span-2 sm:col-span-1">
            <div className="text-slate-400">5. Polaridad N / D · Ξ</div>
            <div className="text-emerald-300 mt-0.5">
              {state.activeImpulseAS.toFixed(2)} / {state.receptiveContainerRD.toFixed(2)} ·{' '}
              {state.zeroCancellation >= 0 ? '+' : ''}
              {state.zeroCancellation.toFixed(2)}
            </div>
          </div>
        </div>

        {/* Live Gate Telemetry, Forced Mode Selector & Sliders */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center bg-[#080b11] border border-[#1e283d] rounded-md p-3.5 text-xs font-mono tabular-nums">
          <div className="lg:col-span-5 space-y-1">
            <div className="flex flex-wrap items-center gap-3 text-slate-300">
              <span>
                Tensión Total T = <strong className="text-white">{liveGate.combinedTensionT.toFixed(3)}</strong>
              </span>
              <span className="text-slate-500">vs</span>
              <span>
                Umbral τ_c = <strong className="text-cyan-300">{liveGate.tauThreshold.toFixed(2)}</strong>
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              T = α({liveGate.alphaWeight.toFixed(2)})·τ_astro({liveGate.tauMarket.toFixed(2)}) +{' '}
              (1−α)({(1 - liveGate.alphaWeight).toFixed(2)})·Incertidumbre({liveGate.promptUncertainty.toFixed(2)})
            </div>
          </div>

          <div className="lg:col-span-3 space-y-1">
            <div className="text-[11px] text-slate-400">Selector Forzado de Modo</div>
            <div className="inline-flex w-full bg-[#0f1420] border border-[#1e283d] rounded-md p-0.5 gap-0.5">
              {MODE_OPTIONS.map((opt) => {
                const active = forcedMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setForcedMode(opt.value)}
                    className={`flex-1 px-2 py-1 text-[11px] font-sans font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? opt.value === 'IMAGINATION'
                          ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
                          : 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-2 space-y-1">
            <div className="flex justify-between text-[11px] text-slate-400">
              <label htmlFor="oracle-alpha">Peso α (Campo)</label>
              <span className="text-slate-200">{alphaWeight.toFixed(2)}</span>
            </div>
            <input
              id="oracle-alpha"
              type="range"
              min={0.2}
              max={0.9}
              step={0.02}
              value={alphaWeight}
              onChange={(e) => setAlphaWeight(parseFloat(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          <div className="lg:col-span-2 space-y-1">
            <div className="flex justify-between text-[11px] text-slate-400">
              <label htmlFor="oracle-tau-c">Umbral τ_c</label>
              <span className="text-slate-200">{tauThreshold.toFixed(2)}</span>
            </div>
            <input
              id="oracle-tau-c"
              type="range"
              min={0.3}
              max={0.75}
              step={0.05}
              value={tauThreshold}
              onChange={(e) => setTauThreshold(parseFloat(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Chronological Conversation Thread */}
      <div className="bg-[#0f1420] border border-[#1e283d] rounded-lg overflow-hidden">
        <div className="px-5 py-3 bg-[#121826] border-b border-[#1e283d] flex items-center justify-between gap-3">
          <div className="text-xs font-mono text-slate-300">
            Hilo de Conversación con la IA ({messages.length}{' '}
            {messages.length === 1 ? 'intercambio' : 'intercambios'})
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Nueva conversación
            </button>
          )}
        </div>

        <div className="p-5 space-y-5 max-h-[680px] overflow-y-auto">
          {messages.length === 0 && !isLoading ? (
            <div className="py-8 text-center space-y-2">
              <div className="text-sm font-medium text-slate-200">
                Conversación en Pausa Ξ · Escribe a la IA o formula una propuesta
              </div>
              <p className="text-xs text-slate-400 max-w-xl mx-auto leading-relaxed">
                Puedes conversar de forma natural sobre el mercado o seleccionar abajo una categoría (<strong>Capital</strong>, <strong>Bienes</strong> o <strong>Servicios</strong>) para evaluar montos, plazos, hitos y liquidez según las proyecciones de 30 días.
              </p>
            </div>
          ) : (
            messages.map((entry) => {
              const isImagination = entry.gate.mode === 'IMAGINATION';
              const isCopied = copiedId === entry.id;
              const propVerdict = entry.evaluacionPropuesta.veredictoPropuesta;

              return (
                <div key={entry.id} className="space-y-3">
                  {/* User Message Bubble */}
                  <div className="flex justify-end">
                    <div className="max-w-[85%] bg-[#162033] border border-[#2c3a59] rounded-lg px-4 py-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-4 text-[11px] font-mono text-slate-400">
                        <span>Operador</span>
                        <span>{entry.timestamp}</span>
                      </div>
                      {entry.proposal && (
                        <div className="text-[11px] font-mono text-cyan-300 bg-[#0c121e] border border-[#1e283d] rounded px-2.5 py-1.5">
                          PROPUESTA [{entry.proposal.category}] ·{' '}
                          {entry.proposal.amount
                            ? `${entry.proposal.amount} ${entry.proposal.currency} · `
                            : ''}
                          {entry.proposal.horizon}
                        </div>
                      )}
                      <p className="text-sm text-slate-100 leading-relaxed">{entry.userText}</p>
                    </div>
                  </div>

                  {/* AI Conversational + Quantitative Response */}
                  <article
                    className={`bg-[#080b11] border rounded-lg overflow-hidden ${
                      entry.retainedInSilence
                        ? 'border-red-500/50'
                        : isImagination
                        ? 'border-amber-500/40'
                        : 'border-cyan-500/35'
                    }`}
                  >
                    {/* Header Strip */}
                    <div className="px-4 py-2.5 bg-[#121826] border-b border-[#1e283d] flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`font-semibold ${
                            isImagination ? 'text-amber-300' : 'text-cyan-300'
                          }`}
                        >
                          [{entry.gate.modeLabel}]
                        </span>
                        <span className="text-slate-500">|</span>
                        <span className="text-slate-200">
                          Tensión: {entry.gate.combinedTensionT.toFixed(2)} (Umbral: {entry.gate.tauThreshold.toFixed(2)})
                        </span>
                        <span className="text-slate-500">|</span>
                        <span
                          className={
                            entry.retainedInSilence
                              ? 'text-red-400 font-semibold'
                              : 'text-emerald-400 font-semibold'
                          }
                        >
                          Resonancia ρ: {entry.resonanciaRho.toFixed(2)}{' '}
                          {entry.retainedInSilence ? '(< 0.85 · Pausa Ξ)' : '(≥ 0.85)'}
                        </span>
                      </div>
                      <span className="text-slate-300">Firma: {entry.gate.signature}</span>
                    </div>

                    <div className="p-4 space-y-4">
                      {/* Natural Conversational Reply */}
                      <div className="text-sm text-slate-100 leading-relaxed whitespace-pre-line">
                        {entry.respuestaConversacional}
                      </div>

                      {/* Proposal Evaluation Card (Capital / Goods / Services) */}
                      {entry.evaluacionPropuesta.presente && (
                        <div className="bg-[#0f1420] border border-[#1e283d] rounded-md p-3.5 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#162033]">
                            <span className="font-mono text-xs font-semibold text-slate-200">
                              EVALUACIÓN DE PROPUESTA ({entry.evaluacionPropuesta.categoria})
                            </span>
                            <span
                              className={`font-mono text-xs font-bold ${
                                propVerdict === 'APROBAR'
                                  ? 'text-emerald-400'
                                  : propVerdict === 'POSPONER (PAUSA Ξ)'
                                  ? 'text-red-400'
                                  : 'text-amber-300'
                              }`}
                            >
                              VEREDICTO: {propVerdict}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            <div>
                              <div className="font-mono text-[11px] text-slate-400">
                                Viabilidad en el Campo Actual
                              </div>
                              <p className="text-slate-200 mt-1 leading-relaxed">
                                {entry.evaluacionPropuesta.analisisViabilidad}
                              </p>
                            </div>
                            <div>
                              <div className="font-mono text-[11px] text-cyan-300">
                                Estructura Recomendada (A_min)
                              </div>
                              <p className="text-slate-100 mt-1 leading-relaxed">
                                {entry.evaluacionPropuesta.estructuraRecomendada}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Tarjeta Predictiva Ejecutable */}
                      <div className="bg-[#0f1420] border border-[#1e283d] rounded-md p-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#162033]">
                          <div className="font-mono text-xs font-bold text-white">
                            VEREDICTO DE CAMPO: {entry.veredictoTitulo}
                          </div>
                          <span
                            className={`font-mono text-xs font-bold ${
                              entry.senalVigente === 'COMPRAR'
                                ? 'text-emerald-400'
                                : entry.senalVigente === 'VENDER'
                                ? 'text-red-400'
                                : 'text-amber-300'
                            }`}
                          >
                            SEÑAL VIGENTE: {entry.senalVigente} · Convicción{' '}
                            {Math.round(entry.resonanciaRho * 100)}%
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                          <div>
                            <div className="font-mono text-[11px] text-slate-400">
                              1. Ventana de Entrada
                            </div>
                            <p className="text-slate-200 mt-1 leading-relaxed">
                              {entry.ventanaEntrada}
                            </p>
                          </div>
                          <div>
                            <div className="font-mono text-[11px] text-slate-400">
                              2. Objetivo de Salida
                            </div>
                            <p className="text-slate-200 mt-1 leading-relaxed">
                              {entry.objetivoSalida}
                            </p>
                          </div>
                          <div>
                            <div className="font-mono text-[11px] text-slate-400">
                              3. Nivel de Invalidación
                            </div>
                            <p className="text-amber-200 mt-1 leading-relaxed">
                              {entry.nivelInvalidacion}
                            </p>
                          </div>
                          <div>
                            <div className="font-mono text-[11px] text-slate-400">
                              4. Tamaño / Asignación
                            </div>
                            <p className="font-mono text-cyan-300 font-semibold mt-1 leading-relaxed">
                              {entry.tamanoPosicion}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 pt-2 border-t border-[#162033] text-xs">
                          <div>
                            <span className="font-mono text-[11px] text-slate-400">
                              Diagnóstico de Tensión:{' '}
                            </span>
                            <span className="text-slate-300">{entry.diagnosticoCampo}</span>
                          </div>
                          <div>
                            <span className="font-mono text-[11px] text-amber-300">
                              {entry.isomorfismo || 'Isomorfismo'}:{' '}
                            </span>
                            <span className="text-slate-300">{entry.posibilidadEmergente}</span>
                          </div>
                          <div>
                            <span className="font-mono text-[11px] text-cyan-300">
                              Mínima Acción:{' '}
                            </span>
                            <span className="text-slate-200">{entry.minimaAccion}</span>
                          </div>
                        </div>
                      </div>

                      {/* Footer Exportar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono text-slate-500 truncate max-w-full sm:max-w-[70%]">
                          Atractor: {entry.gate.attractor} · {signature.rawText}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleExportDecision(entry)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#0f1420] border border-[#1e283d] rounded-md hover:border-cyan-500/60 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              <span className="text-emerald-300">Copiado al diario</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Exportar Decisión</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                </div>
              );
            })
          )}

          {isLoading && (
            <div className="space-y-3">
              {pendingUserPreview && (
                <div className="flex justify-end">
                  <div className="max-w-[85%] bg-[#162033] border border-[#2c3a59] rounded-lg px-4 py-2.5 text-sm text-slate-200">
                    {pendingUserPreview}
                  </div>
                </div>
              )}
              <div className="bg-[#080b11] border border-[#1e283d] rounded-lg p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-cyan-300">
                  <span>
                    [{liveGate.modeLabel}] · Formulando respuesta y evaluando coherencia ρ respecto a{' '}
                    {liveGate.attractor}...
                  </span>
                  <span>{liveGate.signature}</span>
                </div>
                <div className="h-3.5 w-3/4 bg-[#151b2a] rounded" />
                <div className="h-3.5 w-full bg-[#151b2a] rounded" />
              </div>
            </div>
          )}

          <div ref={threadEndRef} />
        </div>

        {/* Bottom Composer: Proposal Builder + Chat Input */}
        <div className="p-4 bg-[#121826] border-t border-[#1e283d] space-y-3">
          {/* Proposal Category Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {COMPOSER_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = composerMode === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setComposerMode(tab.value)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-cyan-400/15 border-cyan-400/60 text-cyan-200'
                        : 'bg-[#080b11] border-[#1e283d] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <span className="text-[11px] font-mono text-slate-400">
              {composerMode === 'CHAT'
                ? 'Modo diálogo continuo con memoria de hilo'
                : `Adjuntando ficha de propuesta: ${composerMode}`}
            </span>
          </div>

          {/* Structured Proposal Builder (Capital / Bienes / Servicios) */}
          {composerMode !== 'CHAT' && (
            <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
              <div className="sm:col-span-5 space-y-1">
                <label
                  htmlFor="proposal-title"
                  className="block text-[11px] font-mono text-slate-400"
                >
                  Concepto de {composerMode.toLowerCase()} *
                </label>
                <input
                  id="proposal-title"
                  type="text"
                  value={proposalTitle}
                  onChange={(e) => setProposalTitle(e.target.value)}
                  placeholder={
                    composerMode === 'CAPITAL'
                      ? 'Ej: Asignar reserva a tramos de liquidez / cobertura'
                      : composerMode === 'BIENES'
                      ? 'Ej: Comprar equipamiento o stock de mercancía'
                      : 'Ej: Contrato de servicios B2B con pago por hitos'
                  }
                  className="w-full bg-[#0f1420] border border-[#1e283d] focus:border-cyan-500 rounded px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label
                  htmlFor="proposal-amount"
                  className="block text-[11px] font-mono text-slate-400"
                >
                  Monto / Valor
                </label>
                <input
                  id="proposal-amount"
                  type="text"
                  value={proposalAmount}
                  onChange={(e) => setProposalAmount(e.target.value)}
                  placeholder="Ej: 10000"
                  className="w-full bg-[#0f1420] border border-[#1e283d] focus:border-cyan-500 rounded px-2.5 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-500 outline-none tabular-nums"
                />
              </div>

              <div className="sm:col-span-1 space-y-1">
                <label
                  htmlFor="proposal-currency"
                  className="block text-[11px] font-mono text-slate-400"
                >
                  Divisa
                </label>
                <select
                  id="proposal-currency"
                  value={proposalCurrency}
                  onChange={(e) => setProposalCurrency(e.target.value)}
                  className="w-full bg-[#0f1420] border border-[#1e283d] focus:border-cyan-500 rounded px-2 py-2 text-xs font-mono text-slate-100 outline-none"
                >
                  {CURRENCY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label
                  htmlFor="proposal-horizon"
                  className="block text-[11px] font-mono text-slate-400"
                >
                  Plazo
                </label>
                <select
                  id="proposal-horizon"
                  value={proposalHorizon}
                  onChange={(e) => setProposalHorizon(e.target.value)}
                  className="w-full bg-[#0f1420] border border-[#1e283d] focus:border-cyan-500 rounded px-2 py-2 text-xs text-slate-100 outline-none"
                >
                  {HORIZON_OPTIONS.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label
                  htmlFor="proposal-objective"
                  className="block text-[11px] font-mono text-slate-400"
                >
                  Objetivo
                </label>
                <input
                  id="proposal-objective"
                  type="text"
                  value={proposalObjective}
                  onChange={(e) => setProposalObjective(e.target.value)}
                  placeholder="Flujo / Cobertura"
                  className="w-full bg-[#0f1420] border border-[#1e283d] focus:border-cyan-500 rounded px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none"
                />
              </div>
            </div>
          )}

          {/* Chat Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={
                composerMode === 'CHAT'
                  ? 'Habla con la IA (ej: ¿Qué opinas si espero al 5 de diciembre antes de invertir mi capital?)'
                  : 'Añade detalles o preguntas sobre esta propuesta (opcional si ya llenaste el concepto)...'
              }
              aria-label="Mensaje para el chat con la IA"
              className="flex-1 bg-[#080b11] border border-[#1e283d] focus:border-cyan-500 rounded-md px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none"
            />
            <button
              type="submit"
              disabled={isLoading || (!promptInput.trim() && !activeDraftProposal)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-cyan-400 rounded-md hover:bg-cyan-300 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {isLoading
                ? 'Procesando...'
                : activeDraftProposal
                ? 'Enviar Propuesta'
                : 'Enviar Mensaje'}
            </button>
          </form>

          {/* 1-Click Conversation & Proposal Templates */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400">Plantillas rápidas:</span>
            {QUICK_ACTIONS.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={isLoading}
                onClick={() => {
                  setComposerMode(item.mode);
                  if (item.mode !== 'CHAT' && item.presetProposal) {
                    const draft: ProposalDraft = {
                      category: item.mode,
                      ...item.presetProposal,
                    };
                    setProposalTitle(draft.title);
                    setProposalAmount(draft.amount);
                    setProposalCurrency(draft.currency);
                    setProposalHorizon(draft.horizon);
                    setProposalObjective(draft.objective);
                    setPromptInput(item.prompt);
                    sendMessage(item.prompt, draft);
                  } else {
                    setPromptInput(item.prompt);
                    sendMessage(item.prompt, null);
                  }
                }}
                className="px-2.5 py-1.5 text-xs text-slate-300 bg-[#080b11] border border-[#1e283d] rounded-md hover:border-cyan-500/60 hover:text-white disabled:opacity-50 transition-colors text-left cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>

          {errorMessage && (
            <div className="flex items-start gap-2.5 bg-red-950/30 border border-red-500/40 rounded-md p-3 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
