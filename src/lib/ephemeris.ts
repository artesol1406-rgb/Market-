import { computeAprState, type AprState } from './apr';

export type AssetClass = 'indices' | 'crypto' | 'commodities';

export interface AssetProfile {
  id: AssetClass;
  label: string;
  reference: string;
  description: string;
  weights: Record<PlanetId, number>;
}

export type PlanetId =
  | 'sun'
  | 'moon'
  | 'mercury'
  | 'venus'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune'
  | 'pluto';

export type PoleRole = 'N' | 'D';

export interface PlanetPosition {
  id: PlanetId;
  name: string;
  glyph: string;
  poleRole: PoleRole; // N = A/S active emitter, D = R/D structural container
  longitude: number; // 0..360
  speed: number; // deg/day
  retrograde: boolean;
  sign: string;
  signGlyph: string;
  degreeInSign: number;
  weight: number;
}

export type AspectCategory = 'tension' | 'harmony';

export interface PlanetaryAspect {
  id: string;
  p1: PlanetPosition;
  p2: PlanetPosition;
  type: 'conjunction' | 'sextile' | 'square' | 'trine' | 'opposition';
  name: string;
  symbol: string;
  exactAngle: 0 | 60 | 90 | 120 | 180;
  actualAngle: number;
  orb: number;
  tightness: number; // 0..1 (1 = exact)
  category: AspectCategory;
  strength: number;
  vWeight: number;
  iWeight: number;
  dWeight: number;
  tauIJ: number; // APR directional tension sin^2(theta_ij)
  thetaIJ: number; // APR principal angle arcsin(sqrt(tau_ij)) in deg
}

export type DeltaDim =
  | 'Ξ'
  | 'Ω'
  | 'S'
  | 'R'
  | 'T'
  | 'E'
  | 'φe'
  | 'φc'
  | 'A'
  | 'F'
  | 'M'
  | 'V'
  | '∇';

export interface SigmaDimensionState {
  dim: DeltaDim;
  name: string;
  value: number; // (0, 1)
  fisherRaoMetric: number; // 1 / (s * (1 - s))
}

export const EXPAND_THRESHOLD = 0.45;
export const CONTRACT_THRESHOLD = 0.92;

export interface AmalgamFieldState {
  timestamp: string;
  assetClass: AssetClass;
  maxOrb: number;
  planets: PlanetPosition[];
  aspects: PlanetaryAspect[];
  V: number; // Volatilidad / Tensión [0, 1]
  I: number; // Información / Coherencia [0, 1]
  D: number; // Diversidad / Dispersión [0, 1]
  phiE: number; // Expansión φe (0, 1)
  phiC: number; // Contracción φc (0, 1)
  deltaP: number; // ΔP = φe - φc
  expandActive: boolean; // phiE >= 0.45
  contractCritical: boolean; // phiC >= 0.92
  curvature: number; // ∇ densidad del pliegue local
  amalgama: number; // √(A · B) + ∇
  piBalance: number; // π cero dinámico ∈ (0, 1)
  zeroCancellation: number; // value(Ξ) = π · R/D - (1 - π) · A/S
  activeImpulseAS: number; // Polo Activo A/S
  receptiveContainerRD: number; // Polo Receptivo R/D
  tauTension: number; // τ tensión para stop adaptativo
  retrogradeCount: number;
  sigma13: SigmaDimensionState[];
  apr: AprState;
}

export interface TimeSeriesPoint {
  dateIso: string;
  label: string;
  V: number;
  I: number;
  D: number;
  deltaP: number;
  phiE: number;
  phiC: number;
}

const SIGNS = [
  { name: 'Aries', glyph: '♈' },
  { name: 'Tauro', glyph: '♉' },
  { name: 'Géminis', glyph: '♊' },
  { name: 'Cáncer', glyph: '♋' },
  { name: 'Leo', glyph: '♌' },
  { name: 'Virgo', glyph: '♍' },
  { name: 'Libra', glyph: '♎' },
  { name: 'Escorpio', glyph: '♏' },
  { name: 'Sagitario', glyph: '♐' },
  { name: 'Capricornio', glyph: '♑' },
  { name: 'Acuario', glyph: '♒' },
  { name: 'Piscis', glyph: '♓' },
];

