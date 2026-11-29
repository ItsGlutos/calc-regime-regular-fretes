// Horizonte do pagador — trava o repasse e o ponto de equilíbrio do plano.
import test from 'node:test'
import assert from 'node:assert/strict'

import { construirHorizonte, fatorRepasse } from './pagador.js'
import { TABELA_TRANSICAO, perfilPorId, regimePagadoraPorId } from './domain.js'

const BRUTO = 66500
const perfilRegular = perfilPorId('REGIME_REGULAR')
const lucroReal = regimePagadoraPorId('NAO_CUMULATIVO')

/** Carga efetiva: em 2026 o destaque de 1% é compensado e não entra. */
function cargaEfetiva(ano, percentuais) {
  const antigos = percentuais.icms + percentuais.pis + percentuais.cofins
  return ano === 2026 ? antigos : antigos + percentuais.cbs + percentuais.ibs
}

function serie() {
  return [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033].map((ano) => {
    const tabela = TABELA_TRANSICAO[ano]
    const percentuais = {
      icms: ano <= 2032 ? 7 : 0,
      pis: ano <= 2026 ? 1.65 : 0,
      cofins: ano <= 2026 ? 7.6 : 0,
      cbs: tabela.cbs,
      ibs: tabela.ibsUf + tabela.ibsMun,
    }
    return { ano, percentuais, carga: cargaEfetiva(ano, percentuais) }
  })
}

function horizonte() {
  return construirHorizonte({
    valorFrete: BRUTO,
    perfil: perfilRegular,
    regimePagadora: lucroReal,
    tipoOperacao: 'B2B',
    anoHoje: 2026,
    serie: serie(),
    taxaSimples: () => 0,
    dados: {},
  })
}

const perto = (atual, esperado, tolerancia = 0.02) =>
  assert.ok(Math.abs(Number(atual) - esperado) <= tolerancia,
    `esperado ${esperado}, obtido ${atual}`)

test('hoje: custo líquido de 55.693,75 sobre 66.500,00', () => {
  perto(horizonte().hoje.liquido, 55693.75)
})

test('repasse de 2027 preserva a receita com 65.909,76', () => {
  const linha = horizonte().anos.find((ano) => ano.ano === 2027)
  perto(linha.repasse.bruto, 65909.76)
  perto(linha.repasse.variacaoDesembolso, -590.24)
})

test('repasse de 2033 preserva a receita com 76.292,81', () => {
  const linha = horizonte().anos.find((ano) => ano.ano === 2033)
  perto(linha.repasse.bruto, 76292.81)
  perto(linha.repasse.variacaoDesembolso, 9792.81)
})

test('no regime regular o piso do transportador coincide com o preço de equilíbrio', () => {
  const linha = horizonte().anos.find((ano) => ano.ano === 2027)
  perto(linha.piso.preco, linha.equilibrio.preco)
  perto(linha.conflito ?? 0, 0)
})

test('2033 tem crédito de 27% (17.955,00) e líquido de 48.545,00', () => {
  const linha = horizonte().anos.find((ano) => ano.ano === 2033)
  perto(linha.credito.total, 17955)
  perto(linha.liquido, 48545)
})

test('fatorRepasse usa a carga efetiva, não a destacada', () => {
  perto(fatorRepasse(16.25, 15.5) * BRUTO, 65909.76)
  perto(fatorRepasse(16.25, 27) * BRUTO, 76292.81)
  // Se alguém passar a carga destacada de 2026 (17,25%, com o 1% de teste),
  // o repasse cai R$ 786,98 e a recomendação fica errada. Regressão do AUD-010.
  perto(fatorRepasse(17.25, 15.5) * BRUTO, 65122.78)
})
