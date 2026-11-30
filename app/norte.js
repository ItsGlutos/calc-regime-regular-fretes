/**
 * Norte do produto: o baseline explícito — "o que pagamos hoje".
 *
 * Sem uma âncora não existe "diferença". Este módulo fixa o retrato do ano-base
 * em duas formas:
 *
 * - `CALCULADO`: diária × dias, com os tributos do ano vindos da projeção;
 * - `INFORMADO`: a fatura/CT-e real (valor, ICMS, PIS, COFINS, crédito tomado,
 *   retenções e vale-pedágio).
 *
 * O cenário da reforma (N2) herda daqui os campos operacionais e só varia o ano,
 * a política de preço, o split e a proporção tributada. Por isso o baseline
 * separa:
 *
 * - `cargaDestacada` (o que aparece no documento, inclusive o 1% de teste de
 *   2026) de `cargaEfetiva` (o que pesa de verdade depois das compensações);
 * - `creditoPotencial` de `creditoAproveitavel` (regime, proporção e teto);
 * - caixa do transportador, caixa do Fisco e um terceiro balde (`terceiros`)
 *   para taxas fora da base e desconto. Sem o terceiro balde, a identidade
 *   `caixaLiquidoTransportador + caixaFisco = desembolso` só fecha quando essas
 *   parcelas são zero (AUD-009).
 *
 * A identidade completa é:
 *
 *     caixaLiquidoTransportador + caixaFisco + terceiros = desembolso
 *
 * Em 2026, frete de R$ 1.000,00, SP → BA, regime regular, Lucro Real, B2B:
 * carga destacada de R$ 172,50 (17,25%), carga efetiva de R$ 162,50 (16,25%),
 * crédito de R$ 162,50, custo líquido de R$ 837,50 e IRRF de R$ 12,00.
 */
import {
  PERFIS,
  arredondar,
  creditosDoPagador,
  perfilPorId,
  regimePagadoraPorId,
  ufPorSigla,
} from './domain.js'
import { diasNoMes } from './perfis.js'
import { calcularRetencoes } from './retencoes.js'

export const MODOS_BASELINE = ['CALCULADO', 'INFORMADO']
export const TIPOS_TRANSPORTADOR = ['TDE', 'TAC', 'SIMPLES', 'MEI']

const ANO_MIN = 2025
const ANO_MAX = 2033

/** Tipo de transportador derivado do perfil, quando o usuário não escolhe. */
const TIPO_PADRAO = {
  REGIME_REGULAR: 'TDE',
  SIMPLES_HIBRIDO: 'TDE',
  SIMPLES_DAS: 'SIMPLES',
  AUTONOMO_MEI: 'TAC',
}

/**
 * Combinações aceitas de perfil e tipo. TAC é o autônomo pessoa física; os
 * demais são PJ (TDE, Simples e MEI) e só aparecem nos perfis de empresa.
 */
const COMPATIBILIDADE = {
  REGIME_REGULAR: ['TDE', 'SIMPLES', 'MEI'],
  SIMPLES_HIBRIDO: ['TDE', 'SIMPLES', 'MEI'],
  SIMPLES_DAS: ['SIMPLES', 'MEI'],
  AUTONOMO_MEI: ['TAC', 'MEI'],
}

export class BaselineInvalidoError extends Error {
  constructor(campo, mensagem) {
    super(mensagem)
    this.name = 'BaselineInvalidoError'
    this.campo = campo
  }
}

const quatro = (valor) => Number((Number(valor) || 0).toFixed(4))

function texto(valor) {
  return String(valor ?? '').trim()
}

/** Aceita número e os formatos "1.234,56" e "1.234". */
function numeroDeTexto(valor) {
  if (typeof valor === 'number') return valor
  let entrada = texto(valor).replace(/[R$\s]/g, '')
  if (!entrada) return Number.NaN
  if (entrada.includes(',')) {
    entrada = entrada.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(entrada)) {
    entrada = entrada.replace(/\./g, '')
  }
  return Number(entrada)
}

