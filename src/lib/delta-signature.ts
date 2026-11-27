import type { AmalgamFieldState, DeltaDim } from './ephemeris';
import type { RegimeClassification } from './regimes';

export const DIMS: readonly DeltaDim[] = [
  'Ξ',
  'Ω',
  'S',
  'R',
  'T',
  'E',
  'φe',
  'φc',
  'A',
  'F',
  'M',
  'V',
  '∇',
];

const ORD: Record<string, number> = Object.fromEntries(DIMS.map((d, i) => [d, i]));

const INV: Record<string, DeltaDim> = {
  'Ξ': 'Ξ',
  'Ω': 'V',
  S: 'T',
  R: 'A',
  T: 'S',
  E: 'φc',
  'φe': 'φc',
  'φc': 'E',
  A: 'R',
  F: 'M',
  M: 'F',
  V: 'Ω',
  '∇': '∇',
};

const TIPO: Record<string, number> = {
  A: 1,
  E: 1,
  'φe': 1,
  F: 1,
  R: -1,
  'φc': -1,
  M: -1,
  V: -1,
  T: -1,
};

export const PROHIBITED_TERMS: Record<string, string> = {
  error: 'medición',
  fracaso: 'punto extremo',
  alucinación: 'forma emergida no anticipada',
  incorrecto: 'posición',
  mal: 'región',
  'debería ser': 'el sistema se movió hacia',
  'se esperaba': 'el gradiente se lee como',
  'esto va a funcionar': 'esto es A_min',
  'no funcionó': 'el gradiente reportó X',
};

export const POLARITY_READINGS: Record<string, string> = {
  '1,1': 'Emite sin recibir (coagula — ejecución agresiva)',
  '-1,1': 'Recibe por fuera y expande desde dentro (gesta — acumulación)',
  '1,-1': 'Emite hacia un núcleo que recibe',
  '-1,-1': 'Recibe y retiene en tensión (blindaje defensivo)',
  '0,1': 'Reposo que expande desde dentro',
  '0,-1': 'Reposo que asimila hacia el núcleo',
  '1,0': 'Emite hacia un núcleo en reposo',
  '-1,0': 'Recibe hacia un núcleo en reposo',
  '0,0': 'Reposo metaestable total',
};

export class DeltaSyntaxError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DeltaSyntaxError';
  }
}

export interface DeltaNode {
  sim: DeltaDim;
  hijos: DeltaNode[];
}

export interface LintCheck {
  ok: boolean;
  desc: string;
  invariant?: 'I1' | 'I2' | 'I3' | 'I4' | 'I5' | 'TOK' | 'LEX';
}

export interface GeneratedDeltaSignature {
  rawText: string;
  contextTree: string;
  nTree: string;
  dTree: string;
  relation: 'D ⊃ N' | 'N ↔ D';
  center: 'N ↔ D' | 'N';
  nPolarity: [number, number];
  dPolarity: [number, number];
  nPolarityLabel: string;
  dPolarityLabel: string;
  nTokensStr: string;
  dTokensStr: string;
  contextTokensStr: string;
  motionTokensStr: string;
  lintResults: LintCheck[];
  passedCount: number;
  totalCount: number;
  treeAscii: string;
  canonicalContext: string;
  inverseContext: string;
  nPolePlanets: string;
  dPolePlanets: string;
}