export const ASSET_PROFILES: Record<AssetClass, AssetProfile> = {
  indices: {
    id: 'indices',
    label: 'Índices Tradicionales',
    reference: 'S&P 500 · Nasdaq 100',
    description: 'Calibración macroeconómica con mayor peso en ciclos solares, Júpiter y Saturno.',
    weights: {
      sun: 1.15,
      moon: 0.85,
      mercury: 0.90,
      venus: 0.95,
      mars: 1.05,
      jupiter: 1.30,
      saturn: 1.35,
      uranus: 1.10,
      neptune: 0.90,
      pluto: 1.15,
    },
  },
  crypto: {
    id: 'crypto',
    label: 'Criptomonedas',
    reference: 'Bitcoin (BTC) · Ethereum (ETH)',
    description: 'Alta sensibilidad a rupturas uranianas, ciclos lunares/mercuriales y cuadraturas rápidas.',
    weights: {
      sun: 0.95,
      moon: 1.25,
      mercury: 1.20,
      venus: 0.85,
      mars: 1.25,
      jupiter: 1.10,
      saturn: 1.05,
      uranus: 1.40,
      neptune: 1.00,
      pluto: 1.20,
    },
  },
  commodities: {
    id: 'commodities',
    label: 'Materias Primas',
    reference: 'Oro (XAU) · Petróleo WTI',
    description: 'Ponderación enfocada en energía física (Marte, Sol), escasez estructural (Saturno) y valor (Venus).',
    weights: {
      sun: 1.25,
      moon: 0.90,
      mercury: 0.80,
      venus: 1.20,
      mars: 1.30,
      jupiter: 1.10,
      saturn: 1.30,
      uranus: 0.95,
      neptune: 1.05,
      pluto: 1.15,
    },
  },
};

const PLANET_META: Array<{
  id: PlanetId;
  name: string;
  glyph: string;
  poleRole: PoleRole;
}> = [
  { id: 'sun', name: 'Sol', glyph: '☉', poleRole: 'N' },
  { id: 'moon', name: 'Luna', glyph: '☽', poleRole: 'N' },
  { id: 'mercury', name: 'Mercurio', glyph: '☿', poleRole: 'N' },
  { id: 'venus', name: 'Venus', glyph: '♀', poleRole: 'N' },
  { id: 'mars', name: 'Marte', glyph: '♂', poleRole: 'N' },
  { id: 'jupiter', name: 'Júpiter', glyph: '♃', poleRole: 'D' },
  { id: 'saturn', name: 'Saturno', glyph: '♄', poleRole: 'D' },
  { id: 'uranus', name: 'Urano', glyph: '♅', poleRole: 'D' },
  { id: 'neptune', name: 'Neptuno', glyph: '♆', poleRole: 'D' },
  { id: 'pluto', name: 'Plutón', glyph: '♇', poleRole: 'D' },
];

const ASPECT_DEFS: Array<{
  type: PlanetaryAspect['type'];
  name: string;
  symbol: string;
  angle: 0 | 60 | 90 | 120 | 180;
  category: AspectCategory;
  vFactor: number;
  iFactor: number;
  dFactor: number;
}> = [
  { type: 'conjunction', name: 'Conjunción', symbol: '☌', angle: 0, category: 'harmony', vFactor: 0.15, iFactor: 0.92, dFactor: 0.10 },
  { type: 'sextile', name: 'Sextil', symbol: '⚹', angle: 60, category: 'harmony', vFactor: 0.10, iFactor: 0.72, dFactor: 0.35 },
  { type: 'square', name: 'Cuadratura', symbol: '□', angle: 90, category: 'tension', vFactor: 0.90, iFactor: 0.12, dFactor: 0.45 },
  { type: 'trine', name: 'Trígono', symbol: '△', angle: 120, category: 'harmony', vFactor: 0.08, iFactor: 0.90, dFactor: 0.25 },
  { type: 'opposition', name: 'Oposición', symbol: '☍', angle: 180, category: 'tension', vFactor: 0.80, iFactor: 0.15, dFactor: 0.80 },
];

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function shortestAngularDiff(a: number, b: number): number {
  const diff = Math.abs(normalizeDeg(a) - normalizeDeg(b));
  return diff > 180 ? 360 - diff : diff;
}

