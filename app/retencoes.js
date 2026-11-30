/**
 * Retenções na fonte do frete (CT-e) no lado Node.
 *
 * Espelha `RetencaoCteService.java`: o motor Java e o simulador do pagador
 * precisam reter o mesmo valor, senão o "líquido do transportador" do baseline
 * diverge do CT-e.
 *
 * Regras:
 * - IRRF de empresa (TDE, Simples, MEI): 1,2% sobre o frete;
 * - IRRF de autônomo (TAC): tabela progressiva mensal sobre 10% do frete;
 * - INSS de TAC: 11% sobre 20% do frete;
 * - SEST/SENAT de TAC: 2,5% sobre 20% do frete;
 * - IRRF abaixo de R$ 10,00 é dispensado.
 *
 * A tabela progressiva é a de referência de 2025 (`ANO_TABELA_IRRF`); a premissa
 * fica visível na saída e deve ser confirmada antes de produção.
 */
import { arredondar } from './domain.js'

export const ANO_TABELA_IRRF = 2025
export const LIMITE_DISPENSA_IRRF = 10
export const ALIQUOTA_IRRF_EMPRESA = 1.2
export const BASE_IRRF_AUTONOMO = 10
export const BASE_CONTRIBUICAO_AUTONOMO = 20
export const ALIQUOTA_INSS = 11
export const ALIQUOTA_SEST_SENAT = 2.5

export const TIPOS_TRANSPORTADOR = ['TDE', 'TAC', 'SIMPLES', 'MEI']

/** Tabela progressiva mensal do IRRF (vigente desde 2015). */
const TABELA_PROGRESSIVA = [
  { ate: 2259.2, aliquota: 0, deducao: 0 },
  { ate: 2826.65, aliquota: 7.5, deducao: 169.44 },
  { ate: 3751.05, aliquota: 15, deducao: 381.44 },
  { ate: 4664.68, aliquota: 22.5, deducao: 662.77 },
  { ate: null, aliquota: 27.5, deducao: 896 },
]

/** Aplica a tabela progressiva mensal à base tributável informada. */
export function tabelaProgressivaMensal(baseTributavel) {
  const base = Number(baseTributavel) || 0
  if (base <= 0) return 0
  const faixa = TABELA_PROGRESSIVA.find((item) => item.ate === null || base <= item.ate)
  return Math.max(0, arredondar((base * faixa.aliquota) / 100 - faixa.deducao))
}

/** Um tipo de transportador é autônomo (PF) quando sofre INSS e SEST/SENAT. */
export function ehAutonomo(tipoTransportador) {
  return String(tipoTransportador ?? '').toUpperCase() === 'TAC'
}

/**
 * Calcula as retenções do CT-e conforme o tipo de transportador.
 *
 * @param {object} opcoes
 * @param {number} opcoes.base valor da prestação, sem o vale-pedágio
 * @param {string} [opcoes.tipoTransportador] TDE, TAC, SIMPLES ou MEI
 * @param {number} [opcoes.irrfBaseAcumulada] base já tributada no mês (TAC)
 * @param {boolean} [opcoes.reterIrrf] escolha explícita; nula usa o padrão
 * @param {boolean} [opcoes.reterInss] escolha explícita; nula usa o padrão
 * @param {boolean} [opcoes.reterSestSenat] escolha explícita; nula usa o padrão
 * @returns {{irrf:number, inss:number, sestSenat:number, total:number, itens:Array}}
 */
export function calcularRetencoes({
  base,
  tipoTransportador = 'TDE',
  irrfBaseAcumulada = 0,
  reterIrrf,
  reterInss,
  reterSestSenat,
}) {
  const bruto = arredondar(base)
  const tipo = String(tipoTransportador ?? 'TDE').toUpperCase()
  if (!TIPOS_TRANSPORTADOR.includes(tipo)) {
    throw new Error(`Tipo de transportador inválido: ${tipoTransportador}.`)
  }

  const autonomo = ehAutonomo(tipo)
  const deveReter = (escolha, padrao) => (escolha === undefined || escolha === null ? padrao : Boolean(escolha))
  const itens = []

  if (deveReter(reterIrrf, true)) {
    itens.push(autonomo ? irrfAutonomo(bruto, irrfBaseAcumulada) : irrfEmpresa(bruto))
  }
  if (deveReter(reterInss, autonomo)) {
    itens.push(contribuicao('INSS', 'INSS retido (contribuinte individual)', bruto, ALIQUOTA_INSS,
      'Lei nº 8.212/1991, art. 28, § 11 — 11% sobre 20% do valor do frete.'))
  }
  if (deveReter(reterSestSenat, autonomo)) {
    itens.push(contribuicao('SEST_SENAT', 'SEST/SENAT', bruto, ALIQUOTA_SEST_SENAT,
      'Lei nº 8.706/1993, art. 7º, II — 2,5% (SEST 1,5% + SENAT 1,0%) sobre 20% do frete.'))
  }

  const porCodigo = (codigo) => itens.find((item) => item.codigo === codigo)?.valor ?? 0
  const irrf = porCodigo('IRRF')
  const inss = porCodigo('INSS')
  const sestSenat = porCodigo('SEST_SENAT')

  return { irrf, inss, sestSenat, total: arredondar(irrf + inss + sestSenat), itens }
}

function irrfEmpresa(bruto) {
  const valor = arredondar((bruto * ALIQUOTA_IRRF_EMPRESA) / 100)
  const dispensa = valor < LIMITE_DISPENSA_IRRF
  return {
    codigo: 'IRRF',
    nome: 'IRRF sobre o frete',
    baseCalculo: bruto,
    aliquota: ALIQUOTA_IRRF_EMPRESA,
    valor: dispensa ? 0 : valor,
    dispensa,
    fundamento:
      'IN RFB nº 1.234/2012, Anexo I, código 6147 — 1,2% sobre o valor do transporte de cargas. ' +
      'Retenção dispensada abaixo de R$ 10,00.',
  }
}

function irrfAutonomo(bruto, baseAcumulada) {
  const acumulada = arredondar(baseAcumulada)
  const baseTributavel = arredondar((bruto * BASE_IRRF_AUTONOMO) / 100 + acumulada)
  const impostoTotal = tabelaProgressivaMensal(baseTributavel)
  const impostoAcumulado = tabelaProgressivaMensal(acumulada)
  const valor = arredondar(Math.max(0, impostoTotal - impostoAcumulado))
  const dispensa = valor < LIMITE_DISPENSA_IRRF
  const aliquotaEfetiva = bruto > 0 ? Number(((valor / bruto) * 100).toFixed(4)) : 0

  return {
    codigo: 'IRRF',
    nome: 'IRRF sobre o frete',
    baseCalculo: baseTributavel,
    aliquota: aliquotaEfetiva,
    valor: dispensa ? 0 : valor,
    dispensa,
    fundamento:
      'Decreto nº 9.580/2018, art. 686, I — tabela progressiva mensal sobre 10% do frete ' +
      `(tabela de referência de ${ANO_TABELA_IRRF}).`,
  }
}

function contribuicao(codigo, nome, bruto, aliquota, fundamento) {
  const baseCalculo = arredondar((bruto * BASE_CONTRIBUICAO_AUTONOMO) / 100)
  return {
    codigo,
    nome,
    baseCalculo,
    aliquota,
    valor: arredondar((baseCalculo * aliquota) / 100),
    dispensa: false,
    fundamento,
  }
}
