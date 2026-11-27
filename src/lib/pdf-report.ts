import { jsPDF } from 'jspdf';
import {
  ASSET_PROFILES,
  CONTRACT_THRESHOLD,
  EXPAND_THRESHOLD,
  type AmalgamFieldState,
} from './ephemeris';
import type { RegimeClassification } from './regimes';
import type { GeneratedDeltaSignature } from './delta-signature';
import type { AminVerdict } from './decision-engine';

function toPdfAscii(text: string): string {
  return text
    .replace(/Ξ/g, 'Xi')
    .replace(/Ω/g, 'Omega')
    .replace(/φe/g, 'phi_e')
    .replace(/φc/g, 'phi_c')
    .replace(/∇/g, 'Nabla')
    .replace(/⊃/g, 'supset')
    .replace(/↔/g, '<->')
    .replace(/→/g, '->')
    .replace(/Δ/g, 'Delta')
    .replace(/√/g, 'sqrt')
    .replace(/·/g, '*')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≈/g, '~=')
    .replace(/−/g, '-');
}

export function exportDeltaPdfReport(
  state: AmalgamFieldState,
  regime: RegimeClassification,
  signature: GeneratedDeltaSignature,
  verdict?: AminVerdict
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const profile = ASSET_PROFILES[state.assetClass];
  const margin = 16;
  const pageWidth = 210;
  const maxWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (needed: number) => {
    if (y + needed > 280) {
      doc.addPage();
      y = 18;
    }
  };

  // Header
  doc.setFillColor(12, 18, 30);
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setTextColor(0, 210, 240);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('AMALGAM MARKET & DELTA FINANCIAL ENGINE', margin, 13);

  doc.setTextColor(210, 220, 235);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Fecha UTC: ${state.timestamp.replace('T', ' ').slice(0, 19)} UTC  |  Activo: ${profile.label} (${profile.reference})  |  Orbe Max: ${state.maxOrb} deg`,
    margin,
    22
  );

  y = 40;

  // Section 1: Polar Axis & Quantitative State
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. EJE POLAR, REGIMEN DE MERCADO Y ACCION MINIMA (A_min)', margin, y);
  y += 6;

  doc.setDrawColor(200, 210, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const summaryLines = [
    `Regimen Clasificado: ${toPdfAscii(regime.active.name)} (${regime.active.conditionLabel})`,
    `Sesgo Operativo: ${regime.active.bias}  |  Polaridad Posicional: ${regime.polarityCode} (${toPdfAscii(regime.polarityLabel)})`,
    `Polos: Activo A/S = ${state.activeImpulseAS.toFixed(3)} (${signature.nPolePlanets})  |  Receptivo R/D = ${state.receptiveContainerRD.toFixed(3)} (${signature.dPolePlanets})`,
    `Vector Amalgam: V = ${state.V.toFixed(3)}  |  I = ${state.I.toFixed(3)}  |  D = ${state.D.toFixed(3)}`,
    `Respiracion: phi_e = ${state.phiE.toFixed(3)} (EXPAND ${EXPAND_THRESHOLD}), phi_c = ${state.phiC.toFixed(3)} (CONTRACT ${CONTRACT_THRESHOLD}), DeltaP = ${state.deltaP >= 0 ? '+' : ''}${state.deltaP.toFixed(3)}`,
    `Amalgama: ${state.amalgama.toFixed(3)}  |  Curvatura Nabla: ${state.curvature.toFixed(3)}  |  Cero Dinamico (pi): ${state.piBalance.toFixed(3)}`,
  ];

  if (verdict) {
    summaryLines.push(
      `Veredicto A_min: ${toPdfAscii(verdict.signalHeadline)} (${verdict.orderType})  |  Exposicion: ${verdict.exposurePercent}%  |  Stop Adaptativo (tau=${state.tauTension.toFixed(2)}): +/-${verdict.stopDistancePct}%  |  Objetivo: ${verdict.riskRewardTarget}`
    );
    summaryLines.push(
      `Analogo Historico (V,I,D): ${toPdfAscii(verdict.nearestHistoricalAnalog.label)} (dist L2: ${verdict.nearestHistoricalAnalog.distance.toFixed(3)})`
    );
  }

  for (const line of summaryLines) {
    const wrapped = doc.splitTextToSize(line, maxWidth);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 4.8;
  }

  y += 3;
  doc.setFont('helvetica', 'bold');
  doc.text('Diagnostico y Accion Recomendada:', margin, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  const actionWrapped = doc.splitTextToSize(
    `${toPdfAscii(regime.active.diagnosis)} ${toPdfAscii(regime.active.action)}`,
    maxWidth
  );
  doc.text(actionWrapped, margin, y);
  y += actionWrapped.length * 4.8 + 5;

  // Section 2: Canonical Delta Signature
  ensureSpace(55);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(
    `2. FIRMA DELTA CANONICA (Validacion Linter: ${signature.passedCount}/${signature.totalCount})`,
    margin,
    y
  );
  y += 6;
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  const asciiSig = toPdfAscii(signature.rawText);
  const sigLines = asciiSig.split('\n');
  doc.setFillColor(244, 247, 252);
  const boxHeight = sigLines.length * 4.6 + 6;
  doc.rect(margin, y, maxWidth, boxHeight, 'F');
  doc.setFont('courier', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(30, 41, 59);
  let sigY = y + 5;
  for (const sLine of sigLines) {
    const wrapped = doc.splitTextToSize(sLine, maxWidth - 6);
    doc.text(wrapped, margin + 3, sigY);
    sigY += wrapped.length * 4.4;
  }
  y += boxHeight + 7;

  // Section 3: Planetary Ephemeris & Aspect Network
  ensureSpace(50);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('3. EFEMERIDES PLANETARIAS Y RED DE ASPECTOS MAYORES', margin, y);
  y += 6;
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  doc.setFont('courier', 'normal');
  doc.setFontSize(8.3);
  for (const p of state.planets) {
    ensureSpace(6);
    const line = `${p.name.padEnd(10)} | Polo [${p.poleRole}] | ${p.longitude.toFixed(2).padStart(6)} deg (${p.sign.padEnd(11)} ${p.degreeInSign.toFixed(1).padStart(4)} deg) | Vel: ${p.speed >= 0 ? '+' : ''}${p.speed.toFixed(3)} d/d ${p.retrograde ? '[Rx]' : '    '}`;
    doc.text(line, margin, y);
    y += 4.5;
  }

  y += 4;
  ensureSpace(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`Aspectos Activos (Orbe <= ${state.maxOrb} deg): ${state.aspects.length} encontrados`, margin, y);
  y += 5;

  doc.setFont('courier', 'normal');
  doc.setFontSize(8.3);
  for (const asp of state.aspects.slice(0, 14)) {
    ensureSpace(5);
    const kind = asp.category === 'tension' ? 'TENSION (V)' : 'ARMONIA (I)';
    const line = `${asp.p1.name.padEnd(9)} - ${asp.p2.name.padEnd(9)} | ${asp.name.padEnd(11)} (${String(asp.exactAngle).padStart(3)} deg) | Orbe: ${asp.orb.toFixed(2)} deg | Exactitud: ${(asp.tightness * 100).toFixed(0).padStart(3)}% | ${kind}`;
    doc.text(line, margin, y);
    y += 4.4;
  }

  const fileDate = state.timestamp.slice(0, 10);
  doc.save(`Amalgam_Delta_Informe_${fileDate}_${state.assetClass}.pdf`);
}