function clamp(val: number, min = 0.01, max = 0.99): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Autonomous Julian Day & Centuries since J2000.0 (2000-01-01T12:00:00Z)
 */
function dateToJulianDaysJ2000(date: Date): number {
  const unixMs = date.getTime();
  const jd = unixMs / 86400000 + 2440587.5;
  return jd - 2451545.0; // days since J2000.0
}

/**
 * Solves Kepler's Equation M = E - e*sin(E) iteratively (Newton-Raphson)
 */
function solveKepler(Mdeg: number, e: number): number {
  const M = normalizeDeg(Mdeg) * DEG2RAD;
  let E = M + e * Math.sin(M) * (1 + e * Math.cos(M));
  for (let iter = 0; iter < 6; iter++) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-8) break;
  }
  return E;
}

interface OrbitalElements {
  N: [number, number]; // Longitude of ascending node (deg, deg/day)
  i: [number, number]; // Inclination (deg, deg/day)
  w: [number, number]; // Argument of perihelion (deg, deg/day)
  a: number; // Semi-major axis (AU)
  e: [number, number]; // Eccentricity
  M: [number, number]; // Mean anomaly (deg, deg/day)
}

// Autonomous J2000 Keplerian elements (Schlyter / JPL low-precision analytical series)
const ORBITAL_ELEMENTS: Record<Exclude<PlanetId, 'sun' | 'moon' | 'pluto'>, OrbitalElements> = {
  mercury: {
    N: [48.3313, 3.24587e-5],
    i: [7.0047, 5.0e-8],
    w: [29.1241, 1.01444e-5],
    a: 0.387098,
    e: [0.205635, 5.59e-10],
    M: [168.6562, 4.0923344368],
  },
  venus: {
    N: [76.6799, 2.4659e-5],
    i: [3.3946, 2.75e-8],
    w: [54.891, 1.38374e-5],
    a: 0.72333,
    e: [0.006773, -1.302e-9],
    M: [48.0052, 1.6021302244],
  },
  mars: {
    N: [49.5574, 2.11081e-5],
    i: [1.8497, -1.78e-8],
    w: [286.5016, 2.92961e-5],
    a: 1.523688,
    e: [0.093405, 2.516e-9],
    M: [18.6021, 0.5240207766],
  },
  jupiter: {
    N: [100.4542, 2.76854e-5],
    i: [1.303, -1.557e-7],
    w: [273.8777, 1.64505e-5],
    a: 5.20256,
    e: [0.048498, 4.469e-9],
    M: [19.895, 0.0830853001],
  },
  saturn: {
    N: [113.6634, 2.3898e-5],
    i: [2.4886, -1.081e-7],
    w: [339.3939, 2.97661e-5],
    a: 9.55475,
    e: [0.055546, -9.499e-9],
    M: [316.967, 0.0334442282],
  },
  uranus: {
    N: [74.0005, 1.3978e-5],
    i: [0.7733, 1.9e-8],
    w: [96.6612, 3.0565e-5],
    a: 19.18171,
    e: [0.047318, 7.45e-9],
    M: [142.5905, 0.011725806],
  },
  neptune: {
    N: [131.7806, 3.0173e-5],
    i: [1.77, -2.55e-7],
    w: [272.8461, -6.027e-6],
    a: 30.05826,
    e: [0.008606, 2.15e-9],
    M: [260.2471, 0.005995147],
  },
};