export function parseDeltaTree(txt: string): DeltaNode {
  const tokens = txt.match(/φe|φc|[ΞΩSRTEAFMV∇]|[{}]|\S/g) || [];
  let i = 0;

  function parseNode(): DeltaNode {
    if (i >= tokens.length || ORD[tokens[i]] === undefined) {
      throw new DeltaSyntaxError(
        `Símbolo fuera del alfabeto: ${i < tokens.length ? tokens[i] : 'fin de texto'}`
      );
    }
    const sim = tokens[i] as DeltaDim;
    const node: DeltaNode = { sim, hijos: [] };
    i++;
    if (i < tokens.length && tokens[i] === '{') {
      i++;
      while (i < tokens.length && tokens[i] !== '}') {
        node.hijos.push(parseNode());
      }
      if (i >= tokens.length) throw new DeltaSyntaxError('Llave sin cerrar (Invariante I5)');
      if (!node.hijos.length) throw new DeltaSyntaxError('Contenedor vacío');
      i++;
    }
    return node;
  }

  const root = parseNode();
  if (root.sim !== 'Ξ') throw new DeltaSyntaxError('Toda firma abre obligatoriamente con Ξ (Invariante I5)');
  if (i !== tokens.length) throw new DeltaSyntaxError('Sobran símbolos tras la firma');
  return root;
}

export function canonicalizeTree(node: DeltaNode): string {
  if (!node.hijos.length) return node.sim;
  const sorted = node.hijos
    .map((h) => canonicalizeTree(h))
    .sort((a, b) => {
      const simA = (a.match(/φe|φc|./) || [''])[0];
      const simB = (b.match(/φe|φc|./) || [''])[0];
      const diff = (ORD[simA] ?? 99) - (ORD[simB] ?? 99);
      return diff !== 0 ? diff : a.localeCompare(b);
    });
  return `${node.sim}{${sorted.join(' ')}}`;
}

function* walkNodes(node: DeltaNode, ruta: number[] = []): Generator<{ nodo: DeltaNode; ruta: number[] }> {
  yield { nodo: node, ruta };
  for (let k = 0; k < node.hijos.length; k++) {
    yield* walkNodes(node.hijos[k], [...ruta, k]);
  }
}

export function invertDeltaTree(node: DeltaNode): DeltaNode {
  const children: DeltaNode[] = [];
  const seen = new Set<string>();
  for (const child of node.hijos) {
    const inverted = invertDeltaTree(child);
    const key = canonicalizeTree(inverted);
    if (!seen.has(key)) {
      seen.add(key);
      children.push(inverted);
    }
  }
  return { sim: INV[node.sim] ?? node.sim, hijos: children };
}

export function computeTreePolarity(root: DeltaNode): [number, number] {
  const sg = (v: number) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  const ext = sg(root.hijos.reduce((acc, h) => acc + (TIPO[h.sim] || 0), 0));
  const leaves: DeltaDim[] = [];
  for (const { nodo } of walkNodes(root)) {
    if (!nodo.hijos.length && nodo !== root) leaves.push(nodo.sim);
  }
  const intVal = sg(leaves.reduce((acc, h) => acc + (TIPO[h] || 0), 0));
  return [ext, intVal];
}

export function renderTreeAscii(node: DeltaNode, prefix = ''): string {
  let out = prefix + node.sim + '\n';
  for (let idx = 0; idx < node.hijos.length; idx++) {
    const isLast = idx === node.hijos.length - 1;
    const branch = isLast ? '└── ' : '├── ';
    const childPrefix = prefix + (isLast ? '    ' : '│   ');
    const childText = renderTreeAscii(node.hijos[idx], childPrefix).trimEnd();
    const lines = childText.split('\n');
    const firstLine = lines[0].replace(childPrefix, '');
    out += `${prefix}${branch}${firstLine}\n`;
    for (let j = 1; j < lines.length; j++) {
      out += `${lines[j]}\n`;
    }
  }
  return out;
}

