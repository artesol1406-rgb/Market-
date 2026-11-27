import type { AssetClass } from './ephemeris';

export interface HistoricalPreset {
  id: string;
  label: string;
  shortLabel: string;
  isoDate: string;
  recommendedAsset: AssetClass;
  historicalContext: string;
}

export const HISTORICAL_PRESETS: HistoricalPreset[] = [
  {
    id: 'black_monday_1987',
    label: 'Lunes Negro (19 Oct 1987)',
    shortLabel: '1987 Lunes Negro',
    isoDate: '1987-10-19T14:30:00Z',
    recommendedAsset: 'indices',
    historicalContext: 'Desplome de −22.6% en el Dow Jones en una sola sesión; ruptura extrema de liquidez y correlación.',
  },
  {
    id: 'lehman_2008',
    label: 'Crisis Lehman (15 Sep 2008)',
    shortLabel: '2008 Lehman',
    isoDate: '2008-09-15T13:30:00Z',
    recommendedAsset: 'indices',
    historicalContext: 'Quiebra de Lehman Brothers y contagio sistémico de crédito global en mercados tradicionales.',
  },
  {
    id: 'covid_bottom_2020',
    label: 'Mínimos COVID-19 (23 Mar 2020)',
    shortLabel: '2020 Suelo COVID',
    isoDate: '2020-03-23T14:00:00Z',
    recommendedAsset: 'indices',
    historicalContext: 'Suelo exacto del S&P 500 tras la capitulación pandémica y anuncio de liquidez ilimitada de la Fed.',
  },
  {
    id: 'btc_ath_2021',
    label: 'Máximo Ciclo BTC (10 Nov 2021)',
    shortLabel: '2021 BTC $69k',
    isoDate: '2021-11-10T15:00:00Z',
    recommendedAsset: 'crypto',
    historicalContext: 'Techo cíclico de Bitcoin en $69,000 USD seguido de reversión estructural prolongada.',
  },
  {
    id: 'ftx_collapse_2022',
    label: 'Colapso FTX (08 Nov 2022)',
    shortLabel: '2022 FTX',
    isoDate: '2022-11-08T18:00:00Z',
    recommendedAsset: 'crypto',
    historicalContext: 'Crisis de solvencia en exchanges cripto con volatilidad aguda e invalidación de soportes.',
  },
  {
    id: 'gold_breakout_2024',
    label: 'Ruptura Oro & ETF (14 Mar 2024)',
    shortLabel: '2024 Ruptura Ciclo',
    isoDate: '2024-03-14T13:30:00Z',
    recommendedAsset: 'commodities',
    historicalContext: 'Expansión direccional simultánea en Oro spot y activos de reserva monetaria.',
  },
];
