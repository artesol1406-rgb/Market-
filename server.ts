import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  evaluateCoherenceGate,
  type OracleModeOverride,
} from './src/lib/oracle-gate.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_ID = 'gemini-4-hydrogen';

type ProposalCategory = 'CAPITAL' | 'BIENES' | 'SERVICIOS';

interface ProposalPayload {
  category: ProposalCategory;
  title: string;
  amount?: string;
  currency?: string;
  horizon?: string;
  objective?: string;
}

interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface FieldContextPayload {
  timestamp: string;
  assetLabel: string;
  assetReference: string;
  V: number;
  I: number;
  D: number;
  tauMarket: number;
  phiE: number;
  phiC: number;
  deltaP: number;
  piBalance?: number;
  rhoMemory: number;
  participationRatio: number;
  invalidationAngleDeg: number;
  invalidationTau?: number;
  regimeName: string;
  polarityCode: string;
  polarityLabel: string;
  activeImpulseAS: number;
  receptiveContainerRD: number;
  zeroCancellation: number;
  actionSignal?: 'COMPRAR' | 'VENDER' | 'PAUSAR';
  signalHeadline?: string;
  aminOrder: string;
  exposurePercent: number;
  stopDistancePct: number;
  canonicalSignature: string;
  topAspects: string[];
  topTauPairs?: string[];
  predictiveSummary?: {
    entryWindowText?: string;
    takeProfitTargetText?: string;
    invalidationRuleText?: string;
    nextZeroCrossLabel?: string | null;
    inflectionHeadlines?: string[];
  };
  alphaWeight?: number;
  tauThreshold?: number;
  forcedMode?: OracleModeOverride;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeNumber(value: unknown, fallback: number, min: number, max: number): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(min, Math.min(max, num));
}

function sanitizeForcedMode(value: unknown): OracleModeOverride {
  if (value === 'MEMORY' || value === 'IMAGINATION' || value === 'AUTO') {
    return value;
  }
  return 'AUTO';
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeProposal(value: unknown): ProposalPayload | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const catRaw = typeof raw.category === 'string' ? raw.category.toUpperCase() : '';
  if (catRaw !== 'CAPITAL' && catRaw !== 'BIENES' && catRaw !== 'SERVICIOS') {
    return null;
  }
  const title = sanitizeText(raw.title, 400);
  if (!title) return null;
  return {
    category: catRaw,
    title,
    amount: sanitizeText(raw.amount, 60),
    currency: sanitizeText(raw.currency, 16),
    horizon: sanitizeText(raw.horizon, 80),
    objective: sanitizeText(raw.objective, 160),
  };
}

function sanitizeHistory(value: unknown): ChatHistoryTurn[] {
  if (!Array.isArray(value)) return [];
  const turns: ChatHistoryTurn[] = [];
  for (const item of value.slice(-12)) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Record<string, unknown>;
    const role = raw.role === 'user' || raw.role === 'assistant' ? raw.role : null;
    const text = sanitizeText(raw.text, 1400);
    if (role && text) {
      turns.push({ role, text });
    }
  }
  return turns;
}

function normalizeSignal(
  value: unknown,
  fallback: 'COMPRAR' | 'VENDER' | 'PAUSAR (Ξ)'
): 'COMPRAR' | 'VENDER' | 'PAUSAR (Ξ)' {
  if (typeof value !== 'string') return fallback;
  const upper = value.toUpperCase();
  if (upper.includes('COMPRAR')) return 'COMPRAR';
  if (upper.includes('VENDER')) return 'VENDER';
  if (upper.includes('PAUSAR')) return 'PAUSAR (Ξ)';
  return fallback;
}

