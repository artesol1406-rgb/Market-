export interface AprPlanetVector {
  id: string;
  name: string;
  glyph: string;
  longitude: number;
  weight: number;
  hilbertVec: number[]; // unit vector u_k in R^6 subset H
  weightedVec: number[]; // X_k = sqrt(w_k) * u_k
  projectionNorm: number; // ||P_k X|| / ||X||
}

export interface AprState {
  vectors: AprPlanetVector[];
  fieldVectorX: number[]; // normalized total market state X(t) in H
  tauMatrix: number[][]; // 10x10 directional tension tau_ij = sin^2(theta_ij) in [0, 1]
  thetaMatrixDeg: number[][]; // 10x10 principal angle theta_ij = arcsin(sqrt(tau_ij)) in deg
  gramMatrix: number[][]; // 10x10 G_ab = <X_a, X_b>
  eigenvalues: number[]; // sorted descending eigenvalues of G(t)
  participationRatio: number; // PR = (sum lambda)^2 / sum(lambda^2) in [1, 10]
  spectralInfo: number; // I_spec in [0, 1] (low PR => high concentration => clear trend)
  spectralDiversity: number; // D_spec in [0, 1]
  rhoMemory: number; // ||G(t) - G(t-1)||_F / ||G(t)||_F
  meanTau: number; // aggregate projective tension tau in [0, 1]
  invalidationAngleDeg: number; // theta = arcsin(sqrt(meanTau)) in degrees
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

// Harmonic weights summing to 1.00:
// Guarantees true positive-definite Hilbert inner product where:
//   0 deg (conjunction) -> tau = 0.00
//   120 deg (trine)     -> tau ~ 0.37 (low friction)
//   90 deg (square)     -> tau ~ 0.93 (near orthogonal ker P)
//   180 deg (opposition)-> tau ~ 0.99 (orthogonal ker P)
const C3 = Math.sqrt(0.46);
const C4 = Math.sqrt(0.14);
const C6 = Math.sqrt(0.40);

export function embedPlanetHilbert(longitudeDeg: number): number[] {
  const rad = longitudeDeg * DEG2RAD;
  return [
    C3 * Math.cos(3 * rad),
    C3 * Math.sin(3 * rad),
    C4 * Math.cos(4 * rad),
    C4 * Math.sin(4 * rad),
    C6 * Math.cos(6 * rad),
    C6 * Math.sin(6 * rad),
  ];
}

function dot(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function norm(a: number[]): number {
  return Math.sqrt(dot(a, a));
}

/**
 * Computes all real eigenvalues of a symmetric N x N matrix via Jacobi rotations.
 */
function jacobiEigenvalues(matrix: number[][]): number[] {
  const n = matrix.length;
  const A = matrix.map((row) => [...row]);

  for (let iter = 0; iter < 120; iter++) {
    let maxVal = 0;
    let p = 0;
    let q = 1;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const val = Math.abs(A[i][j]);
        if (val > maxVal) {
          maxVal = val;
          p = i;
          q = j;
        }
      }
    }
    if (maxVal < 1e-9) break;

    const app = A[p][p];
    const aqq = A[q][q];
    const apq = A[p][q];
    const tau = (aqq - app) / (2 * apq);
    const t =
      tau >= 0
        ? 1 / (tau + Math.sqrt(1 + tau * tau))
        : -1 / (-tau + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;

    A[p][p] = app - t * apq;
    A[q][q] = aqq + t * apq;
    A[p][q] = 0;
    A[q][p] = 0;

    for (let r = 0; r < n; r++) {
      if (r === p || r === q) continue;
      const arp = A[r][p];
      const arq = A[r][q];
      A[r][p] = c * arp - s * arq;
      A[p][r] = A[r][p];
      A[r][q] = s * arp + c * arq;
      A[q][r] = A[r][q];
    }
  }

  return A.map((row, idx) => Math.max(0, Number(row[idx].toFixed(4)))).sort((a, b) => b - a);
}

export function buildGramMatrix(
  planets: Array<{ id: string; name: string; glyph: string; longitude: number; weight: number }>
): { gramMatrix: number[][]; vectors: AprPlanetVector[]; fieldVectorX: number[] } {
  const dim = 6;
  const rawX = new Array<number>(dim).fill(0);

  const partial = planets.map((p) => {
    const u = embedPlanetHilbert(p.longitude);
    const scale = Math.sqrt(p.weight);
    const wVec = u.map((val) => val * scale);
    for (let d = 0; d < dim; d++) rawX[d] += wVec[d];
    return { ...p, hilbertVec: u, weightedVec: wVec };
  });

  const xNorm = norm(rawX) || 1;
  const fieldVectorX = rawX.map((v) => v / xNorm);

  const vectors: AprPlanetVector[] = partial.map((item) => ({
    id: item.id,
    name: item.name,
    glyph: item.glyph,
    longitude: item.longitude,
    weight: item.weight,
    hilbertVec: item.hilbertVec,
    weightedVec: item.weightedVec,
    projectionNorm: Number(Math.abs(dot(item.hilbertVec, fieldVectorX)).toFixed(4)),
  }));

  const n = vectors.length;
  const gramMatrix: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      gramMatrix[i][j] = Number(dot(vectors[i].weightedVec, vectors[j].weightedVec).toFixed(4));
    }
  }

  return { gramMatrix, vectors, fieldVectorX };
}

