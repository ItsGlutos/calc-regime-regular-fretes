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
  REGIMES_PAGADORA,
  arredondar,
  creditosDoPagador,
  perfilPorId,
  regimePagadoraPorId,
  ufPorSigla,
} from './domain.js'
import { MESES, calendarioDoAno, diasNoMes } from './perfis.js'
import { fatorRepasse } from './pagador.js'
import { calcularRetencoes } from './retencoes.js'

export const MODOS_BASELINE = ['CALCULADO', 'INFORMADO']
export const TIPOS_TRANSPORTADOR = ['TDE', 'TAC', 'SIMPLES', 'MEI']
export const POLITICAS_PRECO = ['TRAVADO', 'REPASSE', 'NEGOCIADO']
export const MODOS_SPLIT = ['AUTO', 'ATIVO', 'INATIVO']
export const ABRANGENCIAS_SPLIT = ['B2B', 'TODOS']

/** Rótulos de certeza (N9): o que é norma, o que é referência e o que é premissa. */
export const CERTEZAS = ['LEI', 'REFERENCIA', 'PREMISSA']
export const NATUREZAS_NUMERO = ['OFICIAL', 'DERIVADO', 'ESTIMATIVA']

/**
 * Fontes citadas na resposta. Os IDs remetem a
 * `docs/especialista-custos-transportes/01-fontes.md` (rodada 07, fontes 21-29).
 * `acesso` é a data em que a fonte foi conferida.
 */
export const FONTES = {
  LC214: {
    id: 'LC214',
    titulo: 'LC 214/2025 — CBS/IBS, crédito e cronograma de transição',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
    acesso: '2026-11-29',
  },
  EC132: {
    id: 'EC132',
    titulo: 'EC 132/2023 — reforma tributária do consumo (ADCT, arts. 125 a 129)',
    url: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm',
    acesso: '2026-11-29',
  },
  EC141: {
    id: 'EC141',
    titulo: 'EC 141/2026 — jornada e repouso semanal do motorista',
    url: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc141.htm',
    acesso: '2026-11-29',
  },
  RS22: {
    id: 'RS22',
    titulo: 'Resolução do Senado nº 22/1989 — ICMS interestadual 7%/12%',
    url: null,
    acesso: '2026-11-29',
    nota: 'Norma citada em docs/frete.md; a URL não foi registrada na rodada de fontes.',
  },
  LEI10637: {
    id: 'LEI10637',
    titulo: 'Lei 10.637/2002 — PIS não cumulativo',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/2002/l10637.htm',
    acesso: '2026-11-29',
  },
  LEI10833: {
    id: 'LEI10833',
    titulo: 'Lei 10.833/2003 — COFINS não cumulativa',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/2003/l10.833.htm',
    acesso: '2026-11-29',
  },
  LEI8212: {
    id: 'LEI8212',
    titulo: 'Lei 8.212/1991, art. 28, § 11 — base de 20% do TAC',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/l8212cons.htm',
    acesso: '2026-11-29',
  },
  LEI8706: {
    id: 'LEI8706',
    titulo: 'Lei 8.706/1993, art. 7º, II — SEST/SENAT sobre o salário de contribuição',
    url: 'https://www2.camara.leg.br/legin/fed/lei/1993/lei-8706-14-setembro-1993-374228-publicacaooriginal-1-pl.html',
    acesso: '2026-11-29',
  },
  INRFB1234: {
    id: 'INRFB1234',
    titulo: 'IN RFB 1.234/2012, Anexo I — IRRF de 1,2% no transporte de cargas',
    url: 'http://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=38946',
    acesso: '2026-11-29',
  },
  RIR2018: {
    id: 'RIR2018',
    titulo: 'Decreto 9.580/2018 (RIR/2018), art. 686, I — IRRF do TAC',
    url: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/decreto/d9580.htm',
    acesso: '2026-11-29',
  },
  ANTT: {
    id: 'ANTT',
    titulo: 'ANTT — Política Nacional de Pisos Mínimos de Frete',
    url: 'https://www.gov.br/antt/pt-br/assuntos/cargas/politica-nacional-de-pisos-minimos-de-frete',
    acesso: '2026-11-29',
  },
  SPLIT_RFB: {
    id: 'SPLIT_RFB',
    titulo: 'RFB — split payment: 2027 facultativo, obrigatório para B2B em 2028',
    url: 'https://www.gov.br/fazenda/pt-br/assuntos/noticias/2026/junho/receita-federal-e-comite-gestor-do-ibs-publicam-documentacao-tecnica-da-plataforma-publica-do-split-payment',
    acesso: '2026-11-29',
  },
  CONTRATO: {
    id: 'CONTRATO',
    titulo: 'Contrato, fatura/CT-e e política da empresa (premissa do usuário)',
    url: null,
    acesso: '2026-11-30',
  },
}

const PREMISSA_OPERACIONAL = Object.freeze({
  certeza: 'PREMISSA',
  naturezaNumero: 'ESTIMATIVA',
  fonte: FONTES.CONTRATO,
  nota:
    'Diária, dias, rota, regime da pagadora, proporção tributada e data do split vêm do contrato ' +
    'e da política da empresa; confirme com o contador.',
})

const PROVENIENCIA_RECOMENDACAO = Object.freeze({
  certeza: 'PREMISSA',
  naturezaNumero: 'DERIVADO',
  fonte: FONTES.LC214,
  nota:
    'Recomendação derivada do preço-teto do cenário; é uma hipótese de negociação, não uma ' +
    'economia garantida.',
})

/**
 * Proveniência de um ano do horizonte: 2026 é lei vigente; 2027 a 2033 são
 * alíquotas de referência (o Senado fixa a alíquota definitiva).
 */
export function provenienciaDoAno(ano) {
  const numero = Number(ano)
  if (numero <= 2026) {
    return {
      certeza: 'LEI',
      naturezaNumero: 'OFICIAL',
      fonte: FONTES.LC214,
      nota:
        'Tributos de 2026 vigentes: ICMS interestadual (Resolução do Senado 22/1989), ' +
        'PIS/COFINS e fase de teste da CBS/IBS (LC 214/2025, art. 348).',
    }
  }
  return {
    certeza: 'REFERENCIA',
    naturezaNumero: 'ESTIMATIVA',
    fonte: FONTES.LC214,
    nota:
      'Alíquota de referência; o Senado fixa a alíquota definitiva. O delta pode mudar.',
  }
}

