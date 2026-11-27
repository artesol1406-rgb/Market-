import React, { useEffect, useState } from 'react';
import { Check, Copy, RefreshCw, ShieldCheck, AlertTriangle } from 'lucide-react';
import type { AmalgamFieldState } from '../lib/ephemeris';
import {
  canonicalizeTree,
  computeTreePolarity,
  invertDeltaTree,
  lintDeltaSignature,
  parseDeltaTree,
  POLARITY_READINGS,
  renderTreeAscii,
  type GeneratedDeltaSignature,
  type LintCheck,
} from '../lib/delta-signature';

interface DeltaSignaturePanelProps {
  state: AmalgamFieldState;
  signature: GeneratedDeltaSignature;
}

const PRESET_SIGNATURES: Record<string, string> = {
  Miedo: `[Context: Ξ { S { T { M { φc { ∇ { Ω } } } } } }]
[Center: N ↔ D]
[N: Ξ { T { φc { F { ∇ } } } }]
[D: Ξ { S { M { φc { V } } } }]
[Relation: D ⊃ N]
[Breath: φe ↔ φc]
[N Tokens] → (T, 0.90, 1, 1); (φc, 0.95, 1, 1); (F, 0.85, 1, 1); (∇, 0.90, 1, 1)
[D Tokens] → (S, 0.85, 0, 1); (M, 0.90, 2, 1); (φc, 0.80, 1, 1); (V, 0.30, 1, 1)
[Context Token] → (S, 0.80, 0, 2); (T, 0.85, 1, 2); (φc, 0.90, 1, 2); (∇, 0.85, 2, 2)
[Motion: (Ξ, 0.00, 2); (T, 0.90, 1); (φc, 0.95, 1); (S, 0.80, 0); (M, 0.85, 2); (∇, 0.90, 1)]
[Detail: High]`,
  Coniunctio: `[Context: Ξ { A { R { T { V { F { M { φe { φc { ∇ { Ω } } } } } } } } } }]
[Center: N ↔ D]
[N: Ξ { A { T { φc { F } } } }]
[D: Ξ { R { V { M { φe } } } }]
[Relation: N ↔ D]
[Breath: φe ↔ φc]
[N Tokens] → (A, 0.85, 1, 1); (T, 0.70, 1, 1); (φc, 0.70, 1, 1); (F, 0.80, 1, 1)
[D Tokens] → (R, 0.85, 1, 2); (V, 0.70, 2, 2); (M, 0.80, 2, 2); (φe, 0.70, 2, 2)
[Context Token] → (A, 0.85, 1, 2); (R, 0.85, 1, 2); (φe, 0.70, 2, 2); (φc, 0.70, 1, 2)
[Motion: (Ξ, 0.00, 2); (A, 0.85, 1); (R, 0.85, 1); (T, 0.70, 1); (V, 0.70, 2); (F, 0.80, 1); (M, 0.80, 2); (φe, 0.70, 2); (φc, 0.70, 1); (∇, 0.85, 2)]
[Detail: High]`,
};