const ROTULOS_NUMERO = {
  diaria: 'a diária',
  valorFrete: 'o valor do frete',
  aliquotaCbs: 'a alíquota da CBS',
  aliquotaIbs: 'a alíquota do IBS',
  dasTotal: 'o DAS total',
  insumos: 'a parcela de insumos',
  icms: 'o ICMS da fatura',
  pis: 'o PIS da fatura',
  cofins: 'o COFINS da fatura',
  creditoTomado: 'o crédito tomado',
  valePedagio: 'o vale-pedágio',
  taxasForaBase: 'as taxas fora da base',
  desconto: 'o desconto',
  'retencoes.irrf': 'o IRRF retido',
  'retencoes.inss': 'o INSS retido',
  'retencoes.sestSenat': 'o SEST/SENAT retido',
}

function numeroOpcional(valor, campo, { min = 0, max = Number.POSITIVE_INFINITY, mensagem } = {}) {
  if (valor === undefined || valor === null || texto(valor) === '') return null
  const n = numeroDeTexto(valor)
  const rotulo = ROTULOS_NUMERO[campo] ?? campo
  if (!Number.isFinite(n)) {
    throw new BaselineInvalidoError(campo, mensagem ?? `Informe ${rotulo} como número.`)
  }
  if (n < min || n > max) {
    throw new BaselineInvalidoError(campo, mensagem ?? `Informe ${rotulo} entre ${min} e ${max}.`)
  }
  return n
}

function inteiro(valor, campo, { padrao, min, max, mensagem }) {
  if (valor === undefined || valor === null || texto(valor) === '') return padrao
  const n = Number(valor)
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new BaselineInvalidoError(campo, mensagem)
  }
  return n
}

function normalizarRetencoes(valor) {
  if (valor === undefined || valor === null) return null
  if (typeof valor !== 'object' || Array.isArray(valor)) {
    throw new BaselineInvalidoError(
      'retencoes',
      'Informe as retenções como um objeto { irrf, inss, sestSenat }.',
    )
  }
  const irrf = numeroOpcional(valor.irrf, 'retencoes.irrf', { min: 0 }) ?? 0
  const inss = numeroOpcional(valor.inss, 'retencoes.inss', { min: 0 }) ?? 0
  const sestSenat = numeroOpcional(valor.sestSenat, 'retencoes.sestSenat', { min: 0 }) ?? 0
  return { irrf, inss, sestSenat, total: arredondar(irrf + inss + sestSenat) }
}

/**
 * Valida e normaliza o baseline. Devolve os campos prontos para o cálculo e a
 * lista de avisos que não impedem a simulação (ex.: crédito não informado).
 */