/** Selo das retenções na fonte: regra de lei, salvo quando a fatura é informada. */
function provenienciaDasRetencoes(baseline, retencoes) {
  if (!retencoes || retencoes.fonte === 'INFORMADO') {
    return {
      certeza: 'PREMISSA',
      naturezaNumero: 'ESTIMATIVA',
      fonte: FONTES.CONTRATO,
      nota: 'Retenções informadas na fatura/CT-e; o produto não as recalcula.',
    }
  }
  if (retencoes.fonte === 'SEM_RETENCAO') {
    return {
      certeza: 'PREMISSA',
      naturezaNumero: 'ESTIMATIVA',
      fonte: FONTES.CONTRATO,
      nota: 'Cenário sem retenções na fonte; o caixa do transportador não reproduz o CT-e.',
    }
  }

  const tipo = baseline.tipoTransportador ?? TIPO_PADRAO[baseline.perfil]
  if (tipo === 'TAC') {
    return {
      certeza: 'LEI',
      naturezaNumero: 'DERIVADO',
      fonte: FONTES.LEI8212,
      nota:
        'IRRF pela tabela progressiva sobre 10% do frete (RIR/2018, art. 686, I); INSS de 11% ' +
        'sobre 20% do frete (Lei 8.212/1991, art. 28, § 11); SEST/SENAT de 2,5% sobre 20% ' +
        '(Lei 8.706/1993, art. 7º, II).',
    }
  }
  return {
    certeza: 'LEI',
    naturezaNumero: 'OFICIAL',
    fonte: FONTES.INRFB1234,
    nota:
      'IRRF de 1,2% sobre o frete (IN RFB 1.234/2012, Anexo I, código 6147). Simples e MEI são ' +
      'PJ e não sofrem a retenção previdenciária do autônomo.',
  }
}

const ANO_MIN = 2025
const ANO_MAX = 2033
const ANOS_NORTE = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033]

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

/** Rótulos do tipo de transportador na tela (AUD-012). */
export const TIPOS_TRANSPORTADOR_ROTULOS = Object.freeze({
  TDE: 'TDE — empresa (PJ)',
  TAC: 'TAC — autônomo (PF)',
  SIMPLES: 'Simples Nacional (PJ)',
  MEI: 'MEI (PJ)',
})

/** Tipos aceitos para um perfil; a UI oferece só estes (AUD-012). */
export function tiposTransportadorDoPerfil(perfilId) {
  return COMPATIBILIDADE[perfilId] ?? []
}

/** Tipo derivado quando o usuário não escolhe explicitamente. */
export function tipoTransportadorPadraoDoPerfil(perfilId) {
  return TIPO_PADRAO[perfilId] ?? 'TDE'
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

/** Aceita data ISO `AAAA-MM-DD` com dia/mês reais. */
function dataValida(valor) {
  const entrada = texto(valor)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entrada)) return false
  const [ano, mes, dia] = entrada.split('-').map(Number)
  const data = new Date(Date.UTC(ano, mes - 1, dia))
  return (
    data.getUTCFullYear() === ano &&
    data.getUTCMonth() === mes - 1 &&
    data.getUTCDate() === dia
  )
}