function computeEarthHeliocentric(d: number): { x: number; y: number; sunLon: number } {
  // Sun orbital elements relative to Earth at J2000 (epoch 2000.0 Jan 1.5 -> d)
  const w = 282.9404 + 4.70935e-5 * d;
  const e = 0.016709 - 1.151e-9 * d;
  const M = normalizeDeg(356.047 + 0.9856002585 * d);
  const E = solveKepler(M, e);
  const xv = Math.cos(E) - e;
  const yv = Math.sqrt(1 - e * e) * Math.sin(E);
  const v = Math.atan2(yv, xv) * RAD2DEG;
  const r = Math.hypot(xv, yv);
  const sunLon = normalizeDeg(v + w);
  // Earth heliocentric coordinates are opposite to Sun geocentric
  const earthLonRad = normalizeDeg(sunLon + 180) * DEG2RAD;
  return {
    x: r * Math.cos(earthLonRad),
    y: r * Math.sin(earthLonRad),
    sunLon,
  };
}

function computeMoonLongitude(d: number): number {
  const N = normalizeDeg(125.1228 - 0.0529538083 * d);
  const i = 5.1454;
  const w = normalizeDeg(318.0634 + 0.1643573223 * d);
  const a = 60.2666; // Earth radii
  const e = 0.0549;
  const M = normalizeDeg(115.3654 + 13.0649929509 * d);

  const E = solveKepler(M, e);
  const xv = a * (Math.cos(E) - e);
  const yv = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const v = Math.atan2(yv, xv) * RAD2DEG;
  const r = Math.hypot(xv, yv);

  const Nrad = N * DEG2RAD;
  const irad = i * DEG2RAD;
  const vwRad = (v + w) * DEG2RAD;

  const xh = r * (Math.cos(Nrad) * Math.cos(vwRad) - Math.sin(Nrad) * Math.sin(vwRad) * Math.cos(irad));
  const yh = r * (Math.sin(Nrad) * Math.cos(vwRad) + Math.cos(Nrad) * Math.sin(vwRad) * Math.cos(irad));
  let lon = normalizeDeg(Math.atan2(yh, xh) * RAD2DEG);

  // Key lunar perturbations (Evection, Variation, Annual Equation)
  const Ms = normalizeDeg(356.047 + 0.9856002585 * d);
  const Ls = normalizeDeg(282.9404 + 4.70935e-5 * d + Ms);
  const Lm = normalizeDeg(N + w + M);
  const D = Lm - Ls;
  const F = Lm - N;

  lon +=
    -1.274 * Math.sin((M - 2 * D) * DEG2RAD) +
    0.658 * Math.sin(2 * D * DEG2RAD) -
    0.186 * Math.sin(Ms * DEG2RAD) -
    0.059 * Math.sin((2 * M - 2 * D) * DEG2RAD) -
    0.057 * Math.sin((M - 2 * D + Ms) * DEG2RAD) +
    0.053 * Math.sin((M + 2 * D) * DEG2RAD) +
    0.046 * Math.sin((2 * D - Ms) * DEG2RAD) +
    0.041 * Math.sin((M - Ms) * DEG2RAD) -
    0.035 * Math.sin(D * DEG2RAD) -
    0.031 * Math.sin((M + Ms) * DEG2RAD) -
    0.015 * Math.sin((2 * F - 2 * D) * DEG2RAD);

  return normalizeDeg(lon);
}