export function normalizarBaseline(entrada) {
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) {
    throw new BaselineInvalidoError('baseline', 'Envie o baseline em JSON.')
  }

  const avisos = []
  const modo = texto(entrada.modo ?? 'CALCULADO').toUpperCase()
  if (!MODOS_BASELINE.includes(modo)) {
    throw new BaselineInvalidoError(
      'modo',
      `Modo do baseline inválido. Use ${MODOS_BASELINE.join(' ou ')}.`,
    )
  }

  const ano = inteiro(entrada.ano, 'ano', {
    padrao: 2026,
    min: ANO_MIN,
    max: ANO_MAX,
    mensagem: `O horizonte coberto é ${ANO_MIN} a ${ANO_MAX}.`,
  })
  const mes = inteiro(entrada.mes, 'mes', {
    padrao: new Date().getMonth() + 1,
    min: 1,
    max: 12,
    mensagem: 'Mês inválido. Use 1 a 12.',
  })
  const dias = inteiro(entrada.dias, 'dias', {
    padrao: 22,
    min: 1,
    max: 31,
    mensagem: 'Os dias por mês devem ficar entre 1 e 31.',
  })

  const ufOrigem = ufPorSigla(entrada.ufOrigem ?? 'SP')
  if (!ufOrigem) throw new BaselineInvalidoError('ufOrigem', 'UF de origem inválida.')
  const ufDestino = ufPorSigla(entrada.ufDestino ?? 'BA')
  if (!ufDestino) throw new BaselineInvalidoError('ufDestino', 'UF de destino inválida.')

  const perfil = perfilPorId(entrada.perfil ?? 'REGIME_REGULAR')
  if (!perfil) {
    throw new BaselineInvalidoError(
      'perfil',
      `Perfil do transportador inválido. Use ${PERFIS.map((item) => item.id).join(', ')}.`,
    )
  }

  const tipoPadrao = TIPO_PADRAO[perfil.id] ?? 'TDE'
  const tipoTransportador = texto(entrada.tipoTransportador || tipoPadrao).toUpperCase()
  if (!TIPOS_TRANSPORTADOR.includes(tipoTransportador)) {
    throw new BaselineInvalidoError(
      'tipoTransportador',
      `Tipo de transportador inválido. Use ${TIPOS_TRANSPORTADOR.join(', ')}.`,
    )
  }
  if (!COMPATIBILIDADE[perfil.id].includes(tipoTransportador)) {
    throw new BaselineInvalidoError(
      'tipoTransportador',
      `Perfil ${perfil.rotulo} com tipo ${tipoTransportador} não é uma combinação válida. ` +
        'Escolha TDE, TAC, Simples ou MEI.',
    )
  }
  if (perfil.id === 'AUTONOMO_MEI' && texto(entrada.tipoTransportador) === '') {
    avisos.push(
      'Autônomo/MEI: o padrão é TAC (pessoa física). MEI é PJ — se o contratado for MEI, escolha o tipo MEI.',
    )
  }

  const regimePagadora = regimePagadoraPorId(entrada.regimePagadora ?? 'NAO_CUMULATIVO')
  if (!regimePagadora) {
    throw new BaselineInvalidoError(
      'regimePagadora',
      `Regime da pagadora inválido. Use ${['NAO_CUMULATIVO', 'CUMULATIVO'].join(', ')}.`,
    )
  }

  const tipoOperacao = texto(entrada.tipoOperacao ?? 'B2B').toUpperCase()
  if (!['B2B', 'B2C'].includes(tipoOperacao)) {
    throw new BaselineInvalidoError('tipoOperacao', 'Tipo de operação inválido. Use B2B ou B2C.')
  }

  let diaria = null
  let valorFrete = null
  if (modo === 'CALCULADO') {
    diaria = numeroOpcional(entrada.diaria, 'diaria', {
      min: 0.01,
      max: 100_000,
      mensagem: 'Informe a diária em reais, maior que zero e até R$ 100.000,00.',
    })
    if (diaria === null) {
      throw new BaselineInvalidoError('diaria', 'No baseline calculado, informe a diária.')
    }
  } else {
    valorFrete = numeroOpcional(entrada.valorFrete, 'valorFrete', {
      min: 0.01,
      max: 50_000_000,
      mensagem: 'Informe o valor do frete, maior que zero e até R$ 50.000.000,00.',
    })
    if (valorFrete === null) {
      throw new BaselineInvalidoError('valorFrete', 'No baseline informado, informe o valor do frete.')
    }
    diaria = numeroOpcional(entrada.diaria, 'diaria', { min: 0.01, max: 100_000 })
  }

  const aliquotaCbs = numeroOpcional(entrada.aliquotaCbs, 'aliquotaCbs', { min: 0, max: 100 })
  const aliquotaIbs = numeroOpcional(entrada.aliquotaIbs, 'aliquotaIbs', { min: 0, max: 100 })
  if ((aliquotaCbs === null) !== (aliquotaIbs === null)) {
    throw new BaselineInvalidoError(
      'aliquotaCbs',
      'Informe as duas alíquotas efetivas do PGDAS (CBS e IBS) ou deixe as duas em branco.',
    )
  }

  const dasTotal = numeroOpcional(entrada.dasTotal, 'dasTotal', { min: 0, max: 100 })
  const insumos = numeroOpcional(entrada.insumos, 'insumos', { min: 0, max: 100 })

  const informado = modo === 'INFORMADO'
  const icms = informado ? numeroOpcional(entrada.icms, 'icms', { min: 0 }) : null
  const pis = informado ? numeroOpcional(entrada.pis, 'pis', { min: 0 }) : null
  const cofins = informado ? numeroOpcional(entrada.cofins, 'cofins', { min: 0 }) : null
  let creditoTomado = informado
    ? numeroOpcional(entrada.creditoTomado, 'creditoTomado', { min: 0 })
    : null

  if (tipoOperacao === 'B2C') {
    if (creditoTomado) {
      avisos.push('B2C não gera crédito; o crédito informado será ignorado.')
    }
    creditoTomado = 0
  } else if (informado && creditoTomado === null) {
    avisos.push(
      'Crédito não informado: o baseline assume o crédito calculado pela tabela do ano. ' +
        'Informe creditoTomado para usar o valor real da fatura.',
    )
  }

  const valePedagio = numeroOpcional(entrada.valePedagio, 'valePedagio', { min: 0 }) ?? 0
  const taxasForaBase = numeroOpcional(entrada.taxasForaBase, 'taxasForaBase', { min: 0 }) ?? 0
  const desconto = numeroOpcional(entrada.desconto, 'desconto', { min: 0 }) ?? 0

  const retencoes = informado ? normalizarRetencoes(entrada.retencoes) : null
  if (informado && retencoes === null) {
    avisos.push(
      'Retenções não informadas: o baseline calcula pela regra do tipo de transportador. ' +
        'Informe as retenções da fatura para reproduzir o CT-e.',
    )
  }

  return {
    modo,
    ano,
    mes,
    dias,
    diaria,
    valorFrete,
    ufOrigem: ufOrigem.sigla,
    ufDestino: ufDestino.sigla,
    perfil: perfil.id,
    tipoTransportador,
    regimePagadora: regimePagadora.id,
    tipoOperacao,
    aliquotaCbs,
    aliquotaIbs,
    dasTotal,
    insumos,
    icms,
    pis,
    cofins,
    creditoTomado,
    retencoes,
    valePedagio,
    taxasForaBase,
    desconto,
    avisos,
  }
}