const ROTULOS_NUMERO = {
  diaria: 'a diária',
  valorFrete: 'o valor do frete',
  diariaNegociada: 'a diária negociada',
  proporcaoTributada: 'a proporção tributada',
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

function booleano(valor, campo, padrao) {
  if (valor === undefined || valor === null || texto(valor) === '') return padrao
  if (typeof valor === 'boolean') return valor
  const normalizado = texto(valor).toLowerCase()
  if (['true', '1', 'sim', 'yes'].includes(normalizado)) return true
  if (['false', '0', 'nao', 'não', 'no'].includes(normalizado)) return false
  throw new BaselineInvalidoError(campo, `Informe ${campo} como verdadeiro ou falso.`)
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
      `Regime da pagadora inválido. Use ${REGIMES_PAGADORA.map((regime) => regime.id).join(', ')}.`,
    )
  }
  const creditaCbsIbsSimples = booleano(
    entrada.creditaCbsIbsSimples,
    'creditaCbsIbsSimples',
    false,
  )
  if (creditaCbsIbsSimples && regimePagadora.id !== 'SIMPLES') {
    avisos.push('creditaCbsIbsSimples só vale para a pagadora no Simples; o campo foi ignorado.')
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
    creditaCbsIbsSimples,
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

const COMPROVANTE_SPLIT = 'Exigir comprovante do PSP'

/** Objeto `split` do contrato: o tributo sai do caixa, não do custo. */
function detalharSplit({ ativo, dataInicio, valorSegregado }) {
  const valor = ativo ? arredondar(valorSegregado) : 0
  return {
    ativo: Boolean(ativo),
    dataInicio: dataInicio ?? null,
    valorSegregado: valor,
    efeitoCusto: 0,
    efeitoCaixaPagadora: 0,
    efeitoCaixaTransportador: arredondar(-valor),
    efeitoCaixaFisco: valor,
    comprovante: COMPROVANTE_SPLIT,
    proveniencia: {
      certeza: 'PREMISSA',
      naturezaNumero: 'ESTIMATIVA',
      fonte: FONTES.SPLIT_RFB,
      nota:
        'Data e abrangência são premissa: 2027 é facultativo/gradual e a obrigatoriedade entre ' +
        'empresas deve começar em 2028. Confirme a regulamentação.',
    },
  }
}

/**
 * Split payment do ano (N6): segrega CBS/IBS do pagamento, sem mudar custo nem
 * desembolso.
 *
 * - `AUTO`: 2026 e 2027 inativos; 2028+ ativos para B2B (ou TODOS).
 * - `ATIVO`: ativo de 2027 em diante (adesão facultativa em 2027).
 * - `INATIVO`: sempre fora.
 * - `dataInicio` sobrescreve a regra: o ano/mês só entra se a data de pagamento
 *   (mês representativo) for igual ou posterior.
 * - 2026 nunca tem split: o destaque de 1% é compensado pelo transportador.
 */
export function calcularSplitDoAno({
  ano,
  mes,
  cbs = 0,
  ibs = 0,
  tipoOperacao = 'B2B',
  regra = null,
}) {
  if (!regra) return detalharSplit({ ativo: false, dataInicio: null, valorSegregado: 0 })

  const modo = String(regra.modo ?? 'AUTO').toUpperCase()
  if (modo === 'INATIVO' || Number(ano) <= 2026) {
    return detalharSplit({ ativo: false, dataInicio: null, valorSegregado: 0 })
  }

  const valorIbsCbs = Number(cbs) + Number(ibs)
  if (regra.dataInicio) {
    const dataPagamento = `${ano}-${String(mes).padStart(2, '0')}-01`
    const ativo = dataPagamento >= String(regra.dataInicio)
    return detalharSplit({
      ativo,
      dataInicio: String(regra.dataInicio),
      valorSegregado: ativo ? valorIbsCbs : 0,
    })
  }

  if (modo === 'ATIVO') {
    return detalharSplit({
      ativo: true,
      dataInicio: '2027-01-01',
      valorSegregado: valorIbsCbs,
    })
  }

  const abrangencia = String(regra.abrangencia ?? 'B2B').toUpperCase()
  const ativo = Number(ano) >= 2028 && (abrangencia === 'TODOS' || tipoOperacao === 'B2B')
  return detalharSplit({
    ativo,
    dataInicio: ativo ? '2028-01-01' : null,
    valorSegregado: ativo ? valorIbsCbs : 0,
  })
}

/**
 * Calcula o baseline a partir dos campos normalizados.
 *
 * As opções permitem reutilizar a mesma conta no cenário do norte: `bruto`
 * substitui o preço, `proporcaoTributada` limita o crédito e `incluirRetencoes`
 * liga/desliga a retenção na fonte. Quando `bruto` é informado, os tributos são
 * recalculados pela tabela do ano — a fatura só vale para o próprio ano-base.
 *
 * @param {object} opcoes
 * @param {object} opcoes.baseline baseline devolvido por `normalizarBaseline`
 * @param {object} opcoes.taxas `{ porAno: Map }` de `taxasDoFretePorAno`
 * @param {number} [opcoes.bruto] preço do cenário; ausente usa diária × dias
 * @param {number} [opcoes.proporcaoTributada] 0–100; padrão 100
 * @param {boolean} [opcoes.creditoDisponivel] padrão true
 * @param {boolean} [opcoes.incluirRetencoes] padrão true
 * @param {object} [opcoes.split] `{ ativo, valorSegregado }` para uma fatura informada
 * @param {object|null} [opcoes.splitRegra] `{ modo, dataInicio, abrangencia }` do cenário
 * @returns {object} baseline com composição, crédito, caixa e identidade
 */
export function calcularBaseline({
  baseline,
  taxas,
  bruto: brutoInformado = null,
  proporcaoTributada = 100,
  creditoDisponivel = true,
  incluirRetencoes = true,
  split: splitInformado = null,
  splitRegra = null,
}) {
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

  // `usaFatura` só vale para o ano-base informado. Nos anos do cenário o preço
  // muda e os tributos precisam ser recalculados pela tabela do ano, não
  // reaproveitados da fatura.
  const usaFatura = baseline.modo === 'INFORMADO' && brutoInformado === null
  const bruto = arredondar(
    brutoInformado ?? (baseline.modo === 'INFORMADO' ? baseline.valorFrete : baseline.diaria * dias),
  )
  const diaria =
    brutoInformado === null && baseline.modo !== 'INFORMADO'
      ? arredondar(baseline.diaria)
      : arredondar(bruto / dias)

  const icms =
    usaFatura && baseline.icms !== null && baseline.icms !== undefined
      ? baseline.icms
      : arredondar((bruto * percentuais.icms) / 100)
  const pis =
    usaFatura && baseline.pis !== null && baseline.pis !== undefined
      ? baseline.pis
      : arredondar((bruto * percentuais.pis) / 100)
  const cofins =
    usaFatura && baseline.cofins !== null && baseline.cofins !== undefined
      ? baseline.cofins
      : arredondar((bruto * percentuais.cofins) / 100)
  const cbs = arredondar((bruto * percentuais.cbs) / 100)
  const ibs = arredondar((bruto * percentuais.ibs) / 100)

  if (usaFatura && arredondar(icms + pis + cofins) > bruto + 0.005) {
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
  const regimeBase = regimePagadoraPorId(baseline.regimePagadora)
  const regime =
    baseline.creditaCbsIbsSimples && regimeBase?.id === 'SIMPLES'
      ? { ...regimeBase, creditaCbsIbs: true }
      : regimeBase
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

  const proporcao = Math.max(0, Math.min(100, Number(proporcaoTributada) || 0))
  const destaqueCredito = {
    icms: arredondar(icms),
    pisCofins: arredondar(pis + cofins),
    cbsIbs: arredondar(cbs + ibs),
  }
  const detalheCredito = {
    fonte: 'CALCULADO',
    icms: null,
    pisCofins: null,
    cbsIbs: null,
    proveniencia: {
      certeza: 'LEI',
      naturezaNumero: 'DERIVADO',
      fonte: FONTES.LC214,
      nota:
        'Regra de crédito da LC 214/2025; a proporção tributada e o regime da pagadora são ' +
        'premissas — confirme com o contador.',
    },
  }
  let creditoAproveitavel
  if (baseline.tipoOperacao === 'B2C' || !creditoDisponivel) {
    creditoAproveitavel = 0
    detalheCredito.fonte = baseline.tipoOperacao === 'B2C' ? 'B2C' : 'SEM_CREDITO'
  } else if (usaFatura && baseline.creditoTomado !== null && baseline.creditoTomado !== undefined) {
    const creditoBase = arredondar(baseline.creditoTomado)
    if (creditoBase > creditoPotencial + 0.02) {
      avisos.push(
        `O crédito informado (R$ ${formatar(creditoBase)}) é maior que a carga efetiva do ano ` +
          `(R$ ${formatar(creditoPotencial)}). Confira a fatura.`,
      )
    }
    creditoAproveitavel = arredondar((creditoBase * proporcao) / 100)
    detalheCredito.fonte = 'INFORMADO'
    detalheCredito.total = creditoBase
  } else {
    // Proporção por tributo: cada crédito é limitado ao destaque do próprio
    // tributo. O total é a soma dos aproveitáveis, não uma proporção do total.
    let soma = 0
    for (const tributo of ['icms', 'pisCofins', 'cbsIbs']) {
      const percentual = Number(calculado[tributo]) || 0
      const potencial = arredondar((bruto * percentual) / 100)
      const destaque = destaqueCredito[tributo]
      const proporcional = (potencial * proporcao) / 100
      const aproveitavel = arredondar(Math.min(proporcional, destaque))
      detalheCredito[tributo] = {
        potencial,
        destaque,
        aproveitavel,
        limitado: proporcional > destaque + 0.005,
      }
      soma += aproveitavel
    }
    creditoAproveitavel = arredondar(soma)
  }
  creditoAproveitavel = Math.max(0, Math.min(creditoAproveitavel, bruto))
  // Compara com o destaque do DOCUMENTO, não com o potencial efetivo: em 2026 o
  // 1% de teste aparece no CT-e e não vira crédito (AUD-004). Nos demais anos os
  // dois coincidem.
  const creditoNaoAproveitado = arredondar(Math.max(0, cargaDestacada - creditoAproveitavel))
  const creditoPct = bruto > 0 ? quatro((creditoAproveitavel / bruto) * 100) : 0
  const custoLiq = arredondar(bruto - creditoAproveitavel)

  const valePedagio = arredondar(baseline.valePedagio ?? 0)
  const taxasForaBase = arredondar(baseline.taxasForaBase ?? 0)
  const desconto = arredondar(baseline.desconto ?? 0)
  const desembolso = arredondar(bruto + valePedagio + taxasForaBase - desconto)

  let retencoes
  if (!incluirRetencoes) {
    retencoes = { irrf: 0, inss: 0, sestSenat: 0, total: 0, fonte: 'SEM_RETENCAO', itens: [] }
  } else if (usaFatura && baseline.retencoes) {
    retencoes = { ...baseline.retencoes, fonte: 'INFORMADO', itens: [] }
  } else {
    retencoes = {
      ...calcularRetencoes({ base: bruto, tipoTransportador: baseline.tipoTransportador }),
      fonte: 'CALCULADO',
    }
  }

  // O split payment é caixa, não tributo: segrega o CBS/IBS do ano no pagamento.
  // A fatura informada pode trazer o valor; o cenário usa a regra do N6.
  const split = splitInformado
    ? detalharSplit({
        ativo: Boolean(splitInformado.ativo),
        dataInicio: splitInformado.dataInicio ?? null,
        valorSegregado: splitInformado.valorSegregado ?? 0,
      })
    : calcularSplitDoAno({
        ano,
        mes,
        cbs,
        ibs,
        tipoOperacao: baseline.tipoOperacao,
        regra: splitRegra,
      })
  if (split.valorSegregado > bruto + 0.005) {
    throw new BaselineInvalidoError(
      'split',
      'O valor segregado do split payment supera o frete; confira as alíquotas e a base.',
    )
  }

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
  const proveniencia = provenienciaDoAno(ano)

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

    certeza: proveniencia.certeza,
    naturezaNumero: proveniencia.naturezaNumero,
    fonte: proveniencia.fonte,
    nota: proveniencia.nota,
    premissa: PREMISSA_OPERACIONAL,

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
    detalheCredito,
    custoLiq,

    desembolso,
    valePedagio,
    taxasForaBase,
    desconto,
    terceiros,

    retencoes: { ...retencoes, proveniencia: provenienciaDasRetencoes(baseline, retencoes) },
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

/**
 * Valida a política de preço e os parâmetros do cenário.
 *
 * O split payment ainda não incide (N6): aceitar `ATIVO` agora daria a impressão
 * de que o caixa já está sendo segregado. `AUTO` e `INATIVO` seguem sem split.
 */
export function normalizarCenario(entrada) {
  const dados = entrada && typeof entrada === 'object' && !Array.isArray(entrada) ? entrada : {}

  const politicaPreco = texto(dados.politicaPreco ?? 'TRAVADO').toUpperCase()
  if (!POLITICAS_PRECO.includes(politicaPreco)) {
    throw new BaselineInvalidoError(
      'politicaPreco',
      `Política de preço inválida. Use ${POLITICAS_PRECO.join(', ')}.`,
    )
  }

  let diariaNegociada = null
  if (politicaPreco === 'NEGOCIADO') {
    diariaNegociada = numeroOpcional(dados.diariaNegociada, 'diariaNegociada', {
      min: 0.01,
      max: 100_000,
      mensagem: 'O preço negociado não pode ser zero. Informe a diária negociada.',
    })
    if (diariaNegociada === null) {
      throw new BaselineInvalidoError(
        'diariaNegociada',
        'O preço negociado não pode ser zero. Informe a diária negociada.',
      )
    }
  } else if (dados.diariaNegociada !== undefined && dados.diariaNegociada !== null) {
    diariaNegociada = numeroOpcional(dados.diariaNegociada, 'diariaNegociada', {
      min: 0.01,
      max: 100_000,
    })
  }

  const proporcaoTributada =
    numeroOpcional(dados.proporcaoTributada, 'proporcaoTributada', {
      min: 0,
      max: 100,
      mensagem: 'Informe a proporção tributada entre 0% e 100%.',
    }) ?? 100

  const creditoDisponivel = booleano(dados.creditoDisponivel, 'creditoDisponivel', true)
  const incluirRetencoes = booleano(dados.incluirRetencoes, 'incluirRetencoes', true)

  const splitPayment = texto(dados.splitPayment ?? 'AUTO').toUpperCase()
  if (!MODOS_SPLIT.includes(splitPayment)) {
    throw new BaselineInvalidoError(
      'splitPayment',
      `Modo de split inválido. Use ${MODOS_SPLIT.join(', ')}.`,
    )
  }

  const splitAbrangencia = texto(dados.splitAbrangencia ?? 'B2B').toUpperCase()
  if (!ABRANGENCIAS_SPLIT.includes(splitAbrangencia)) {
    throw new BaselineInvalidoError(
      'splitAbrangencia',
      `Abrangência do split inválida. Use ${ABRANGENCIAS_SPLIT.join(' ou ')}.`,
    )
  }

  let splitDataInicio = null
  if (
    dados.splitDataInicio !== undefined &&
    dados.splitDataInicio !== null &&
    texto(dados.splitDataInicio) !== ''
  ) {
    splitDataInicio = texto(dados.splitDataInicio)
    if (!dataValida(splitDataInicio)) {
      throw new BaselineInvalidoError(
        'splitDataInicio',
        'Data do split inválida. Use o formato AAAA-MM-DD.',
      )
    }
  }

  return {
    politicaPreco,
    diariaNegociada,
    proporcaoTributada,
    creditoDisponivel,
    incluirRetencoes,
    splitPayment,
    splitDataInicio,
    splitAbrangencia,
  }
}

/**
 * Os três deltas do norte. A identidade `ΔCusto = ΔCaixa − ΔCrédito` vale
 * porque o cenário herda vale-pedágio, taxas fora da base e desconto.
 */
export function montarDelta(base, cenario) {
  const custo = arredondar(cenario.custoLiq - base.custoLiq)
  const caixa = arredondar(cenario.desembolso - base.desembolso)
  const credito = arredondar(cenario.creditoAproveitavel - base.creditoAproveitavel)
  const diferenca = arredondar(custo - (caixa - credito))

  return {
    custo,
    caixa,
    credito,
    custoPct: base.custoLiq ? quatro((custo / base.custoLiq) * 100) : null,
    creditoPct: base.creditoAproveitavel ? quatro((credito / base.creditoAproveitavel) * 100) : null,
    caixaPct: base.desembolso ? quatro((caixa / base.desembolso) * 100) : null,
    transportador: arredondar(cenario.caixaLiquidoTransportador - base.caixaLiquidoTransportador),
    fisco: arredondar(cenario.caixaFisco - base.caixaFisco),
    identidade: { diferenca, fecha: Math.abs(diferenca) <= 0.02 },
  }
}

/** Carga do transportador: a efetiva do documento ou o DAS, no Simples/MEI. */
function cargaTransportador(baseline, calculado) {
  const temDas = baseline.dasTotal !== null && baseline.dasTotal !== undefined
  if (temDas && (baseline.perfil === 'SIMPLES_DAS' || baseline.perfil === 'AUTONOMO_MEI')) {
    return Number(baseline.dasTotal)
  }
  return calculado.cargaEfetivaPct
}

function linhaDaSerie({ ano, mes, baseline, cenario, delta, politicaPreco, ehBaseline }) {
  const proveniencia = provenienciaDoAno(ano)
  return {
    ano,
    mes,
    certeza: proveniencia.certeza,
    naturezaNumero: proveniencia.naturezaNumero,
    fonte: proveniencia.fonte,
    nota: proveniencia.nota,
    premissa: PREMISSA_OPERACIONAL,
    dias: baseline.dias,
    diasCalendario: cenario.diasCalendario,
    bruto: cenario.bruto,
    cargaDestacada: cenario.cargaDestacada,
    cargaEfetiva: cenario.cargaEfetiva,
    cargaDestacadaPct: cenario.cargaDestacadaPct,
    cargaEfetivaPct: cenario.cargaEfetivaPct,
    creditoPotencial: cenario.creditoPotencial,
    creditoAproveitavel: cenario.creditoAproveitavel,
    creditoNaoAproveitado: cenario.creditoNaoAproveitado,
    creditoPct: cenario.creditoPct,
    detalheCredito: cenario.detalheCredito,
    custoLiq: cenario.custoLiq,
    desembolso: cenario.desembolso,
    terceiros: cenario.terceiros,
    retencoes: cenario.retencoes,
    das: cenario.das,
    liquidoTransportador: cenario.liquidoTransportador,
    caixaTransportador: cenario.caixaTransportador,
    caixaLiquidoTransportador: cenario.caixaLiquidoTransportador,
    caixaFisco: cenario.caixaFisco,
    caixaFiscoPagadora: cenario.caixaFiscoPagadora,
    split: cenario.split,
    identidade: cenario.identidade,
    politicaPreco,
    ehBaseline,
    delta,
  }
}

/** Próximo marco relevante depois do ano-base (datas de virada da reforma). */
function proximoMarco(anoBase) {
  return [2027, 2028, 2029, 2033].find((marco) => marco > Number(anoBase)) ?? 2033
}

const moeda = (valor) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(valor) || 0)

/** `2026-12-31` → `31/12/2026`. */
function dataBr(iso) {
  const [ano, mes, dia] = String(iso).split('-')
  return `${dia}/${mes}/${ano}`
}

/**
 * Receita do transportador depois do tributo do documento: `bruto − carga
 * efetiva` no regime regular e `bruto − DAS` no Simples/MEI.
 */
function receitaLiquidaDoTransportador(baseline, calculado) {
  const temDas = baseline.dasTotal !== null && baseline.dasTotal !== undefined
  if (temDas && (baseline.perfil === 'SIMPLES_DAS' || baseline.perfil === 'AUTONOMO_MEI')) {
    return arredondar(calculado.bruto - calculado.das)
  }
  return arredondar(calculado.bruto - calculado.cargaEfetiva)
}

/**
 * Ponto de equilíbrio do ano (N4).
 *
 * - `precoTeto` é o preço que mantém o custo líquido do baseline: o preço atual
 *   da pagadora dividido pelo crédito que o cenário transfere.
 * - `precoPiso` é o preço que preserva a receita do transportador depois da
 *   carga. No regime regular é `bruto × (1 − carga base) ÷ (1 − carga do ano)`.
 *   No Simples/MEI o piso usa o DAS e a parcela de insumos: a carga do
 *   transportador não é o destaque do documento, então o repasse cheio daria um
 *   piso falso.
 * - `gap` é `piso − teto`; positivo significa que não há faixa de acordo: o
 *   transportador precisa de mais do que a pagadora pode pagar sem piorar.
 *
 * O efeito no transportador é publicado junto porque o “ganho” do preço travado
 * é uma hipótese de negociação, não uma economia garantida (AUD-007).
 */
export function calcularBreakEven({ baseline, base, cenario, ano }) {
  const anoNumero = Number(ano ?? cenario.ano)
  const custoBase = Number(base.custoLiq)
  const creditoCenario = Number(cenario.creditoPct)
  const temCredito = Number.isFinite(creditoCenario) && creditoCenario < 100
  const precoTeto =
    custoBase > 0 && temCredito ? arredondar(custoBase / (1 - creditoCenario / 100)) : null
  const diariaTeto = precoTeto === null ? null : arredondar(precoTeto / baseline.dias)
  const variacaoPct =
    precoTeto === null || !base.bruto ? null : quatro((precoTeto / base.bruto - 1) * 100)

  let precoPiso = null
  let fontePiso = null
  if (baseline.perfil === 'SIMPLES_DAS' || baseline.perfil === 'AUTONOMO_MEI') {
    const temDas = baseline.dasTotal !== null && baseline.dasTotal !== undefined
    const temInsumos = baseline.insumos !== null && baseline.insumos !== undefined
    if (temDas && temInsumos && Number(baseline.dasTotal) > 0 && Number(baseline.dasTotal) < 100) {
      const fator = fatorRepasse(base.cargaEfetivaPct, cenario.cargaEfetivaPct) ?? 1
      const das = Number(baseline.dasTotal) / 100
      const insumos = Number(baseline.insumos) / 100
      // P = bruto × (1 − DAS + insumos × (fator − 1)) ÷ (1 − DAS): preserva a
      // margem quando o custo dos insumos acompanha a carga do frete.
      precoPiso = arredondar((base.bruto * (1 - das + insumos * (fator - 1))) / (1 - das))
      fontePiso = 'margem'
    }
  } else {
    const cargaBase = Number(base.cargaEfetivaPct)
    const cargaAno = Number(cenario.cargaEfetivaPct)
    if (cargaAno < 100) {
      precoPiso = arredondar((base.bruto * (1 - cargaBase / 100)) / (1 - cargaAno / 100))
      fontePiso = 'carga'
    }
  }

  const gap = precoPiso === null || precoTeto === null ? null : arredondar(precoPiso - precoTeto)
  const receitaHoje = receitaLiquidaDoTransportador(baseline, base)
  const receitaAno = receitaLiquidaDoTransportador(baseline, cenario)

  return {
    ano: anoNumero,
    bruto: base.bruto,
    custoBase,
    creditoPct: creditoCenario,
    cargaBase: base.cargaEfetivaPct,
    cargaAno: cenario.cargaEfetivaPct,
    precoTeto,
    diariaTeto,
    variacaoPct,
    precoPiso,
    fontePiso,
    gap,
    data: `${anoNumero}-01-01`,
    transportador: {
      hoje: receitaHoje,
      ano: receitaAno,
      variacao: arredondar(receitaAno - receitaHoje),
    },
    proveniencia: {
      certeza: 'PREMISSA',
      naturezaNumero: 'DERIVADO',
      fonte: FONTES.ANTT,
      nota:
        'Faixa derivada do custo líquido de hoje e da carga do ano; não é cotação de mercado ' +
        'nem piso ANTT.',
    },
  }
}

/**
 * Recomendações acionáveis do ano escolhido (N4).
 *
 * A ordem é a de leitura: primeiro o conflito de faixa (piso acima do teto),
 * depois o caixa, depois o preço. Toda ação leva `data`, `impactoAnual` e uma
 * `condicao`; o `MANTER` é o único que pode ser neutro.
 */
export function recomendar({ baseline, base, cenario, ano, breakEven: be, delta, deltaAnual, split }) {
  const acoes = []
  // A ação de preço compara o teto com o preço que o cenário efetivamente paga
  // (AUD-026). Usar `base.bruto` fazia REPASSE e NEGOCIADO receberem a ação do
  // cenário travado, com impacto e texto errados.
  const precoAtual = cenario.bruto
  const acrescentar = (acao, campos) => {
    acoes.push({
      id: `R${acoes.length + 1}`,
      acao,
      valor: 0,
      unidade: 'MES',
      data: be.data,
      texto: '',
      impactoAnual: 0,
      condicao: null,
      ...PROVENIENCIA_RECOMENDACAO,
      ...campos,
    })
  }

  if (!(base.custoLiq > 0)) {
    acrescentar('MANTER', {
      texto:
        'Baseline sem custo líquido: não há ponto de equilíbrio. Confira o crédito, a proporção ' +
        'tributada e o valor do frete.',
      condicao: 'baseline sem custo',
    })
    return acoes
  }

  if (be.precoTeto === null) {
    acrescentar('MANTER', {
      texto:
        'O cenário aproveita 100% do frete como crédito: não há preço-teto. Confira a proporção ' +
        'tributada e o regime da pagadora.',
      condicao: 'crédito de 100% no cenário',
    })
    return acoes
  }

  if (be.precoTeto < 0) {
    acrescentar('CONFERIR_DOCUMENTO', {
      texto:
        'O crédito do cenário é maior que o custo: o preço-teto não é aplicável. Verifique a ' +
        'proporção tributada.',
      condicao: 'crédito acima do custo',
    })
    return acoes
  }

  const semFaixa = be.gap !== null && be.gap > 0.005
  const custoNeutro = Math.abs(deltaAnual.custo) <= 0.005
  const caixaEntra = deltaAnual.caixa > 0.005
  const efeitoNoCusto =
    deltaAnual.custo > 0.005
      ? `sobe ${moeda(deltaAnual.custo)}/ano`
      : deltaAnual.custo < -0.005
        ? `cai ${moeda(Math.abs(deltaAnual.custo))}/ano`
        : 'não muda'

  if (semFaixa) {
    acrescentar('TROCAR_REGIME', {
      valor: be.gap,
      texto:
        `Atenção: não há faixa de acordo. O piso do transportador é ${moeda(be.precoPiso)} e o seu teto é ` +
        `${moeda(be.precoTeto)}. Gap de ${moeda(be.gap)}/mês. Renegocie escopo, regime ou prazo — ` +
        'ou contrate um transportador com carga menor.',
      impactoAnual: arredondar(be.gap * 12),
      condicao: 'se o preço não mudar',
    })
  } else if (custoNeutro && caixaEntra) {
    acrescentar('PROVISIONAR_CAIXA', {
      valor: delta.caixa,
      texto:
        `O custo líquido não muda, mas o caixa sai: provisione ${moeda(delta.caixa)}/mês ` +
        `(${moeda(deltaAnual.caixa)}/ano). O desembolso sobe porque o preço embute a carga; ` +
        'o crédito devolve a diferença na apuração.',
      impactoAnual: deltaAnual.caixa,
      condicao: 'se o transportador repassar a carga',
    })
  } else if (be.precoTeto < precoAtual - 0.005) {
    const prazo = `${ano - 1}-12-31`
    acrescentar('RENEGOCIAR', {
      valor: be.precoTeto,
      diaria: be.diariaTeto,
      data: prazo,
      texto:
        `Ação: renegocie para até ${moeda(be.precoTeto)} (${moeda(be.diariaTeto)}/dia) até ` +
        `${dataBr(prazo)}. No preço atual de ${moeda(precoAtual)}, seu custo líquido em ${ano} ` +
        `${efeitoNoCusto} contra o custo de hoje.`,
      impactoAnual: deltaAnual.custo,
      condicao: 'se o preço não mudar',
    })
  } else if (be.precoTeto > precoAtual + 0.005) {
    const efeito = be.transportador.variacao
    const ladoTransportador =
      efeito < -0.005
        ? `a receita do transportador depois do tributo cai ${moeda(Math.abs(efeito))}/mês`
        : efeito > 0.005
          ? `a receita do transportador depois do tributo sobe ${moeda(efeito)}/mês`
          : 'a receita do transportador depois do tributo não muda'
    acrescentar('PAGAR_ATE', {
      valor: be.precoTeto,
      diaria: be.diariaTeto,
      texto:
        `Ação: pague até ${moeda(be.precoTeto)} (${moeda(be.diariaTeto)}/dia) a partir de ${be.data} ` +
        'sem aumentar seu custo. ' +
        `Hipótese: com o preço travado em ${moeda(precoAtual)}, seu custo ${efeitoNoCusto} contra ` +
        'o de hoje; ' +
        `${ladoTransportador} — é divisão de ganho, não um ganho garantido.`,
      impactoAnual: deltaAnual.custo,
      condicao: 'se o transportador aceitar o preço travado',
    })
  } else {
    acrescentar('MANTER', {
      texto:
        `O contrato está neutro em ${ano}: o preço-teto (${moeda(be.precoTeto)}) está no nível do ` +
        'preço atual. Reavalie no próximo marco.',
      condicao: 'preço e crédito estáveis',
    })
  }

  if (split?.ativo) {
    acrescentar('CONFERIR_DOCUMENTO', {
      valor: arredondar(split.valorSegregado ?? 0),
      texto:
        `Exija o comprovante do split payment de ${moeda(split.valorSegregado)} antes de pagar. ` +
        'O valor total não muda; muda quem recebe e quando.',
      impactoAnual: 0,
      condicao: 'split payment ativo',
    })
  }

  return acoes
}

/**
 * Constrói o norte: o baseline do ano-base e a série de 2026 a 2033 com os três
 * deltas. O cenário herda a operação do baseline e só varia o preço.
 *
 * @param {object} opcoes
 * @param {object} opcoes.baseline baseline normalizado
 * @param {object} opcoes.taxas `{ porAno: Map }`
 * @param {'TRAVADO'|'REPASSE'|'NEGOCIADO'} [opcoes.politicaPreco]
 * @param {number|null} [opcoes.diariaNegociada] obrigatória no NEGOCIADO
 * @param {number} [opcoes.proporcaoTributada] 0–100
 * @param {boolean} [opcoes.creditoDisponivel]
 * @param {boolean} [opcoes.incluirRetencoes]
 * @param {'AUTO'|'ATIVO'|'INATIVO'} [opcoes.splitPayment]
 * @param {string|null} [opcoes.splitDataInicio] `AAAA-MM-DD`; sobrescreve o AUTO
 * @param {'B2B'|'TODOS'} [opcoes.splitAbrangencia]
 * @param {number|null} [opcoes.anoAlvo] ano da recomendação (padrão: próximo marco)
 */
export function construirNorte({
  baseline,
  taxas,
  politicaPreco = 'TRAVADO',
  diariaNegociada = null,
  proporcaoTributada = 100,
  creditoDisponivel = true,
  incluirRetencoes = true,
  splitPayment = 'AUTO',
  splitDataInicio = null,
  splitAbrangencia = 'B2B',
  anoMensal = null,
  anoAlvo = null,
}) {
  if (!baseline || typeof baseline !== 'object') {
    throw new BaselineInvalidoError('baseline', 'Envie o baseline normalizado.')
  }

  const politica = String(politicaPreco ?? 'TRAVADO').toUpperCase()
  if (!POLITICAS_PRECO.includes(politica)) {
    throw new BaselineInvalidoError(
      'politicaPreco',
      `Política de preço inválida. Use ${POLITICAS_PRECO.join(', ')}.`,
    )
  }
  const split = String(splitPayment ?? 'AUTO').toUpperCase()
  if (!MODOS_SPLIT.includes(split)) {
    throw new BaselineInvalidoError(
      'splitPayment',
      `Modo de split inválido. Use ${MODOS_SPLIT.join(', ')}.`,
    )
  }
  const abrangencia = String(splitAbrangencia ?? 'B2B').toUpperCase()
  if (!ABRANGENCIAS_SPLIT.includes(abrangencia)) {
    throw new BaselineInvalidoError(
      'splitAbrangencia',
      `Abrangência do split inválida. Use ${ABRANGENCIAS_SPLIT.join(' ou ')}.`,
    )
  }
  let dataInicio = null
  if (splitDataInicio !== undefined && splitDataInicio !== null && texto(splitDataInicio) !== '') {
    dataInicio = texto(splitDataInicio)
    if (!dataValida(dataInicio)) {
      throw new BaselineInvalidoError(
        'splitDataInicio',
        'Data do split inválida. Use o formato AAAA-MM-DD.',
      )
    }
  }

  const diariaCenario = Number(diariaNegociada)
  if (politica === 'NEGOCIADO' && (!Number.isFinite(diariaCenario) || diariaCenario <= 0)) {
    throw new BaselineInvalidoError(
      'diariaNegociada',
      'O preço negociado não pode ser zero. Informe a diária negociada.',
    )
  }

  const proporcao = Math.max(0, Math.min(100, Number(proporcaoTributada) || 0))
  const opcoes = {
    proporcaoTributada: proporcao,
    creditoDisponivel,
    incluirRetencoes,
    splitRegra: { modo: split, dataInicio, abrangencia },
  }
  // O baseline é o retrato de hoje: crédito disponível, retenção na fonte e
  // proporção cheia. As premissas do cenário valem só para os anos projetados.
  const base = calcularBaseline({ baseline, taxas })
  const cargaBase = cargaTransportador(baseline, base)

  const avisos = [...base.avisos]
  if (!incluirRetencoes) {
    avisos.push('Cenário sem retenções na fonte: o caixa do transportador não reproduz o CT-e.')
  }
  if (proporcao < 100) {
    avisos.push(`Proporção tributada de ${formatar(proporcao)}% aplicada ao crédito.`)
  }
  if (split === 'ATIVO') {
    avisos.push(
      'Split ATIVO: adesão facultativa em 2027; em 2026 não há split — o destaque de 1% é ' +
        'compensado pelo transportador.',
    )
  } else if (split === 'AUTO') {
    if (baseline.tipoOperacao === 'B2C') {
      avisos.push(
        'Para B2C, a data do split não está fixada; o padrão é não segregar. Confirme a regulamentação.',
      )
    } else {
      avisos.push('Split AUTO: inativo em 2026 e 2027; obrigatório para B2B a partir de 2028 (RFB).')
    }
  } else {
    avisos.push('Split INATIVO em todos os anos; a partir de 2028 o padrão B2B passa a segregar.')
  }
  if (dataInicio) {
    avisos.push(
      `Split a partir de ${dataBr(dataInicio)} (data informada); o total pago não muda, mas o ` +
        'transportador recebe menos.',
    )
  }
  if (
    politica === 'REPASSE' &&
    (baseline.perfil === 'SIMPLES_DAS' || baseline.perfil === 'AUTONOMO_MEI') &&
    (baseline.dasTotal === null || baseline.dasTotal === undefined)
  ) {
    avisos.push(
      'Simples/MEI sem DAS informado: o repasse usa a carga do documento, não o DAS do transportador. ' +
        'Informe dasTotal para o piso correto.',
    )
  }
  if (
    (baseline.perfil === 'SIMPLES_DAS' || baseline.perfil === 'AUTONOMO_MEI') &&
    (baseline.dasTotal === null ||
      baseline.dasTotal === undefined ||
      baseline.insumos === null ||
      baseline.insumos === undefined)
  ) {
    avisos.push(
      'Simples/MEI sem DAS e insumos: o piso do transportador não é calculado e o gap fica sem resposta. ' +
        'Informe dasTotal e insumos para o piso pela margem.',
    )
  }

  const anoBasePadrao = ANOS_NORTE.includes(Number(baseline.ano))
    ? Number(baseline.ano)
    : ANOS_NORTE[0]
  const anoMensalNumero =
    anoMensal === undefined || anoMensal === null ? anoBasePadrao : Number(anoMensal)
  if (!Number.isInteger(anoMensalNumero) || !ANOS_NORTE.includes(anoMensalNumero)) {
    throw new BaselineInvalidoError(
      'anoMensal',
      `Ano da visão mensal inválido. Use ${ANOS_NORTE.join(', ')}.`,
    )
  }

  const anoAlvoNumero =
    anoAlvo === undefined || anoAlvo === null ? proximoMarco(Number(baseline.ano)) : Number(anoAlvo)
  if (!Number.isInteger(anoAlvoNumero) || !ANOS_NORTE.includes(anoAlvoNumero)) {
    throw new BaselineInvalidoError(
      'anoAlvo',
      `Ano da recomendação inválido. Use ${ANOS_NORTE.join(', ')}.`,
    )
  }

  const referenciaDoAno = (ano) =>
    ano === Number(baseline.ano)
      ? base
      : calcularBaseline({
          baseline: { ...baseline, ano, avisos: [] },
          taxas,
          bruto: base.bruto,
          ...opcoes,
        })

  const precoDoAno = (ano, referencia) => {
    if (politica === 'TRAVADO') return base.bruto
    if (politica === 'REPASSE') {
      const fator = fatorRepasse(cargaBase, cargaTransportador(baseline, referencia))
      if (fator === null) {
        throw new BaselineInvalidoError(
          'politicaPreco',
          `Não é possível repassar a carga de ${ano}: a carga do transportador chega a 100%.`,
        )
      }
      return arredondar(base.bruto * fator)
    }
    return arredondar(diariaCenario * baseline.dias)
  }

  const cenarioDoAno = (ano, referencia, bruto) =>
    Math.abs(bruto - referencia.bruto) <= 0.005 &&
    (ano !== Number(baseline.ano) || (proporcao === 100 && creditoDisponivel && incluirRetencoes))
      ? referencia
      : calcularBaseline({
          baseline: { ...baseline, ano, avisos: [] },
          taxas,
          bruto,
          ...opcoes,
        })

  const anualizar = (linha) => ({
    ...linha,
    custoLiq: arredondar(linha.custoLiq * 12),
    desembolso: arredondar(linha.desembolso * 12),
    creditoAproveitavel: arredondar(linha.creditoAproveitavel * 12),
    caixaLiquidoTransportador: arredondar(linha.caixaLiquidoTransportador * 12),
    caixaFisco: arredondar(linha.caixaFisco * 12),
  })

  const cenarios = new Map()
  const anos = ANOS_NORTE.map((ano) => {
    const referencia = referenciaDoAno(ano)
    const bruto = precoDoAno(ano, referencia)
    const cenario = cenarioDoAno(ano, referencia, bruto)
    cenarios.set(ano, cenario)
    const calendario = calendarioDoAno(ano, 'UTEIS')
    const delta = montarDelta(base, cenario)
    const linha = linhaDaSerie({
      ano,
      mes: baseline.mes,
      baseline,
      cenario,
      delta,
      politicaPreco: politica,
      ehBaseline: ano === Number(baseline.ano),
    })

    // A soma dos 12 meses calendário tem de ser exatamente o total anual. Por
    // isso o total é a soma dos totais mensais arredondados, não uma única
    // multiplicação que poderia divergir um centavo.
    const totalAnoCalendario = MESES.reduce(
      (soma, { mes }) => arredondar(soma + arredondar(cenario.diaria * diasNoMes(ano, mes, 'UTEIS'))),
      0,
    )

    return {
      ...linha,
      mesRepresentativo: baseline.mes,
      // Na linha anual, `diasCalendario` é o total do ano (253 em 2026), não o
      // mês representativo. `dias` continua sendo o mensal normalizado.
      diasCalendarioMes: linha.diasCalendario,
      diasCalendario: calendario.totalDias,
      diasNormalizadosAno: baseline.dias * 12,
      totalAnoNormalizado: arredondar(cenario.bruto * 12),
      totalAnoCalendario,
      deltaAnual: montarDelta(anualizar(base), anualizar(cenario)),
      breakEven: calcularBreakEven({ baseline, base, cenario, ano }),
    }
  })

  const referenciaMensal = referenciaDoAno(anoMensalNumero)
  const brutoMensal = precoDoAno(anoMensalNumero, referenciaMensal)
  const meses = MESES.map(({ mes, nome, curto }) => {
    const noMesBase =
      anoMensalNumero === Number(baseline.ano) &&
      mes === Number(baseline.mes) &&
      Math.abs(brutoMensal - base.bruto) <= 0.005 &&
      proporcao === 100 &&
      creditoDisponivel &&
      incluirRetencoes
    const cenario = noMesBase
      ? base
      : calcularBaseline({
          baseline: { ...baseline, ano: anoMensalNumero, mes, avisos: [] },
          taxas,
          bruto: brutoMensal,
          ...opcoes,
        })
    const linha = linhaDaSerie({
      ano: anoMensalNumero,
      mes,
      baseline,
      cenario,
      delta: montarDelta(base, cenario),
      politicaPreco: politica,
      ehBaseline: anoMensalNumero === Number(baseline.ano) && mes === Number(baseline.mes),
    })
    return {
      ...linha,
      nome,
      curto,
      totalMesNormalizado: cenario.bruto,
      totalMesCalendario: arredondar(cenario.diaria * cenario.diasCalendario),
    }
  })

  const linhaDoAnoMensal = anos.find((linha) => linha.ano === anoMensalNumero)
  const linhaAlvo = anos.find((linha) => linha.ano === anoAlvoNumero)
  const cenarioAlvo = cenarios.get(anoAlvoNumero)
  if (split === 'AUTO' && baseline.tipoOperacao !== 'B2C' && anoAlvoNumero >= 2028) {
    avisos.push(
      `Split obrigatório entre empresas a partir de 2028 (RFB); em ${anoAlvoNumero} o valor ` +
        `segregado é R$ ${formatar(linhaAlvo.split.valorSegregado)}.`,
    )
  }
  const recomendacoes = recomendar({
    baseline,
    base,
    cenario: cenarioAlvo,
    ano: anoAlvoNumero,
    breakEven: linhaAlvo.breakEven,
    delta: linhaAlvo.delta,
    deltaAnual: linhaAlvo.deltaAnual,
    split: cenarioAlvo.split,
  })

  return {
    baseline: base,
    serie: anos,
    anos,
    meses,
    anoMensal: anoMensalNumero,
    anoAlvo: anoAlvoNumero,
    breakEven: linhaAlvo.breakEven,
    recomendacoes,
    normalizacao: {
      dias: baseline.dias,
      diasNormalizadosAno: baseline.dias * 12,
      diasCalendario: linhaDoAnoMensal.diasCalendario,
      totalAnoNormalizado: linhaDoAnoMensal.totalAnoNormalizado,
      totalAnoCalendario: linhaDoAnoMensal.totalAnoCalendario,
    },
    politicaPreco: politica,
    diariaNegociada: politica === 'NEGOCIADO' ? diariaCenario : null,
    proporcaoTributada: proporcao,
    creditoDisponivel: Boolean(creditoDisponivel),
    incluirRetencoes: Boolean(incluirRetencoes),
    splitPayment: split,
    splitDataInicio: dataInicio,
    splitAbrangencia: abrangencia,
    avisos,
  }
}

/** Série anual do norte, de 2026 a 2033. */
export function serieAnual(opcoes) {
  return construirNorte(opcoes).anos
}

/** Série mensal do ano escolhido (`anoMensal`, padrão o ano-base). */
export function serieMensal(opcoes) {
  return construirNorte(opcoes).meses
}

function formatar(valor) {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(valor) || 0)
}
