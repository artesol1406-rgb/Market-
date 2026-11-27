import {
  computeAmalgamState,
  type AmalgamFieldState,
  type AssetClass,
} from './ephemeris';
import { classifyRegime } from './regimes';
import type { ActionSignal, AminVerdict } from './decision-engine';

export type PredictiveHorizon = '24h' | '7d' | '30d';

export interface PredictivePoint {
  dateIso: string;
  label: string;
  shortLabel: string;
  tau: number;
  V: number;
  I: number;
  D: number;
  phiE: number;
  phiC: number;
  deltaP: number;
  piBalance: number;
  signal: ActionSignal;
  topAspectSummary: string;
}

export interface InflectionEvent {
  dateIso: string;
  dateLabel: string;
  aspectTitle: string;
  kind: 'SELL_PEAK' | 'BUY_VALLEY';
  tau: number;
  I: number;
  orbDeg: number;
  headline: string;
  narrative: string;
}

export interface PredictiveProjection {
  horizon: PredictiveHorizon;
  points: PredictivePoint[];
  inflectionDates: InflectionEvent[];
  nextBuyWindow: InflectionEvent | null;
  nextSellPeak: InflectionEvent | null;
  nextZeroCrossLabel: string | null;
  entryWindowText: string;
  takeProfitTargetText: string;
  invalidationRuleText: string;
}

const SPANISH_MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function formatSpanishDate(date: Date): string {
  const day = date.getUTCDate();
  const month = SPANISH_MONTHS[date.getUTCMonth()] ?? '';
  return `${day} de ${month}`;
}

function classifyPointSignal(state: AmalgamFieldState): ActionSignal {
  if (
    (state.V < 0.25 && state.I < 0.3) ||
    (state.tauTension < 0.3 && state.phiE < 0.3 && state.phiC < 0.3)
  ) {
    return 'PAUSAR';
  }
  if (
    state.tauTension > 0.7 &&
    (state.V > 0.72 || state.I < 0.45 || state.piBalance < 0.38)
  ) {
    return 'VENDER';
  }
  if (state.tauTension < 0.38 && state.I > 0.6 && state.deltaP >= -0.04) {
    return 'COMPRAR';
  }
  if (state.I > 0.58 && state.deltaP > 0.03 && state.tauTension < 0.54) {
    return 'COMPRAR';
  }
  if (state.tauTension > 0.66 && state.deltaP < -0.04) {
    return 'VENDER';
  }
  return 'PAUSAR';
}

function toPredictivePoint(
  date: Date,
  state: AmalgamFieldState,
  horizon: PredictiveHorizon
): PredictivePoint {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');

  const topAsp = state.aspects[0];
  const topAspectSummary = topAsp
    ? `${topAsp.name} ${topAsp.p1.name}-${topAsp.p2.name} (${topAsp.orb.toFixed(1)}°)`
    : 'Sin aspecto exacto';

  return {
    dateIso: date.toISOString(),
    label: horizon === '24h' ? `${mm}-${dd} ${hh}:00 UTC` : `${yyyy}-${mm}-${dd}`,
    shortLabel: horizon === '24h' ? `${hh}:00` : `${dd}/${mm}`,
    tau: state.tauTension,
    V: state.V,
    I: state.I,
    D: state.D,
    phiE: state.phiE,
    phiC: state.phiC,
    deltaP: state.deltaP,
    piBalance: state.piBalance,
    signal: classifyPointSignal(state),
    topAspectSummary,
  };
}