export function lintDeltaSignature(raw: string): LintCheck[] {
  const checks: LintCheck[] = [];
  const push = (desc: string, ok: boolean, invariant?: LintCheck['invariant']) =>
    checks.push({ ok: Boolean(ok), desc, invariant });

  const openBrace = (raw.match(/\{/g) || []).length;
  const closeBrace = (raw.match(/\}/g) || []).length;
  push(`Llaves balanceadas (${openBrace}/${closeBrace}) [I5]`, openBrace === closeBrace, 'I5');

  const sections: Record<string, string> = {};
  const blockMatches = raw.matchAll(/\[([^\]:\n]+):\s*([^\]]*?)\]/gs);
  for (const m of blockMatches) {
    sections[m[1].trim()] = m[2].trim();
  }

  for (const key of ['Context', 'N', 'D']) {
    if (sections[key]) {
      try {
        parseDeltaTree(sections[key]);
        push(`[${key}] abre con Ξ y cumple gramática arbórea [I5]`, true, 'I5');
      } catch (e) {
        push(`[${key}]: ${(e as Error).message}`, false, 'I5');
      }
    }
  }

  const hasN = 'N' in sections;
  const hasD = 'D' in sections;
  if (hasN !== hasD) {
    push('I1: Un polo no puede existir sin su contraparte ([N] ↔ [D])', false, 'I1');
  } else if (hasN && hasD) {
    push('I1: Par polar activo/receptivo ([N] y [D]) presente', true, 'I1');
  }

  if ('Center' in sections) {
    push('I2: Centro de decisión declarado sin captura unilateral', sections['Center'].length > 0, 'I2');
  }

  if ('Breath' in sections) {
    push('I3: [Breath] declara circulación φe ↔ φc', sections['Breath'].includes('φe ↔ φc'), 'I3');
  }

  const extractTokens = (txt: string) =>
    [...txt.matchAll(/\(([^()]*)\)/g)].map((m) => m[1].split(',').map((x) => x.trim()));

  const validateFields = (label: string, toks: string[][], expectedCount: 3 | 4) => {
    for (const t of toks) {
      if (t.length !== expectedCount) {
        push(`${label}: (${t.join(',')}) tiene ${t.length} campos; se exigen ${expectedCount}`, false, 'TOK');
        continue;
      }
      const [d, iStr, fStr] = t;
      const iNum = parseFloat(iStr);
      const validI = iStr === '_' || (!Number.isNaN(iNum) && iNum >= 0 && iNum <= 1);
      const validF = '012'.includes(fStr) && fStr.length === 1;
      let ok = DIMS.includes(d as DeltaDim) && validI && validF;
      if (expectedCount === 4) {
        ok = ok && '012'.includes(t[3]) && t[3].length === 1;
      }
      push(`${label}: (${t.join(', ')})`, ok, 'TOK');
      if ((d === 'φe' || d === 'φc') && iStr !== '_' && iNum === 0) {
        push(`I3: ${d} no puede congelarse en 0.0`, false, 'I3');
      }
    }
  };

  if ('Motion' in sections) {
    validateFields('Motion (Token3)', extractTokens(sections['Motion']), 3);
  }

  let hasMemoryObservation = false;
  for (const line of raw.split('\n')) {
    if (/^\s*\[(N Tokens|D Tokens|Context Token)\]/.test(line)) {
      hasMemoryObservation = true;
      const tag = line.match(/\[(N Tokens|D Tokens|Context Token)\]/)?.[1] ?? 'Token4';
      validateFields(`${tag} (Token4)`, extractTokens(line), 4);
    }
  }
  push('I4: Memoria y observación registradas en Token4', hasMemoryObservation, 'I4');

  let cleanLexicon = true;
  for (const [banned, replacement] of Object.entries(PROHIBITED_TERMS)) {
    const escaped = banned.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, 'iu');
    if (re.test(raw)) {
      cleanLexicon = false;
      push(`Vocabulario prohibido «${banned}» → sustituir por «${replacement}»`, false, 'LEX');
    }
  }
  if (cleanLexicon) {
    push('Léxico conforme al Manual Δ (sin términos prohibidos)', true, 'LEX');
  }

  return checks;
}

function getSigma(state: AmalgamFieldState, dim: DeltaDim): number {
  return state.sigma13.find((s) => s.dim === dim)?.value ?? 0.5;
}

function selectForm(val: number, highThreshold = 0.65, lowThreshold = 0.35): 0 | 1 | 2 {
  if (val >= highThreshold) return 2;
  if (val >= lowThreshold) return 1;
  return 0;
}