export function computeAprState(
  currentPlanets: Array<{ id: string; name: string; glyph: string; longitude: number; weight: number }>,
  prevPlanets: Array<{ id: string; name: string; glyph: string; longitude: number; weight: number }>
): AprState {
  const { gramMatrix, vectors, fieldVectorX } = buildGramMatrix(currentPlanets);
  const { gramMatrix: prevGram } = buildGramMatrix(prevPlanets);

  const n = vectors.length;
  const tauMatrix: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const thetaMatrixDeg: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));

  let weightedTauSum = 0;
  let weightPairSum = 0;

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) {
        tauMatrix[i][j] = 0;
        thetaMatrixDeg[i][j] = 0;
        continue;
      }
      // tau_ij = 1 - ||P_j P_i X||^2 / ||P_i X||^2 = 1 - <u_i, u_j>^2 = sin^2(theta_ij)
      const cosTheta = Math.max(-1, Math.min(1, dot(vectors[i].hilbertVec, vectors[j].hilbertVec)));
      const tau = Math.max(0, Math.min(1, 1 - cosTheta * cosTheta));
      const thetaDeg = Math.asin(Math.sqrt(tau)) * RAD2DEG;
      tauMatrix[i][j] = Number(tau.toFixed(4));
      thetaMatrixDeg[i][j] = Number(thetaDeg.toFixed(2));

      if (j > i) {
        const pairWeight = Math.sqrt(vectors[i].weight * vectors[j].weight);
        weightedTauSum += tau * pairWeight;
        weightPairSum += pairWeight;
      }
    }
  }

  // Eigenvalues & spectral concentration
  const eigenvalues = jacobiEigenvalues(gramMatrix);
  const sumLam = eigenvalues.reduce((s, v) => s + v, 0) || 1;
  const sumLamSq = eigenvalues.reduce((s, v) => s + v * v, 0) || 1;
  const participationRatio = Number(((sumLam * sumLam) / sumLamSq).toFixed(3));
  // Effective rank in R^6 is at most 6; PR in [1, 6]
  const spectralInfo = Number(
    Math.max(0.05, Math.min(0.98, 1 - (participationRatio - 1) / 5)).toFixed(4)
  );

  // Eigenvalue Shannon dispersion
  let eigEntropy = 0;
  const activeEigs = eigenvalues.filter((v) => v > 1e-4);
  for (const lam of activeEigs) {
    const p = lam / sumLam;
    eigEntropy -= p * Math.log(p);
  }
  const spectralDiversity = Number(
    Math.max(0.08, Math.min(0.96, eigEntropy / Math.log(Math.max(2, activeEigs.length)))).toFixed(4)
  );

  // Frobenius resonance memory rho(t, t-1) = ||G(t) - G(t-1)||_F / ||G(t)||_F
  let diffSq = 0;
  let normSq = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const d = gramMatrix[i][j] - prevGram[i][j];
      diffSq += d * d;
      normSq += gramMatrix[i][j] * gramMatrix[i][j];
    }
  }
  const rhoMemory = Number(
    Math.min(1, Math.sqrt(diffSq) / (Math.sqrt(normSq) || 1)).toFixed(4)
  );

  const meanTau = Number(
    Math.max(0.02, Math.min(0.98, weightedTauSum / (weightPairSum || 1))).toFixed(4)
  );
  const invalidationAngleDeg = Number((Math.asin(Math.sqrt(meanTau)) * RAD2DEG).toFixed(2));

  return {
    vectors,
    fieldVectorX,
    tauMatrix,
    thetaMatrixDeg,
    gramMatrix,
    eigenvalues,
    participationRatio,
    spectralInfo,
    spectralDiversity,
    rhoMemory,
    meanTau,
    invalidationAngleDeg,
  };
}