export function computePredictiveProjection(
  baseDate: Date,
  assetClass: AssetClass,
  maxOrb: number,
  horizon: PredictiveHorizon,
  currentVerdict?: AminVerdict
): PredictiveProjection {
  // 1. Sample horizon curve
  const points: PredictivePoint[] = [];
  const stepHours = horizon === '24h' ? 1 : horizon === '7d' ? 6 : 24;
  const totalSteps = horizon === '24h' ? 24 : horizon === '7d' ? 28 : 30;

  for (let i = 0; i <= totalSteps; i++) {
    const d = new Date(baseDate.getTime() + i * stepHours * 3600 * 1000);
    const st = computeAmalgamState(d, assetClass, maxOrb);
    points.push(toPredictivePoint(d, st, horizon));
  }

  // 2. Scan forward 30 days at 12-hour resolution for Key Inflection Dates
  const scanStates: Array<{ date: Date; state: AmalgamFieldState }> = [];
  for (let h = 12; h <= 30 * 24; h += 12) {
    const d = new Date(baseDate.getTime() + h * 3600 * 1000);
    scanStates.push({ date: d, state: computeAmalgamState(d, assetClass, maxOrb) });
  }

  let nextZeroCrossLabel: string | null = null;
  for (let i = 1; i < scanStates.length; i++) {
    const prev = scanStates[i - 1].state.deltaP;
    const curr = scanStates[i].state.deltaP;
    if ((prev < 0 && curr >= 0) || (prev >= 0 && curr < 0)) {
      nextZeroCrossLabel = `${formatSpanishDate(scanStates[i].date)} (ΔP ${prev >= 0 ? '+' : ''}${prev.toFixed(2)} → ${curr >= 0 ? '+' : ''}${curr.toFixed(2)})`;
      break;
    }
  }

  // Detect local tension peaks (SELL_PEAK) and harmonic resonance valleys (BUY_VALLEY)
  const rawInflections: InflectionEvent[] = [];
  for (let i = 1; i < scanStates.length - 1; i++) {
    const prev = scanStates[i - 1].state;
    const curr = scanStates[i].state;
    const next = scanStates[i + 1].state;
    const date = scanStates[i].date;
    const dateLabel = formatSpanishDate(date);

    const isTauPeak = curr.tauTension >= prev.tauTension && curr.tauTension > next.tauTension;
    const isTauValley = curr.tauTension <= prev.tauTension && curr.tauTension < next.tauTension;

    if (isTauPeak && (curr.tauTension >= 0.56 || curr.V >= 0.62)) {
      const hardAspect =
        curr.aspects.find((a) => a.category === 'tension') ?? curr.aspects[0];
      const aspectTitle = hardAspect
        ? `${hardAspect.name.toLowerCase()} ${hardAspect.p1.name}-${hardAspect.p2.name}`
        : 'pico de fricción APR';
      const orbDeg = hardAspect ? hardAspect.orb : 1.0;

      rawInflections.push({
        dateIso: date.toISOString(),
        dateLabel,
        aspectTitle,
        kind: 'SELL_PEAK',
        tau: curr.tauTension,
        I: curr.I,
        orbDeg,
        headline: `El ${dateLabel} se perfecciona ${aspectTitle} (τ = ${curr.tauTension.toFixed(2)})`,
        narrative: `Ventana crítica de venta / toma de ganancias antes de esa fecha (stop θ = ${curr.apr.invalidationAngleDeg.toFixed(1)}°).`,
      });
    } else if (isTauValley && (curr.tauTension <= 0.48 || curr.I >= 0.58)) {
      const harmonicAspect =
        curr.aspects.find((a) => a.category === 'harmony') ?? curr.aspects[0];
      const aspectTitle = harmonicAspect
        ? `${harmonicAspect.name.toLowerCase()} ${harmonicAspect.p1.name}-${harmonicAspect.p2.name}`
        : 'valle de resonancia armónica';
      const orbDeg = harmonicAspect ? harmonicAspect.orb : 1.0;

      rawInflections.push({
        dateIso: date.toISOString(),
        dateLabel,
        aspectTitle,
        kind: 'BUY_VALLEY',
        tau: curr.tauTension,
        I: curr.I,
        orbDeg,
        headline: `El ${dateLabel} ${aspectTitle} (I = ${curr.I.toFixed(2)}, τ = ${curr.tauTension.toFixed(2)})`,
        narrative: `Ventana de compra con alta probabilidad de expansión hacia fase φe (${curr.phiE.toFixed(2)}).`,
      });
    }
  }

  // Deduplicate events closer than 36 hours of the same kind, keeping the sharper extremum
  const inflectionDates: InflectionEvent[] = [];
  for (const ev of rawInflections) {
    const evTime = new Date(ev.dateIso).getTime();
    const existingIdx = inflectionDates.findIndex(
      (x) =>
        x.kind === ev.kind &&
        Math.abs(new Date(x.dateIso).getTime() - evTime) < 36 * 3600 * 1000
    );
    if (existingIdx === -1) {
      inflectionDates.push(ev);
    } else {
      const existing = inflectionDates[existingIdx];
      const shouldReplace =
        ev.kind === 'SELL_PEAK' ? ev.tau > existing.tau : ev.tau < existing.tau;
      if (shouldReplace) inflectionDates[existingIdx] = ev;
    }
  }

  // Fallback if 30d window is ultra-smooth: pick absolute max τ and min τ dates
  if (!inflectionDates.some((e) => e.kind === 'SELL_PEAK') && scanStates.length > 0) {
    const maxItem = [...scanStates].sort((a, b) => b.state.tauTension - a.state.tauTension)[0];
    const hardAspect =
      maxItem.state.aspects.find((a) => a.category === 'tension') ?? maxItem.state.aspects[0];
    const dateLabel = formatSpanishDate(maxItem.date);
    const aspectTitle = hardAspect
      ? `${hardAspect.name.toLowerCase()} ${hardAspect.p1.name}-${hardAspect.p2.name}`
      : 'cresta de tensión τ';
    inflectionDates.push({
      dateIso: maxItem.date.toISOString(),
      dateLabel,
      aspectTitle,
      kind: 'SELL_PEAK',
      tau: maxItem.state.tauTension,
      I: maxItem.state.I,
      orbDeg: hardAspect ? hardAspect.orb : 1.5,
      headline: `El ${dateLabel} máximo proyectado en ${aspectTitle} (τ = ${maxItem.state.tauTension.toFixed(2)})`,
      narrative: 'Punto de mayor fricción proyectada en la ventana de 30 días; vigilar toma de beneficios.',
    });
  }

  if (!inflectionDates.some((e) => e.kind === 'BUY_VALLEY') && scanStates.length > 0) {
    const minItem = [...scanStates].sort((a, b) => a.state.tauTension - b.state.tauTension)[0];
    const harmonicAspect =
      minItem.state.aspects.find((a) => a.category === 'harmony') ?? minItem.state.aspects[0];
    const dateLabel = formatSpanishDate(minItem.date);
    const aspectTitle = harmonicAspect
      ? `${harmonicAspect.name.toLowerCase()} ${harmonicAspect.p1.name}-${harmonicAspect.p2.name}`
      : 'mínimo de tensión armónica';
    inflectionDates.push({
      dateIso: minItem.date.toISOString(),
      dateLabel,
      aspectTitle,
      kind: 'BUY_VALLEY',
      tau: minItem.state.tauTension,
      I: minItem.state.I,
      orbDeg: harmonicAspect ? harmonicAspect.orb : 1.5,
      headline: `El ${dateLabel} valle óptimo en ${aspectTitle} (I = ${minItem.state.I.toFixed(2)}, τ = ${minItem.state.tauTension.toFixed(2)})`,
      narrative: 'Ventana de mínima fricción proyectada en los próximos 30 días.',
    });
  }

  inflectionDates.sort(
    (a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime()
  );

  const nextBuyWindow = inflectionDates.find((e) => e.kind === 'BUY_VALLEY') ?? null;
  const nextSellPeak = inflectionDates.find((e) => e.kind === 'SELL_PEAK') ?? null;

  const baseState = computeAmalgamState(baseDate, assetClass, maxOrb);
  const baseRegime = classifyRegime(baseState);
  const sig = currentVerdict?.actionSignal ?? classifyPointSignal(baseState);
  const invTau = currentVerdict?.invalidationTau ?? 0.55;

  const entryWindowText =
    sig === 'COMPRAR'
      ? `Ventana alcista abierta durante las próximas 48 horas (régimen ${baseRegime.active.name}, φe = ${baseState.phiE.toFixed(2)}).`
      : sig === 'VENDER'
      ? 'Ventana activa de distribución / cobertura inmediata antes de mayor contracción φc.'
      : nextBuyWindow
      ? `En espera (100% Cash). Próxima ventana armónica proyectada el ${nextBuyWindow.dateLabel} (${nextBuyWindow.aspectTitle}).`
      : 'Esperar cruce por cero de la respiración ΔP en liquidez.';

  const takeProfitTargetText =
    sig === 'VENDER'
      ? nextBuyWindow
        ? `Cerrar cortos / rotar al llegar al valle del ${nextBuyWindow.dateLabel} (cuando ${nextBuyWindow.aspectTitle} reduzca τ a ${nextBuyWindow.tau.toFixed(2)}).`
        : 'Mantener cobertura hasta que τ descienda por debajo de 0.45.'
      : nextSellPeak
      ? `Proyectado para el ${nextSellPeak.dateLabel} (cuando ${nextSellPeak.aspectTitle} eleve τ a ${nextSellPeak.tau.toFixed(2)}).`
      : 'Realizar toma de beneficios en la próxima cresta de expansión φe.';

  const invalidationRuleText =
    sig === 'VENDER'
      ? `Si la tensión τ cae por debajo de ${invTau.toFixed(2)} con ΔP > +0.05, cerrar cobertura y pasar a PAUSAR (Ξ).`
      : `Si la tensión τ supera ${invTau.toFixed(2)} de forma anticipada (stop θ = ${baseState.apr.invalidationAngleDeg.toFixed(1)}°), cerrar y pasar a PAUSAR (Ξ) en 100% Cash.`;

  return {
    horizon,
    points,
    inflectionDates: inflectionDates.slice(0, 6),
    nextBuyWindow,
    nextSellPeak,
    nextZeroCrossLabel,
    entryWindowText,
    takeProfitTargetText,
    invalidationRuleText,
  };
}