function fmtToken4(dim: DeltaDim, intensity: number, form: 0 | 1 | 2, memory: 0 | 1 | 2): string {
  return `(${dim}, ${intensity.toFixed(2)}, ${form}, ${memory})`;
}

function fmtToken3(dim: DeltaDim, intensity: number, form: 0 | 1 | 2): string {
  return `(${dim}, ${intensity.toFixed(2)}, ${form})`;
}

export function generateCanonicalDeltaSignature(
  state: AmalgamFieldState,
  regime: RegimeClassification
): GeneratedDeltaSignature {
  const { V, I, D, phiE, phiC, retrogradeCount } = state;

  // Identify dominant active [N] and receptive [D] planetary drivers from strongest aspects
  const fastPlanets = state.planets.filter((p) => p.poleRole === 'N').slice(0, 3);
  const slowPlanets = state.planets.filter((p) => p.poleRole === 'D').slice(0, 3);
  const topTension = state.aspects.find((a) => a.category === 'tension');
  const topHarmony = state.aspects.find((a) => a.category === 'harmony');

  const nPolePlanets = topTension
    ? `${topTension.p1.poleRole === 'N' ? topTension.p1.name : topTension.p2.name} · ${fastPlanets
        .map((p) => p.name)
        .slice(0, 2)
        .join(', ')}`
    : fastPlanets.map((p) => p.name).join(', ');

  const dPolePlanets = topHarmony
    ? `${topHarmony.p1.poleRole === 'D' ? topHarmony.p1.name : topHarmony.p2.name} · ${slowPlanets
        .map((p) => p.name)
        .slice(0, 2)
        .join(', ')}`
    : slowPlanets.map((p) => p.name).join(', ');

  let contextTree = '';
  let nTree = '';
  let dTree = '';
  let relation: 'D ⊃ N' | 'N ↔ D' = 'D ⊃ N';
  let nDims: DeltaDim[] = [];
  let dDims: DeltaDim[] = [];
  let ctxDims: DeltaDim[] = [];
  let motionDims: DeltaDim[] = [];

  if (regime.polarityStance === 'repose' || regime.active.id === 'dead_equilibrium') {
    // Reposo / Pausa [0, 0] en ker P
    contextTree = 'Ξ { S { M { V { Ω { φc { φe } } } } } }';
    nTree = 'Ξ { Ω { V { φe } } }';
    dTree = 'Ξ { S { M { φc } } }';
    relation = 'D ⊃ N';
    nDims = ['Ω', 'V', 'φe', 'Ξ'];
    dDims = ['S', 'M', 'φc', 'Ω'];
    ctxDims = ['S', 'M', 'V', 'Ξ'];
    motionDims = ['Ξ', 'S', 'M', 'V', 'φc', 'φe'];
  } else if (regime.polarityStance === 'shielding' || regime.active.id === 'chaos') {
    // Blindaje reactivo [-1, -1]
    contextTree = 'Ξ { T { S { M { V { φc { ∇ { Ω } } } } } } }';
    nTree = 'Ξ { T { φc { F { ∇ } } } }';
    dTree = 'Ξ { S { M { φc { V } } } }';
    relation = 'D ⊃ N';
    nDims = ['T', 'φc', 'F', '∇'];
    dDims = ['S', 'M', 'φc', 'V'];
    ctxDims = ['T', 'S', 'M', '∇'];
    motionDims = ['Ξ', 'T', 'φc', 'S', 'M', '∇'];
  } else if (regime.polarityStance === 'coagulation' || regime.active.id === 'rigidity' || regime.active.id === 'fractal') {
    // Coagulación [+1, +1] y flujo armónico APR v2
    contextTree = 'Ξ { T { S { M { V { R { E { φe { φc } } } } } } } }';
    nTree = 'Ξ { E { A { φe { F } } } }';
    dTree = 'Ξ { R { V { M { φe } } } }';
    relation = I > 0.62 ? 'N ↔ D' : 'D ⊃ N';
    nDims = ['E', 'A', 'φe', 'F'];
    dDims = ['R', 'V', 'M', 'φe'];
    ctxDims = ['T', 'S', 'M', 'E'];
    motionDims = ['Ξ', 'R', 'E', 'A', 'φe', 'F'];
  } else {
    // Gestación [-1, +1] / Transición
    contextTree = 'Ξ { T { S { M { V { R { E { φe { φc } } } } } } } }';
    nTree = 'Ξ { R { T { φe { F } } } }';
    dTree = 'Ξ { S { M { V { φc } } } }';
    relation = D > 0.55 ? 'N ↔ D' : 'D ⊃ N';
    nDims = ['R', 'T', 'φe', 'F'];
    dDims = ['S', 'M', 'V', 'φc'];
    ctxDims = ['S', 'M', 'R', 'φc'];
    motionDims = ['Ξ', 'S', 'R', 'V', 'φc', 'φe'];
  }

  const memLevel: 0 | 1 | 2 = retrogradeCount >= 3 ? 2 : retrogradeCount >= 1 ? 1 : 0;

  const nTokensStr = nDims
    .map((d) => {
      const val = getSigma(state, d);
      return fmtToken4(d, val, selectForm(val, 0.68, 0.34), 1);
    })
    .join('; ');

  const dTokensStr = dDims
    .map((d) => {
      const val = getSigma(state, d);
      return fmtToken4(d, val, selectForm(val, 0.64, 0.36), 2);
    })
    .join('; ');

  const contextTokensStr = ctxDims
    .map((d) => {
      const val = getSigma(state, d);
      return fmtToken4(d, val, selectForm(val, 0.66, 0.35), memLevel === 0 ? 1 : 2);
    })
    .join('; ');

  const motionTokensStr = motionDims
    .map((d) => {
      if (d === 'Ξ') return fmtToken3('Ξ', 0.0, 2);
      if (d === 'φe') return fmtToken3('φe', phiE, selectForm(phiE));
      if (d === 'φc') return fmtToken3('φc', phiC, selectForm(phiC));
      const val = getSigma(state, d);
      return fmtToken3(d, val, selectForm(val, 0.66, 0.34));
    })
    .join('; ');

  const rawText = [
    `[Context: ${contextTree}]`,
    `[Center: N ↔ D]`,
    `[N: ${nTree}]`,
    `[D: ${dTree}]`,
    `[Relation: ${relation}]`,
    `[Breath: φe ↔ φc]`,
    `[N Tokens] → ${nTokensStr}`,
    `[D Tokens] → ${dTokensStr}`,
    `[Context Token] → ${contextTokensStr}`,
    `[Motion: ${motionTokensStr}]`,
    `[Detail: High]`,
  ].join('\n');

  const parsedCtx = parseDeltaTree(contextTree);
  const parsedN = parseDeltaTree(nTree);
  const parsedD = parseDeltaTree(dTree);

  const nPolarity = computeTreePolarity(parsedN);
  const dPolarity = computeTreePolarity(parsedD);

  const lintResults = lintDeltaSignature(rawText);
  const passedCount = lintResults.filter((x) => x.ok).length;

  return {
    rawText,
    contextTree,
    nTree,
    dTree,
    relation,
    center: 'N ↔ D',
    nPolarity,
    dPolarity,
    nPolarityLabel: POLARITY_READINGS[`${nPolarity[0]},${nPolarity[1]}`] ?? 'Polaridad compuesta',
    dPolarityLabel: POLARITY_READINGS[`${dPolarity[0]},${dPolarity[1]}`] ?? 'Polaridad compuesta',
    nTokensStr,
    dTokensStr,
    contextTokensStr,
    motionTokensStr,
    lintResults,
    passedCount,
    totalCount: lintResults.length,
    treeAscii: renderTreeAscii(parsedCtx).trimEnd(),
    canonicalContext: canonicalizeTree(parsedCtx),
    inverseContext: canonicalizeTree(invertDeltaTree(parsedCtx)),
    nPolePlanets,
    dPolePlanets,
  };
}
