export const LINKS = {
  linkedin: 'https://www.linkedin.com/in/gustavo-pinheiro-75278b2a7/',
  repo: 'https://github.com/ItsGlutos/frete-liquido',
  releases: 'https://github.com/ItsGlutos/frete-liquido/releases',
  docs: 'https://github.com/ItsGlutos/frete-liquido/blob/main/app/README.md',
  engineRegular: 'https://github.com/ReceitaFederal/calculadora-rtc-regime-regular',
  engineSimples: 'https://github.com/ReceitaFederal/calculadora-rtc-simples-nacional',
  license: 'https://github.com/ItsGlutos/frete-liquido/blob/main/LICENSE'
} as const;

export type Transporter = {
  id: string;
  name: string;
  regime: string;
  rate: number;
  rateLabel: string;
  detail: string;
  best?: boolean;
  alert?: boolean;
};

/** Aceite do projeto: R$ 1.000,00, SP → BA, 2027, B2B. */
export const TRANSPORTERS: Transporter[] = [
  {
    id: 'serra-azul',
    name: 'Serra Azul Logística',
    regime: 'Regime regular',
    rate: 0.155,
    rateLabel: '15,50%',
    detail: 'ICMS 7,00% + CBS 8,40% + IBS 0,10%',
    best: true
  },
  {
    id: 'via-brasil',
    name: 'Via Brasil Transportes',
    regime: 'Simples híbrido',
    rate: 0.085,
    rateLabel: '8,50%',
    detail: 'CBS/IBS no CT-e; ICMS no DAS',
    alert: false
  },
  {
    id: 'rota-sul',
    name: 'Rota Sul Logística',
    regime: 'Simples/DAS · PGDAS',
    rate: 0.023851,
    rateLabel: '2,39%',
    detail: 'CBS 2,3591% + IBS 0,0260%',
    alert: true
  }
];

export const COMPOSITION = {
  regular: { icms: 0.07, cbs: 0.084, ibs: 0.001 },
  hybrid: { icms: 0, cbs: 0.084, ibs: 0.001 },
  simples: { icms: 0, cbs: 0.023591, ibs: 0.00026 }
} as const;

export const COMPOSITION_ROWS = [
  { id: 'regular', label: 'Serra Azul', regime: 'Regime regular', ...COMPOSITION.regular },
  { id: 'hybrid', label: 'Via Brasil', regime: 'Simples híbrido', ...COMPOSITION.hybrid },
  { id: 'simples', label: 'Rota Sul', regime: 'Simples/DAS', ...COMPOSITION.simples }
];

export type HorizonPoint = {
  year: number;
  load: number;
  credit: number;
  net: number;
  delta: number;
  note: string;
};

/** Regime regular, R$ 1.000,00, SP → BA, preço travado (aceite do projeto). */
export const HORIZON: HorizonPoint[] = [
  { year: 2026, load: 0.1625, credit: 0.1625, net: 837.5, delta: 0, note: 'Hoje' },
  { year: 2027, load: 0.155, credit: 0.155, net: 845, delta: 7.5, note: 'Primeiro ano acima de hoje' },
  { year: 2029, load: 0.1665, credit: 0.1665, net: 833.5, delta: -4, note: 'IBS começa a subir' },
  { year: 2033, load: 0.27, credit: 0.27, net: 730, delta: -107.5, note: 'Regime pleno' }
];

export const PRESETS = [1000, 10000, 66500];

export const money = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

export const decimals = (value: number, digits = 2) =>
  new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(value);

export const percent = (value: number, digits = 2) => `${decimals(value * 100, digits)}%`;