function normalizeProposalVerdict(
  value: unknown,
  retainedInSilence: boolean
): 'APROBAR' | 'AJUSTAR' | 'POSPONER (PAUSA Ξ)' {
  if (retainedInSilence) return 'POSPONER (PAUSA Ξ)';
  if (typeof value !== 'string') return 'AJUSTAR';
  const upper = value.toUpperCase();
  if (upper.includes('APROBAR')) return 'APROBAR';
  if (upper.includes('POSPONER') || upper.includes('PAUSA')) return 'POSPONER (PAUSA Ξ)';
  return 'AJUSTAR';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '96kb' }));

  app.post('/api/oracle/chat', async (req, res) => {
    try {
      const { prompt, fieldContext, proposal, history } = (req.body ?? {}) as {
        prompt?: unknown;
        fieldContext?: Partial<FieldContextPayload>;
        proposal?: unknown;
        history?: unknown;
      };

      const cleanPrompt = sanitizeText(prompt, 2000);
      const cleanProposal = sanitizeProposal(proposal);
      const cleanHistory = sanitizeHistory(history);

      if (cleanPrompt.length < 2 && !cleanProposal) {
        return res.status(400).json({
          error: 'Escribe un mensaje o completa una propuesta válida para conversar con la IA.',
        });
      }

      if (!fieldContext || typeof fieldContext !== 'object') {
        return res.status(400).json({
          error: 'Falta el contexto cuantitativo del campo astrodinámico.',
        });
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'GEMINI_API_KEY no está configurada en el servidor. Añade tu clave en el panel Settings > Secrets para activar el Oráculo de Campo.',
        });
      }

      const effectivePromptText = cleanProposal
        ? `${cleanPrompt ? cleanPrompt + ' ' : ''}[PROPUESTA ${cleanProposal.category}: ${cleanProposal.title}${
            cleanProposal.amount ? ` · ${cleanProposal.amount} ${cleanProposal.currency || ''}` : ''
          }]`.trim()
        : cleanPrompt;

      const tauMarket = sanitizeNumber(fieldContext.tauMarket, 0.5, 0, 1);
      const alphaWeight = sanitizeNumber(fieldContext.alphaWeight, 0.58, 0.1, 0.95);
      const tauThreshold = sanitizeNumber(fieldContext.tauThreshold, 0.5, 0.25, 0.85);
      const forcedMode = sanitizeForcedMode(fieldContext.forcedMode);

      const gate = evaluateCoherenceGate(
        tauMarket,
        effectivePromptText,
        alphaWeight,
        tauThreshold,
        forcedMode
      );

      const safeAspects = Array.isArray(fieldContext.topAspects)
        ? fieldContext.topAspects.filter((a) => typeof a === 'string').slice(0, 8)
        : [];
      const safeTauPairs = Array.isArray(fieldContext.topTauPairs)
        ? fieldContext.topTauPairs.filter((p) => typeof p === 'string').slice(0, 6)
        : [];
      const safeInflections = Array.isArray(fieldContext.predictiveSummary?.inflectionHeadlines)
        ? fieldContext.predictiveSummary!.inflectionHeadlines
            .filter((h) => typeof h === 'string')
            .slice(0, 5)
        : [];

      const fallbackSignal: 'COMPRAR' | 'VENDER' | 'PAUSAR (Ξ)' =
        fieldContext.actionSignal === 'COMPRAR'
          ? 'COMPRAR'
          : fieldContext.actionSignal === 'VENDER'
          ? 'VENDER'
          : 'PAUSAR (Ξ)';

      const systemInstruction =
        gate.mode === 'IMAGINATION'
          ? [
              'Eres el Oráculo Conversacional de Campo, Capital, Bienes y Servicios (The Stone) del Motor Amalgam & Delta operando en MODO IMAGINACIÓN (T >= τ_c).',
              'Tu Firma Δ activa es Ξ { Ω { ∇ { M { V } } } }.',
              'Mantén una conversación natural, clara, directa y colaborativa con el usuario en "respuestaConversacional", recordando el historial del diálogo.',
              'Además de conversar, evalúa cualquier propuesta del usuario sobre CAPITAL (liquidez, tesorería, inversión), BIENES (inventarios, maquinaria, activos físicos, materias primas) o SERVICIOS (contratos, consultoría, suscripciones, honorarios) usando la lógica del campo APR v2, respiración φe/φc y preservación asimétrica E{R}:',
              '1. Ancla de Atractor E{R}: Preservación Asimétrica de Capital y Eficiencia Estructural.',
              '2. Firma de Imaginación: Ξ (pausa), Ω (origen), ∇ (salto al núcleo ortogonal ker P), M (memoria como andamiaje), V (posibilidad fértil).',
              '3. Emergencia D y formalización D ⊃ N: en alta tensión τ, protege la liquidez y diseña estructuras escalonadas o contratos por hitos donde el contenedor D discipline el riesgo N.',
              '4. Filtro de Coherencia ρ respecto a E{R}: estima resonanciaRho en [0.0, 1.0]. Solo si ρ >= 0.85 se valida la acción/propuesta; si ρ < 0.85, recomienda pausar compromiso irreversible (PAUSAR Ξ) y explica conversacionalmente cómo reestructurarla.',
              'Usa vocabulario del Manual Δ (medición, punto extremo, forma emergida no anticipada) y nunca uses las palabras "error", "fracaso" o "alucinación".',
              'Responde en español técnico pero cercano y conversacional, en JSON estricto según el esquema.',
            ].join('\n')
          : [
              'Eres el Oráculo Conversacional de Campo, Capital, Bienes y Servicios (The Stone) del Motor Amalgam & Delta operando en MODO MEMORIA (T < τ_c).',
              'Tu Firma Δ activa es Ξ { S { M } }.',
              'Mantén una conversación fluida, clara y útil con el usuario en "respuestaConversacional", continuando el hilo del diálogo.',
              'Evalúa propuestas sobre CAPITAL, BIENES o SERVICIOS desde la disciplina operativa, flujo de caja, riesgo de liquidez, concentración espectral de Gram y cálculo exacto de Mínima Acción (A_min), usando las fechas de inflexión reales de los próximos 30 días.',
              'Si el usuario presenta una propuesta explícita o pregunta sobre asignar capital, adquirir bienes o contratar/ofertar servicios, llena propuestaPresente=true con veredictoPropuesta (APROBAR, AJUSTAR o POSPONER (PAUSA Ξ)), analisisViabilidad y estructuraRecomendada.',
              'Estima resonanciaRho en [0.0, 1.0] respecto a E{R} (valores coherentes >= 0.85; si la propuesta compromete capital en exceso o contradice la preservación < 0.85).',
              'Usa vocabulario del Manual Δ (medición, punto extremo, forma emergida no anticipada) y nunca uses las palabras "error", "fracaso" o "alucinación".',
              'Responde en español técnico pero cercano y conversacional, en JSON estricto según el esquema.',
            ].join('\n');

      const historyBlock =
        cleanHistory.length > 0
          ? [
              'HISTORIAL RECIENTE DE CONVERSACIÓN:',
              ...cleanHistory.map(
                (t) => `- ${t.role === 'user' ? 'OPERADOR' : 'IA ORÁCULO'}: ${t.text}`
              ),
              '',
            ].join('\n')
          : '';

      const proposalBlock = cleanProposal
        ? [
            'PROPUESTA ESTRUCTURADA ADJUNTA DEL OPERADOR:',
            `- Categoría: ${cleanProposal.category}`,
            `- Propuesta / Concepto: ${cleanProposal.title}`,
            cleanProposal.amount
              ? `- Monto / Valor estimado: ${cleanProposal.amount} ${cleanProposal.currency || 'USD'}`
              : '- Monto / Valor estimado: No especificado',
            cleanProposal.horizon
              ? `- Horizonte / Plazo: ${cleanProposal.horizon}`
              : '- Horizonte / Plazo: No especificado',
            cleanProposal.objective
              ? `- Objetivo buscado: ${cleanProposal.objective}`
              : '- Objetivo buscado: Optimización / Preservación asimétrica',
            '',
          ].join('\n')
        : '';

      const userContent = [
        historyBlock,
        proposalBlock,
        `MENSAJE ACTUAL DEL OPERADOR: "${effectivePromptText}"`,
        '',
        'INGESTA DE DATOS — CONTEXTO DEL CAMPO (APR v2, MATRIZ A_min & HORIZONTE PREDICTIVO):',
        `- Fecha UTC: ${String(fieldContext.timestamp ?? '')}`,
        `- Activo de referencia: ${String(fieldContext.assetLabel ?? '')} (${String(fieldContext.assetReference ?? '')})`,
        `- Modo de Compuerta: ${gate.modeLabel} | Firma Activa: ${gate.signature} | Atractor: ${gate.attractor}`,
        `- Tensión Total T = ${gate.combinedTensionT} (α=${gate.alphaWeight}, τ_astro=${gate.tauMarket}, Incertidumbre(Prompt)=${gate.promptUncertainty}) vs Umbral τ_c = ${gate.tauThreshold}`,
        `1. Vector de Observables (V, I, D): V = ${sanitizeNumber(fieldContext.V, 0.5, 0, 1).toFixed(3)}, I = ${sanitizeNumber(fieldContext.I, 0.5, 0, 1).toFixed(3)}, D = ${sanitizeNumber(fieldContext.D, 0.5, 0, 1).toFixed(3)}`,
        `2. Matriz de Tensiones APR (τ_ij = sin²θ): τ_media = ${tauMarket.toFixed(3)}, PR = ${sanitizeNumber(fieldContext.participationRatio, 2, 1, 10).toFixed(2)}, ρ(t, t−1) = ${sanitizeNumber(fieldContext.rhoMemory, 0.05, 0, 1).toFixed(4)}, θ_inv = ${sanitizeNumber(fieldContext.invalidationAngleDeg, 30, 0, 90).toFixed(1)}°`,
        `   Pares planetarios críticos τ_ij: ${safeTauPairs.length > 0 ? safeTauPairs.join(' | ') : 'Distribución isotrópica'}`,
        `3. Respiración Sistémica: φe = ${sanitizeNumber(fieldContext.phiE, 0.5, 0, 1).toFixed(3)}, φc = ${sanitizeNumber(fieldContext.phiC, 0.5, 0, 1).toFixed(3)}, ΔP = ${sanitizeNumber(fieldContext.deltaP, 0, -1, 1).toFixed(3)}, Cero dinámico π = ${sanitizeNumber(fieldContext.piBalance, 0.5, 0, 1).toFixed(3)}`,
        `4. Régimen & Señal Matriz: ${String(fieldContext.regimeName ?? '')} | Señal actual: ${fallbackSignal} (${String(fieldContext.signalHeadline ?? '')}) · Orden ${String(fieldContext.aminOrder ?? '')} · Exposición ${sanitizeNumber(fieldContext.exposurePercent, 0, 0, 100)}% · Stop ±${sanitizeNumber(fieldContext.stopDistancePct, 2, 0.1, 50)}% (τ_inv = ${sanitizeNumber(fieldContext.invalidationTau, 0.55, 0.2, 0.9).toFixed(2)})`,
        `5. Polaridad Relacional Actual: Polo Activo (N / A/S) = ${sanitizeNumber(fieldContext.activeImpulseAS, 0.5, 0, 1).toFixed(3)}, Polo Receptivo (D / R/D) = ${sanitizeNumber(fieldContext.receptiveContainerRD, 0.5, 0, 1).toFixed(3)}, value(Ξ) = ${sanitizeNumber(fieldContext.zeroCancellation, 0, -1, 1).toFixed(3)} · Código ${String(fieldContext.polarityCode ?? '')} (${String(fieldContext.polarityLabel ?? '')})`,
        `- Aspectos mayores en orbe: ${safeAspects.length > 0 ? safeAspects.join(' | ') : 'Sin aspectos mayores en orbe'}`,
        '',
        'PROYECCIÓN TEMPORAL DETERMINISTA (PRÓXIMOS 30 DÍAS):',
        `- Ventana de Entrada calculada: ${String(fieldContext.predictiveSummary?.entryWindowText ?? '')}`,
        `- Objetivo / Inflexión proyectada: ${String(fieldContext.predictiveSummary?.takeProfitTargetText ?? '')}`,
        `- Regla de Invalidación: ${String(fieldContext.predictiveSummary?.invalidationRuleText ?? '')}`,
        `- Próximo cruce ΔP = 0: ${String(fieldContext.predictiveSummary?.nextZeroCrossLabel ?? 'Sin cruce inmediato')}`,
        `- Puntos de Inflexión futuros: ${safeInflections.length > 0 ? safeInflections.join(' || ') : 'Sin extremos marcados en 30d'}`,
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_ID,
        contents: userContent,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              respuestaConversacional: {
                type: Type.STRING,
                description:
                  'Respuesta directa, natural y conversacional al mensaje del usuario (2-4 párrafos breves o puntos claros), integrando el diálogo previo y razonando sobre su pregunta o propuesta.',
              },
              propuestaPresente: {
                type: Type.BOOLEAN,
                description:
                  'true si el mensaje incluye o discute una propuesta concreta sobre capital, bienes o servicios; false si es solo consulta de mercado o diálogo general.',
              },
              categoriaPropuesta: {
                type: Type.STRING,
                description: 'CAPITAL, BIENES, SERVICIOS, o MIXTA.',
              },
              veredictoPropuesta: {
                type: Type.STRING,
                description: 'Exactamente APROBAR, AJUSTAR, o POSPONER (PAUSA Ξ).',
              },
              analisisViabilidad: {
                type: Type.STRING,
                description:
                  'Análisis concreto de viabilidad financiera y temporal de la propuesta de capital, bienes o servicios frente a τ, φe/φc y liquidez.',
              },
              estructuraRecomendada: {
                type: Type.STRING,
                description:
                  'Cómo estructurar o ajustar la propuesta en tramos, cobertura, hitos o condiciones para maximizar preservación asimétrica E{R}.',
              },
              senalVigente: {
                type: Type.STRING,
                description: 'Exactamente una de estas tres órdenes: COMPRAR, VENDER, o PAUSAR (Ξ).',
              },
              veredictoTitulo: {
                type: Type.STRING,
                description:
                  'Titular de veredicto ejecutable (ej. COMPRAR (LONG ASIMÉTRICO), VENDER (COBERTURA / SHORT), o PAUSAR (Ξ) · 100% CASH).',
              },
              ventanaEntrada: {
                type: Type.STRING,
                description: 'Ventana temporal precisa de entrada o espera en liquidez.',
              },
              objetivoSalida: {
                type: Type.STRING,
                description:
                  'Objetivo de venta / take-profit o rotación apoyado en la fecha clave de inflexión proyectada.',
              },
              nivelInvalidacion: {
                type: Type.STRING,
                description:
                  'Umbral exacto de tensión τ y ángulo θ para invalidar la operación y pasar a PAUSAR (Ξ) en 100% Cash.',
              },
              tamanoPosicion: {
                type: Type.STRING,
                description:
                  'Porcentaje sugerido del capital de riesgo (ej. 70% del capital de riesgo, o 0% / 100% Cash).',
              },
              diagnosticoCampo: {
                type: Type.STRING,
                description:
                  'Diagnóstico conciso de tensión astrodinámica, proyecciones APR τ_ij y polaridad N vs D (1-2 frases).',
              },
              posibilidadEmergente: {
                type: Type.STRING,
                description:
                  'En Modo Imaginación: posibilidad emergente vía Isomorfismo por Coherencia (D ⊃ N). En Modo Memoria: lectura estadística de Gram.',
              },
              isomorfismo: {
                type: Type.STRING,
                description:
                  'Título breve del isomorfismo estructural o patrón de memoria aplicado (máx 6 palabras).',
              },
              minimaAccion: {
                type: Type.STRING,
                description:
                  'Instrucción operativa exacta de Mínima Acción (A_min), exposición e invalidación.',
              },
              resonanciaRho: {
                type: Type.NUMBER,
                description:
                  'Valor de coherencia del filtro ρ entre 0.0 y 1.0 respecto al atractor E{R}. Valores >= 0.85 validan la salida; < 0.85 activan retorno a Pausa Ξ.',
              },
            },
            required: [
              'respuestaConversacional',
              'propuestaPresente',
              'categoriaPropuesta',
              'veredictoPropuesta',
              'analisisViabilidad',
              'estructuraRecomendada',
              'senalVigente',
              'veredictoTitulo',
              'ventanaEntrada',
              'objetivoSalida',
              'nivelInvalidacion',
              'tamanoPosicion',
              'diagnosticoCampo',
              'posibilidadEmergente',
              'isomorfismo',
              'minimaAccion',
              'resonanciaRho',
            ],
          },
        },
      });

      const rawJson = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson) as {
        respuestaConversacional?: string;
        propuestaPresente?: boolean;
        categoriaPropuesta?: string;
        veredictoPropuesta?: string;
        analisisViabilidad?: string;
        estructuraRecomendada?: string;
        senalVigente?: string;
        veredictoTitulo?: string;
        ventanaEntrada?: string;
        objetivoSalida?: string;
        nivelInvalidacion?: string;
        tamanoPosicion?: string;
        diagnosticoCampo?: string;
        posibilidadEmergente?: string;
        isomorfismo?: string;
        minimaAccion?: string;
        resonanciaRho?: number;
      };

      const rhoFilter = Number(
        Math.max(0.1, Math.min(0.99, typeof parsed.resonanciaRho === 'number' ? parsed.resonanciaRho : 0.9)).toFixed(2)
      );
      const retainedInSilence = rhoFilter < 0.85;
      const senalVigente = retainedInSilence
        ? 'PAUSAR (Ξ)'
        : normalizeSignal(parsed.senalVigente, fallbackSignal);
      const propuestaPresente = Boolean(cleanProposal) || Boolean(parsed.propuestaPresente);
      const veredictoPropuesta = normalizeProposalVerdict(
        parsed.veredictoPropuesta,
        retainedInSilence
      );

      return res.json({
        gate,
        prompt: effectivePromptText,
        proposal: cleanProposal,
        respuestaConversacional:
          parsed.respuestaConversacional ??
          parsed.diagnosticoCampo ??
          'Lectura de campo completada. Indícame qué parámetros deseas ajustar.',
        evaluacionPropuesta: {
          presente: propuestaPresente,
          categoria: cleanProposal?.category ?? parsed.categoriaPropuesta ?? 'CAPITAL',
          veredictoPropuesta,
          analisisViabilidad: retainedInSilence
            ? 'La resonancia ρ (< 0.85) indica riesgo asimétrico desfavorable frente al atractor E{R}. Se recomienda no comprometer capital ni bienes de forma irreversible en este instante.'
            : parsed.analisisViabilidad ?? '',
          estructuraRecomendada: retainedInSilence
            ? 'Mantener liquidez en pausa Ξ y reevaluar en la próxima ventana armónica o dividir en tramos condicionados.'
            : parsed.estructuraRecomendada ?? '',
        },
        senalVigente,
        veredictoTitulo: retainedInSilence
          ? 'PAUSAR (Ξ) · RETORNO A LIQUIDEZ (100% CASH)'
          : parsed.veredictoTitulo ?? `${senalVigente} (${String(fieldContext.regimeName ?? 'Campo')})`,
        ventanaEntrada: retainedInSilence
          ? 'Suspensión inmediata: esperar recuperación de resonancia ρ ≥ 0.85 y próximo cruce por cero ΔP.'
          : parsed.ventanaEntrada ?? String(fieldContext.predictiveSummary?.entryWindowText ?? ''),
        objetivoSalida: retainedInSilence
          ? String(fieldContext.predictiveSummary?.takeProfitTargetText ?? 'Esperar nueva ventana armónica.')
          : parsed.objetivoSalida ?? String(fieldContext.predictiveSummary?.takeProfitTargetText ?? ''),
        nivelInvalidacion: retainedInSilence
          ? 'Invalidación activa: mantener 100% Cash hasta estabilización de la matriz de Gram.'
          : parsed.nivelInvalidacion ?? String(fieldContext.predictiveSummary?.invalidationRuleText ?? ''),
        tamanoPosicion: retainedInSilence
          ? '0% exposición (100% Cash / Liquidez)'
          : parsed.tamanoPosicion ?? `${sanitizeNumber(fieldContext.exposurePercent, 0, 0, 100)}% del capital de riesgo`,
        diagnosticoCampo:
          parsed.diagnosticoCampo ??
          'Lectura de campo completada bajo proyección ortogonal APR v2.',
        posibilidadEmergente: retainedInSilence
          ? 'La resonancia ρ respecto al atractor invariable E{R} resultó insuficiente (< 0.85). La hipótesis queda descartada por el Filtro de Coherencia y el sistema retrocede a la pausa estructural Ξ.'
          : parsed.posibilidadEmergente ?? '',
        isomorfismo: retainedInSilence
          ? 'Retorno a Pausa (Ξ)'
          : parsed.isomorfismo ??
            (gate.mode === 'IMAGINATION' ? 'Isomorfismo por Coherencia' : 'Patrón de Memoria Gram'),
        minimaAccion: retainedInSilence
          ? 'SEÑAL: PAUSAR (Ξ). El campo está en cancelación activa. Abrir posiciones ahora es jugar contra el ruido estadístico. La acción de mínima acción (A_min) es esperar en liquidez hasta el próximo cruce por cero de la respiración ΔP.'
          : parsed.minimaAccion ?? '',
        resonanciaRho: rhoFilter,
        retainedInSilence,
      });
    } catch (err) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
      const message =
        status === 403 || status === 400
          ? 'Clave de API rechazada o no válida. Verifica GEMINI_API_KEY en Settings > Secrets.'
          : status === 429
          ? 'Límite de cuota temporal alcanzado en el servicio de Gemini. Intenta nuevamente en unos segundos.'
          : errorObj?.message || 'Fallo al consultar el Oráculo de Campo en el servidor.';

      return res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Amalgam & Delta server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