export const DeltaSignaturePanel: React.FC<DeltaSignaturePanelProps> = ({ state, signature }) => {
  const [copied, setCopied] = useState(false);
  const [inspectorText, setInspectorText] = useState(signature.rawText);
  const [customActive, setCustomActive] = useState(false);

  useEffect(() => {
    if (!customActive) {
      setInspectorText(signature.rawText);
    }
  }, [signature.rawText, customActive]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inspectorText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  // Evaluate inspectorText with either full Linter or Tree Parser
  const isBlockFormat = inspectorText.includes('[') && inspectorText.includes(']');
  let lintChecks: LintCheck[] = [];
  let treeParseResult: {
    ok: boolean;
    canonical?: string;
    inverse?: string;
    polarity?: [number, number];
    polarityText?: string;
    ascii?: string;
    error?: string;
  } | null = null;

  if (isBlockFormat) {
    lintChecks = lintDeltaSignature(inspectorText);
  } else {
    try {
      const parsed = parseDeltaTree(inspectorText.trim());
      const pol = computeTreePolarity(parsed);
      treeParseResult = {
        ok: true,
        canonical: canonicalizeTree(parsed),
        inverse: canonicalizeTree(invertDeltaTree(parsed)),
        polarity: pol,
        polarityText: POLARITY_READINGS[`${pol[0]},${pol[1]}`] ?? 'Polaridad compuesta',
        ascii: renderTreeAscii(parsed).trimEnd(),
      };
    } catch (e) {
      treeParseResult = {
        ok: false,
        error: (e as Error).message,
      };
    }
  }

  const passedCount = lintChecks.filter((c) => c.ok).length;
  const allPassed = isBlockFormat
    ? lintChecks.length > 0 && passedCount === lintChecks.length
    : Boolean(treeParseResult?.ok);

  return (
    <div className="space-y-8">
      {/* Top 2-column split: Live Canonical Block & Tree/Polarity Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Editable Canonical Signature & Controls */}
        <div className="lg:col-span-7 bg-[#0f1420] border border-[#1e283d] rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">
                Firma Δ Canónica e Inspector del Linter
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Validación estricta bajo las 5 Invariantes (I1–I5), Token3 en Motion y Token4 en N/D/Context.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {customActive && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomActive(false);
                    setInspectorText(signature.rawText);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#151b2a] border border-[#2c3a59] rounded-md hover:border-cyan-500/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Sincronizar
                </button>
              )}
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-950 bg-cyan-400 rounded-md hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copiado' : 'Copiar Firma'}
              </button>
            </div>
          </div>

          <textarea
            value={inspectorText}
            onChange={(e) => {
              setCustomActive(true);
              setInspectorText(e.target.value);
            }}
            rows={12}
            spellCheck={false}
            aria-label="Editor e inspector de Firma Δ Canónica"
            className="w-full bg-[#080b11] border border-[#1e283d] focus:border-cyan-500 rounded-md p-3.5 font-mono text-xs leading-relaxed text-slate-200 outline-none resize-y tabular-nums"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400">Cargar patrón:</span>
              {Object.entries(PRESET_SIGNATURES).map(([label, text]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setCustomActive(true);
                    setInspectorText(text);
                  }}
                  className="px-2.5 py-1 text-xs font-mono text-slate-300 bg-[#151b2a] border border-[#1e283d] rounded hover:border-cyan-500/60 hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setCustomActive(true);
                  setInspectorText('Ξ { A { T { φc { F } } } }');
                }}
                className="px-2.5 py-1 text-xs font-mono text-slate-300 bg-[#151b2a] border border-[#1e283d] rounded hover:border-cyan-500/60 hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Árbol Simple
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums">
              {allPassed ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                  <ShieldCheck className="w-4 h-4" />
                  {isBlockFormat
                    ? `${passedCount}/${lintChecks.length} Invariantes aprobadas`
                    : 'Árbol Δ válido'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-amber-400 font-medium">
                  <AlertTriangle className="w-4 h-4" />
                  {isBlockFormat
                    ? `${passedCount}/${lintChecks.length} comprobaciones`
                    : 'Desviación de sintaxis'}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Linter Audit Log & AST Polarity Structure */}
        <div className="lg:col-span-5 bg-[#0f1420] border border-[#1e283d] rounded-lg p-5 space-y-5">
          <div>
            <h3 className="text-base font-semibold text-white">
              Diagnóstico Estructural y Polaridad
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-2.5 text-xs font-mono">
              <div className="flex items-center justify-between py-1.5 border-b border-[#1e283d]">
                <span className="text-slate-400">Polo Activo [N]</span>
                <span className="text-amber-300 text-right">{signature.nPolePlanets}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#1e283d]">
                <span className="text-slate-400">Polo Receptivo [D]</span>
                <span className="text-cyan-300 text-right">{signature.dPolePlanets}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#1e283d]">
                <span className="text-slate-400">Relación [Relation]</span>
                <span className="text-slate-100">{signature.relation}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#1e283d]">
                <span className="text-slate-400">Polaridad [N]</span>
                <span className="text-slate-100 tabular-nums">
                  [{signature.nPolarity.join(', ')}] · {signature.nPolarityLabel.split('(')[0].trim()}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#1e283d]">
                <span className="text-slate-400">Forma Canónica Ξ</span>
                <span className="text-cyan-300 truncate max-w-[230px]" title={signature.canonicalContext}>
                  {signature.canonicalContext}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-400">Inversa Dual</span>
                <span className="text-slate-300 truncate max-w-[230px]" title={signature.inverseContext}>
                  {signature.inverseContext}
                </span>
              </div>
            </div>
          </div>

          {/* Linter Results or Tree Output */}
          <div>
            <h4 className="text-xs font-semibold text-slate-300 mb-2">
              {isBlockFormat ? 'Auditoría del Linter Canónico' : 'Árbol de Contención (AST)'}
            </h4>
            {isBlockFormat ? (
              <div className="max-h-52 overflow-y-auto bg-[#080b11] border border-[#1e283d] rounded-md p-3 space-y-1.5 font-mono text-[11px] tabular-nums">
                {lintChecks.map((item, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-2 ${
                      item.ok ? 'text-slate-300' : 'text-red-400'
                    }`}
                  >
                    <span className={item.ok ? 'text-emerald-400 shrink-0' : 'text-red-400 shrink-0'}>
                      {item.ok ? '✓' : '✗'}
                    </span>
                    <span className="break-all">{item.desc}</span>
                  </div>
                ))}
              </div>
            ) : treeParseResult?.ok ? (
              <div className="bg-[#080b11] border border-[#1e283d] rounded-md p-3 font-mono text-xs text-slate-300 space-y-2">
                <div className="text-cyan-400">
                  Polaridad ({treeParseResult.polarity?.join(', ')}): {treeParseResult.polarityText}
                </div>
                <pre className="text-slate-300 leading-snug overflow-x-auto">{treeParseResult.ascii}</pre>
              </div>
            ) : (
              <div className="bg-[#080b11] border border-red-900/50 rounded-md p-3 font-mono text-xs text-red-400">
                ✗ {treeParseResult?.error}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 13-Dimensional Fisher-Rao State Vector Table */}
      <div className="bg-[#0f1420] border border-[#1e283d] rounded-lg p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h3 className="text-base font-semibold text-white">
            Vector de Estado en Σ = (0, 1)¹³ y Métrica Fisher-Rao
          </h3>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            g_ii(Σ_i) = 1 / (Σ_i · (1 − Σ_i)) · Cero dinámico π = {state.piBalance.toFixed(3)}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 lg:grid-cols-13 gap-2.5">
          {state.sigma13.map((item) => (
            <div
              key={item.dim}
              className="bg-[#080b11] border border-[#1e283d] rounded-md p-2.5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-cyan-400">{item.dim}</span>
                <span className="font-mono text-xs text-slate-200 tabular-nums">
                  {item.value.toFixed(2)}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full bg-[#151b2a] rounded-full overflow-hidden">
                <div
                  className="h-full bg-cyan-400 rounded-full transition-all duration-200"
                  style={{ width: `${Math.round(item.value * 100)}%` }}
                />
              </div>
              <div className="mt-2 text-[10px] text-slate-400 truncate" title={item.name}>
                {item.name}
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
                g={item.fisherRaoMetric.toFixed(1)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