function computePlutoLongitude(d: number, earth: { x: number; y: number }): number {
  // Meeus / Schlyter empirical Pluto analytical series (valid 1800-2100)
  const S = (50.03 + 0.033459652 * d) * DEG2RAD;
  const P = (238.95 + 0.003968789 * d) * DEG2RAD;
  const lonecl =
    238.9508 +
    0.00400703 * d -
    19.799 * Math.sin(P) +
    19.848 * Math.cos(P) +
    0.897 * Math.sin(2 * P) -
    4.956 * Math.cos(2 * P) +
    0.61 * Math.sin(3 * P) +
    1.211 * Math.cos(3 * P) -
    0.341 * Math.sin(4 * P) -
    0.19 * Math.cos(4 * P) +
    0.128 * Math.sin(5 * P) -
    0.034 * Math.cos(5 * P) -
    0.038 * Math.sin(6 * P) +
    0.031 * Math.cos(6 * P) +
    0.02 * Math.sin(S - P) -
    0.01 * Math.cos(S - P);
  const latecl =
    -3.9082 -
    5.453 * Math.sin(P) -
    14.975 * Math.cos(P) +
    3.527 * Math.sin(2 * P) +
    1.673 * Math.cos(2 * P) -
    1.051 * Math.sin(3 * P) +
    0.328 * Math.cos(3 * P) +
    0.179 * Math.sin(4 * P) -
    0.292 * Math.cos(4 * P) +
    0.019 * Math.sin(5 * P) +
    0.1 * Math.cos(5 * P) -
    0.031 * Math.sin(6 * P) -
    0.026 * Math.cos(6 * P);
  const r =
    40.72 +
    6.68 * Math.sin(P) +
    6.9 * Math.cos(P) -
    1.18 * Math.sin(2 * P) -
    0.03 * Math.cos(2 * P) +
    0.15 * Math.sin(3 * P) -
    0.14 * Math.cos(3 * P);

  const lonRad = lonecl * DEG2RAD;
  const latRad = latecl * DEG2RAD;
  const xh = r * Math.cos(lonRad) * Math.cos(latRad);
  const yh = r * Math.sin(lonRad) * Math.cos(latRad);
  return normalizeDeg(Math.atan2(yh - earth.y, xh - earth.x) * RAD2DEG);
}

function computeAutonomousLongitude(id: PlanetId, d: number): number {
  const earth = computeEarthHeliocentric(d);
  if (id === 'sun') return earth.sunLon;
  if (id === 'moon') return computeMoonLongitude(d);
  if (id === 'pluto') return computePlutoLongitude(d, earth);

  const el = ORBITAL_ELEMENTS[id];
  const N = normalizeDeg(el.N[0] + el.N[1] * d) * DEG2RAD;
  const i = (el.i[0] + el.i[1] * d) * DEG2RAD;
  const w = normalizeDeg(el.w[0] + el.w[1] * d);
  const e = el.e[0] + el.e[1] * d;
  const M = normalizeDeg(el.M[0] + el.M[1] * d);

  const E = solveKepler(M, e);
  const xv = el.a * (Math.cos(E) - e);
  const yv = el.a * Math.sqrt(1 - e * e) * Math.sin(E);
  const v = Math.atan2(yv, xv) * RAD2DEG;
  const r = Math.hypot(xv, yv);

  const vwRad = normalizeDeg(v + w) * DEG2RAD;
  const xh = r * (Math.cos(N) * Math.cos(vwRad) - Math.sin(N) * Math.sin(vwRad) * Math.cos(i));
  const yh = r * (Math.sin(N) * Math.cos(vwRad) + Math.cos(N) * Math.sin(vwRad) * Math.cos(i));

  let lonHelio = normalizeDeg(Math.atan2(yh, xh) * RAD2DEG);

  // Great Jupiter-Saturn inequality & Uranus perturbation corrections
  if (id === 'jupiter' || id === 'saturn' || id === 'uranus') {
    const Mj = normalizeDeg(19.895 + 0.0830853001 * d) * DEG2RAD;
    const Ms = normalizeDeg(316.967 + 0.0334442282 * d) * DEG2RAD;
    const Mu = normalizeDeg(142.5905 + 0.011725806 * d) * DEG2RAD;
    if (id === 'jupiter') {
      lonHelio += -0.332 * Math.sin(2 * Mj - 5 * Ms - 67.6 * DEG2RAD) - 0.056 * Math.sin(2 * Mj - 2 * Ms + 21 * DEG2RAD);
    } else if (id === 'saturn') {
      lonHelio += 0.812 * Math.sin(2 * Mj - 5 * Ms - 67.6 * DEG2RAD) - 0.229 * Math.cos(2 * Mj - 4 * Ms - 2 * DEG2RAD);
    } else if (id === 'uranus') {
      lonHelio += 0.04 * Math.sin(Ms - 2 * Mu + 6 * DEG2RAD) + 0.035 * Math.sin(Ms - 3 * Mu + 33 * DEG2RAD);
    }
  }

  const lonHelioRad = lonHelio * DEG2RAD;
  const xg = r * Math.cos(lonHelioRad) - earth.x;
  const yg = r * Math.sin(lonHelioRad) - earth.y;
  return normalizeDeg(Math.atan2(yg, xg) * RAD2DEG);
}