/**
 * Calcula o baseline a partir dos campos normalizados.
 *
 * @param {object} opcoes
 * @param {object} opcoes.baseline baseline devolvido por `normalizarBaseline`
 * @param {object} opcoes.taxas `{ porAno: Map }` de `taxasDoFretePorAno`
 * @returns {object} baseline com composição, crédito, caixa e identidade
 */
export function calcularBaseline({ baseline, taxas }) {
  if (!baseline || typeof baseline !== 'object') {
    throw new BaselineInvalidoError('baseline', 'Envie o baseline normalizado.')
  }

  const avisos = [...(baseline.avisos ?? [])]
  const ano = Number(baseline.ano)
  const mes = Number(baseline.mes)
  const dias = Number(baseline.dias)
  const linha = taxas?.porAno?.get?.(ano) ?? null
  if (!linha) {
    throw new BaselineInvalidoError(
      'ano',
      `Sem a tabela de tributos de ${ano}. O horizonte coberto é ${ANO_MIN} a ${ANO_MAX}.`,
    )
  }

  const percentuais = {
    icms: Number(linha.icms) || 0,
    pis: Number(linha.pis) || 0,
    cofins: Number(linha.cofins) || 0,
    cbs: Number(linha.cbs) || 0,
    ibs: Number(linha.ibs) || 0,
  }

  const informado = baseline.modo === 'INFORMADO'
  const bruto = arredondar(informado ? baseline.valorFrete : baseline.diaria * dias)
  const diaria = informado ? arredondar(bruto / dias) : arredondar(baseline.diaria)

  const icms = baseline.icms ?? arredondar((bruto * percentuais.icms) / 100)
  const pis = baseline.pis ?? arredondar((bruto * percentuais.pis) / 100)
  const cofins = baseline.cofins ?? arredondar((bruto * percentuais.cofins) / 100)
  const cbs = arredondar((bruto * percentuais.cbs) / 100)
  const ibs = arredondar((bruto * percentuais.ibs) / 100)

  if (informado && arredondar(icms + pis + cofins) > bruto + 0.005) {
    throw new BaselineInvalidoError(
      'icms',
      'A soma dos tributos informados (ICMS + PIS + COFINS) é maior que o valor do frete. Confira a fatura.',
    )
  }
  if (baseline.desconto > bruto + 0.005) {
    throw new BaselineInvalidoError('desconto', 'O desconto não pode superar o valor do frete.')
  }

  const cargaDestacada = arredondar(icms + pis + cofins + cbs + ibs)
  // Em 2026 o CBS/IBS de 1% é fase de teste, compensado pelo transportador
  // (LC 214/2025, art. 348, I): a carga efetiva é ICMS + PIS/COFINS.
  const cargaEfetiva = ano <= 2026 ? arredondar(icms + pis + cofins) : cargaDestacada

  const perfil = perfilPorId(baseline.perfil)
  const regime = regimePagadoraPorId(baseline.regimePagadora)
  const regimePleno = regimePagadoraPorId('NAO_CUMULATIVO')
  if (!perfil) throw new BaselineInvalidoError('perfil', 'Perfil do transportador inválido.')
  if (!regime) throw new BaselineInvalidoError('regimePagadora', 'Regime da pagadora inválido.')

  const taxaSimples =
    baseline.aliquotaCbs !== null && baseline.aliquotaIbs !== null
      ? Number(baseline.aliquotaCbs) + Number(baseline.aliquotaIbs)
      : (perfil.ref ?? 0)

  // Potencial do documento: o que o destaque geraria para um tomador que
  // credita tudo. É independente do regime e da proporção do pagador.
  const potencial = creditosDoPagador({
    perfil,
    regimePagadora: regimePleno,
    tipoOperacao: 'B2B',
    ano,
    percentuais,
    taxaSimples,
  })
  const creditoPotencial = arredondar((bruto * potencial.percentual) / 100)

  const calculado = creditosDoPagador({
    perfil,
    regimePagadora: regime,
    tipoOperacao: baseline.tipoOperacao,
    ano,
    percentuais,
    taxaSimples,
  })

  let creditoAproveitavel
  if (baseline.tipoOperacao === 'B2C') {
    creditoAproveitavel = 0
  } else if (baseline.creditoTomado !== null && baseline.creditoTomado !== undefined) {
    creditoAproveitavel = arredondar(baseline.creditoTomado)
    if (creditoAproveitavel > creditoPotencial + 0.02) {
      avisos.push(
        `O crédito informado (R$ ${formatar(creditoAproveitavel)}) é maior que a carga efetiva do ano ` +
          `(R$ ${formatar(creditoPotencial)}). Confira a fatura.`,
      )
    }
  } else {
    creditoAproveitavel = arredondar((bruto * calculado.percentual) / 100)
  }
  creditoAproveitavel = Math.max(0, Math.min(creditoAproveitavel, bruto))
  const creditoNaoAproveitado = arredondar(Math.max(0, creditoPotencial - creditoAproveitavel))
  const creditoPct = bruto > 0 ? quatro((creditoAproveitavel / bruto) * 100) : 0
  const custoLiq = arredondar(bruto - creditoAproveitavel)

  const valePedagio = arredondar(baseline.valePedagio ?? 0)
  const taxasForaBase = arredondar(baseline.taxasForaBase ?? 0)
  const desconto = arredondar(baseline.desconto ?? 0)
  const desembolso = arredondar(bruto + valePedagio + taxasForaBase - desconto)

  const retencoes = baseline.retencoes
    ? { ...baseline.retencoes, fonte: 'INFORMADO', itens: [] }
    : {
        ...calcularRetencoes({ base: bruto, tipoTransportador: baseline.tipoTransportador }),
        fonte: 'CALCULADO',
      }

  // O split payment é N6; no baseline de hoje ele não existe. O campo entra
  // agora para que `liquidoTransportador` já tenha a fórmula final.
  const split = { ativo: false, valorSegregado: 0 }

  const incideDas = baseline.perfil === 'SIMPLES_DAS' || baseline.perfil === 'AUTONOMO_MEI'
  const das =
    incideDas && baseline.dasTotal !== null && baseline.dasTotal !== undefined
      ? arredondar((bruto * baseline.dasTotal) / 100)
      : 0

  const liquidoTransportador = arredondar(bruto - retencoes.total - split.valorSegregado)
  const caixaTransportador = arredondar(liquidoTransportador + valePedagio)
  const caixaLiquidoTransportador = arredondar(caixaTransportador - das)
  const caixaFisco = arredondar(retencoes.total + split.valorSegregado + das)
  const caixaFiscoPagadora = arredondar(retencoes.total + split.valorSegregado)
  const terceiros = arredondar(taxasForaBase - desconto)

  const soma = arredondar(caixaLiquidoTransportador + caixaFisco + terceiros)
  const diferenca = arredondar(soma - desembolso)
  const identidade = {
    soma,
    desembolso,
    diferenca,
    fecha: Math.abs(diferenca) <= 0.02,
  }
  if (!identidade.fecha) {
    avisos.push(
      `A memória de caixa não fecha: soma R$ ${formatar(soma)} contra desembolso de R$ ${formatar(desembolso)}.`,
    )
  }

  const diasCalendario = diasNoMes(ano, mes, 'UTEIS')
  if (dias !== diasCalendario) {
    avisos.push(
      `Comparação normalizada: ${dias} dias/mês. O calendário real de ${String(mes).padStart(2, '0')}/${ano} ` +
        `tem ${diasCalendario} dias úteis; use a visão Calendário para ver o efeito dos feriados.`,
    )
  }

  const rota = `${baseline.ufOrigem} → ${baseline.ufDestino}`

  return {
    modo: baseline.modo,
    ano,
    mes,
    dias,
    diasCalendario,
    bruto,
    diaria,
    ufOrigem: baseline.ufOrigem,
    ufDestino: baseline.ufDestino,
    rota,
    perfil: baseline.perfil,
    perfilRotulo: perfil.rotulo,
    tipoTransportador: baseline.tipoTransportador,
    regimePagadora: baseline.regimePagadora,
    tipoOperacao: baseline.tipoOperacao,

    cargaDestacada,
    cargaEfetiva,
    cargaDestacadaPct: bruto > 0 ? quatro((cargaDestacada / bruto) * 100) : 0,
    cargaEfetivaPct: bruto > 0 ? quatro((cargaEfetiva / bruto) * 100) : 0,
    icms,
    pis,
    cofins,
    cbs,
    ibs,

    creditoPotencial,
    creditoAproveitavel,
    creditoNaoAproveitado,
    creditoPct,
    custoLiq,

    desembolso,
    valePedagio,
    taxasForaBase,
    desconto,
    terceiros,

    retencoes,
    split,
    das,

    liquidoTransportador,
    caixaTransportador,
    caixaLiquidoTransportador,
    caixaFisco,
    caixaFiscoPagadora,

    identidade,
    normalizacao: {
      dias,
      diasCalendario,
      diaria,
      rota,
      perfil: baseline.perfil,
      tipoTransportador: baseline.tipoTransportador,
      regimePagadora: baseline.regimePagadora,
      tipoOperacao: baseline.tipoOperacao,
    },
    avisos,
  }
}

function formatar(valor) {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(valor) || 0)
}