export function computeAmalgamState(
  date: Date,
  assetClass: AssetClass = 'indices',
  maxOrb = 5
): AmalgamFieldState {
  const profile = ASSET_PROFILES[assetClass];
  const d0 = dateToJulianDaysJ2000(date);
  const dtDays = 0.25; // 6h finite difference for exact instantaneous velocity

  const planets: PlanetPosition[] = PLANET_META.map((meta) => {
    const lon1 = computeAutonomousLongitude(meta.id, d0);
    const lon2 = computeAutonomousLongitude(meta.id, d0 + dtDays);
    let delta = lon2 - lon1;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const speed = delta / dtDays;
    const signIndex = Math.floor(lon1 / 30) % 12;
    const signInfo = SIGNS[signIndex];

    return {
      id: meta.id,
      name: meta.name,
      glyph: meta.glyph,
      poleRole: meta.poleRole,
      longitude: lon1,
      speed,
      retrograde: speed < 0,
      sign: signInfo.name,
      signGlyph: signInfo.glyph,
      degreeInSign: lon1 % 30,
      weight: profile.weights[meta.id],
    };
  });

  // Compute t - 24h planetary longitudes for Frobenius memory rho(t, t-1)
  const prevPlanets = PLANET_META.map((meta) => ({
    id: meta.id,
    name: meta.name,
    glyph: meta.glyph,
    longitude: computeAutonomousLongitude(meta.id, d0 - 1),
    weight: profile.weights[meta.id],
  }));

  const apr = computeAprState(planets, prevPlanets);

  const aspects: PlanetaryAspect[] = [];
  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      const p1 = planets[i];
      const p2 = planets[j];
      const actualAngle = shortestAngularDiff(p1.longitude, p2.longitude);
      const tauIJ = apr.tauMatrix[i][j];
      const thetaIJ = apr.thetaMatrixDeg[i][j];

      for (const def of ASPECT_DEFS) {
        const orb = Math.abs(actualAngle - def.angle);
        if (orb <= maxOrb) {
          const tightness = 1 - orb / maxOrb;
          const orbitalCurve = 0.35 + 0.65 * Math.pow(tightness, 1.35);
          const crossPoleBoost = p1.poleRole !== p2.poleRole ? 1.12 : 1.0;

          const isMaleficConjunction =
            def.type === 'conjunction' &&
            ['mars', 'saturn', 'uranus', 'pluto'].includes(p1.id) &&
            ['mars', 'saturn', 'uranus', 'pluto', 'sun', 'moon'].includes(p2.id);

          const category: AspectCategory = isMaleficConjunction ? 'tension' : def.category;
          const baseWeight = orbitalCurve * Math.sqrt(p1.weight * p2.weight) * crossPoleBoost;

          const vWeight = baseWeight * (isMaleficConjunction ? 0.72 : def.vFactor);
          const iWeight = baseWeight * (isMaleficConjunction ? 0.35 : def.iFactor);
          const dWeight = baseWeight * def.dFactor;
          const strength = baseWeight * (category === 'tension' ? def.vFactor : def.iFactor);

          aspects.push({
            id: `${p1.id}-${def.type}-${p2.id}`,
            p1,
            p2,
            type: def.type,
            name: def.name,
            symbol: def.symbol,
            exactAngle: def.angle,
            actualAngle,
            orb,
            tightness,
            category,
            strength,
            vWeight,
            iWeight,
            dWeight,
            tauIJ,
            thetaIJ,
          });
          break;
        }
      }
    }
  }

  aspects.sort((a, b) => b.strength - a.strength);

  let rawV = 0;
  let rawI = 0;
  let rawDFromAspects = 0;
  for (const asp of aspects) {
    rawV += asp.vWeight;
    rawI += asp.iWeight;
    rawDFromAspects += asp.dWeight;
  }

  const retrogradeCount = planets.filter((p) => p.retrograde).length;
  const retrogradeFriction = retrogradeCount * 0.14;

  const V = clamp(1 - Math.exp(-(rawV + retrogradeFriction) / 4.8), 0.04, 0.98);
  const I = clamp(1 - Math.exp(-(rawI + 0.35) / 4.9), 0.05, 0.97);

  // Shannon angular dispersion + retrograde/opposition diversity
  const bins = new Array<number>(12).fill(0);
  for (const p of planets) {
    const idx = Math.floor(p.longitude / 30) % 12;
    bins[idx] += p.weight;
  }
  const totalWeight = bins.reduce((acc, v) => acc + v, 0);
  let entropy = 0;
  for (const b of bins) {
    if (b > 0) {
      const prob = b / totalWeight;
      entropy -= prob * Math.log(prob);
    }
  }
  const angularDispersion = entropy / Math.log(10);
  const D = clamp(
    angularDispersion * 0.68 + (retrogradeCount / 10) * 0.22 + Math.min(0.25, rawDFromAspects * 0.08),
    0.12,
    0.96
  );

  // Market Breathing calibrated with EXPAND = 0.45 and CONTRACT = 0.92
  const directRatio = (planets.length - retrogradeCount) / planets.length;
  const phiE = clamp(0.18 + 0.56 * I + 0.22 * directRatio - 0.12 * V, 0.06, 0.96);
  const phiC = clamp(0.16 + 0.62 * V + 0.22 * (retrogradeCount / 5) - 0.10 * I, 0.06, 0.97);
  const deltaP = Number((phiE - phiC).toFixed(4));

  // Poles A/S (Activo/Impulso) and R/D (Receptivo/Contenedor)
  const fastTensionOrFlow = aspects
    .filter((a) => a.p1.poleRole === 'N' || a.p2.poleRole === 'N')
    .reduce((acc, a) => acc + a.strength, 0);
  const slowContainment = aspects
    .filter((a) => a.p1.poleRole === 'D' || a.p2.poleRole === 'D')
    .reduce((acc, a) => acc + a.strength, 0);

  const activeImpulseAS = clamp(0.25 + I * 0.48 + Math.min(0.28, fastTensionOrFlow * 0.07), 0.1, 0.96);
  const receptiveContainerRD = clamp(0.25 + (1 - D) * 0.25 + V * 0.35 + Math.min(0.24, slowContainment * 0.06), 0.1, 0.96);

  // Curvature ∇, Amalgama = √(A · B) + ∇, Dynamic Zero π & value(Ξ)
  const curvature = clamp(
    Math.abs(V - I) * 0.45 + (aspects.length > 0 ? aspects[0].tightness * 0.22 : 0.08),
    0.05,
    0.95
  );
  const amalgama = Number((Math.sqrt(activeImpulseAS * receptiveContainerRD) + curvature * 0.35).toFixed(4));
  const piBalance = clamp(phiE / (phiE + phiC), 0.08, 0.92);
  const zeroCancellation = Number(
    (piBalance * receptiveContainerRD - (1 - piBalance) * activeImpulseAS).toFixed(4)
  );
  const tauTension = Number(clamp(V * 0.56 + apr.meanTau * 0.24 + phiC * 0.20, 0.05, 0.98).toFixed(4));

  // 13 Canonical Dimensions Σ ∈ (0, 1)^13
  const rawDims: Array<{ dim: DeltaDim; name: string; val: number }> = [
    { dim: 'Ξ', name: 'Pausa / Intervalo', val: clamp(1 - Math.abs(deltaP) * 0.6 - V * 0.25, 0.12, 0.92) },
    { dim: 'Ω', name: 'Indistinción / Origen', val: clamp(D * 0.72 + (1 - I) * 0.2, 0.1, 0.94) },
    { dim: 'S', name: 'Sistema / Contenedor', val: receptiveContainerRD },
    { dim: 'R', name: 'Relación / Vínculo', val: clamp(I * 0.75 + (1 - D) * 0.2, 0.1, 0.95) },
    { dim: 'T', name: 'Tensión / Diferencia', val: tauTension },
    { dim: 'E', name: 'Expansión / Flujo', val: clamp(I * 0.68 + phiE * 0.28, 0.1, 0.96) },
    { dim: 'φe', name: 'Phi Expansivo', val: phiE },
    { dim: 'φc', name: 'Phi Contractivo', val: phiC },
    { dim: 'A', name: 'Acción / Emisión', val: activeImpulseAS },
    { dim: 'F', name: 'Foco / Dirección', val: clamp(I * 0.65 + (1 - D) * 0.32, 0.12, 0.96) },
    { dim: 'M', name: 'Memoria / Resonancia ρ', val: clamp(1 - apr.rhoMemory * 2.2, 0.12, 0.95) },
    { dim: 'V', name: 'Vaciamiento / Soltar', val: clamp(D * 0.55 + (1 - Math.abs(V - I)) * 0.32, 0.1, 0.94) },
    { dim: '∇', name: 'Curvatura / Pliegue', val: curvature },
  ];

  const sigma13: SigmaDimensionState[] = rawDims.map((item) => ({
    dim: item.dim,
    name: item.name,
    value: Number(item.val.toFixed(4)),
    fisherRaoMetric: Number((1 / (item.val * (1 - item.val))).toFixed(2)),
  }));

  return {
    timestamp: date.toISOString(),
    assetClass,
    maxOrb,
    planets,
    aspects,
    V: Number(V.toFixed(4)),
    I: Number(I.toFixed(4)),
    D: Number(D.toFixed(4)),
    phiE: Number(phiE.toFixed(4)),
    phiC: Number(phiC.toFixed(4)),
    deltaP,
    expandActive: phiE >= EXPAND_THRESHOLD,
    contractCritical: phiC >= CONTRACT_THRESHOLD,
    curvature: Number(curvature.toFixed(4)),
    amalgama,
    piBalance: Number(piBalance.toFixed(4)),
    zeroCancellation,
    activeImpulseAS: Number(activeImpulseAS.toFixed(4)),
    receptiveContainerRD: Number(receptiveContainerRD.toFixed(4)),
    tauTension,
    retrogradeCount,
    sigma13,
    apr,
  };
}

export function computeTimeSeries(
  centerDate: Date,
  assetClass: AssetClass,
  maxOrb = 5,
  halfWindowDays = 28
): TimeSeriesPoint[] {
  const points: TimeSeriesPoint[] = [];
  for (let offset = -halfWindowDays; offset <= halfWindowDays; offset += 2) {
    const d = new Date(centerDate.getTime() + offset * 24 * 3600 * 1000);
    const state = computeAmalgamState(d, assetClass, maxOrb);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    points.push({
      dateIso: d.toISOString(),
      label: `${yyyy}-${mm}-${dd}`,
      V: state.V,
      I: state.I,
      D: state.D,
      deltaP: state.deltaP,
      phiE: state.phiE,
      phiC: state.phiC,
    });
  }
  return points;
}
