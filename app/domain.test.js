// Regras de crédito do pagador — travam as contas do plano do norte.
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  PERFIS,
  REGIMES_PAGADORA,
  TABELA_TRANSICAO,
  avaliarCredito,
  perfilPorId,
  regimePagadoraPorId,
  creditosDoPagador,
} from './domain.js'

const perfilRegular = perfilPorId('REGIME_REGULAR')
const lucroReal = regimePagadoraPorId('NAO_CUMULATIVO')
const presumido = regimePagadoraPorId('CUMULATIVO')

/** Percentuais de um frete interestadual SP → BA (ICMS 7%). */
function percentuaisDoAno(ano) {
  const tabela = TABELA_TRANSICAO[ano]
  return {
    icms: ano <= 2032 ? 7 : 0,
    pis: ano <= 2026 ? 1.65 : 0,
    cofins: ano <= 2026 ? 7.6 : 0,
    cbs: tabela.cbs,
    ibs: tabela.ibsUf + tabela.ibsMun,
  }
}

function credito({ ano, regime = lucroReal, tipoOperacao = 'B2B' }) {
  return creditosDoPagador({
    perfil: perfilRegular,
    regimePagadora: regime,
    tipoOperacao,
    ano,
    percentuais: percentuaisDoAno(ano),
    taxaSimples: 0,
  })
}

const perto = (atual, esperado, tolerancia = 0.005) =>
  assert.ok(Math.abs(Number(atual) - esperado) <= tolerancia,
    `esperado ${esperado}, obtido ${atual}`)

test('2026: crédito é ICMS + PIS/COFINS (16,25%) e o destaque de 1% não entra', () => {
  const resultado = credito({ ano: 2026 })
  perto(resultado.total, 16.25)
  perto(resultado.icms, 7)
  perto(resultado.pisCofins, 9.25)
  perto(resultado.cbsIbs, 0)
})

test('AUD-004: em 2026 o destaque de 1% é crédito não aproveitado, não zero', () => {
  const avaliacao = avaliarCredito({
    valorFrete: 66500,
    perfil: perfilRegular,
    destaque: 665,
    tipoOperacao: 'B2B',
    ano: 2026,
  })
  perto(avaliacao.credito, 0)
  perto(avaliacao.creditoPerdido, 665)
  perto(avaliacao.custoLiquido, 66500)
})

test('2027: ICMS + CBS/IBS (15,5%), sem PIS/COFINS', () => {
  const resultado = credito({ ano: 2027 })
  perto(resultado.total, 15.5)
  perto(resultado.pisCofins, 0)
  perto(resultado.cbsIbs, 8.5)
})

test('2033: ICMS extinto, crédito de 27% (CBS 8,5% + IBS 18,5%)', () => {
  const resultado = credito({ ano: 2033 })
  perto(resultado.total, 27)
  perto(resultado.icms, 0)
  perto(resultado.cbsIbs, 27)
})

test('Lucro Presumido em 2026 credita só ICMS (7%)', () => {
  perto(credito({ ano: 2026, regime: presumido }).total, 7)
})

test('Lucro Presumido em 2027 credita ICMS + CBS/IBS (15,5%)', () => {
  // Correção do plano N7: o PIS/COFINS cumulativo acaba em 2026 e a CBS/IBS
  // é creditável pelo regime regular, inclusive no Presumido.
  perto(credito({ ano: 2027, regime: presumido }).total, 15.5)
})

test('B2C não gera crédito em nenhum ano', () => {
  for (const ano of [2026, 2027, 2033]) {
    const resultado = credito({ ano, tipoOperacao: 'B2C' })
    perto(resultado.total, 0)
    assert.equal(resultado.zeradoPorB2C, true)
  }
})

test('as alíquotas do app são as da tabela de transição', () => {
  assert.deepEqual(TABELA_TRANSICAO[2026], {
    cbs: 0.9, ibsUf: 0.1, ibsMun: 0, fase: 'TESTE', rotulo: 'Fase de teste', natureza: 'LEI',
  })
  assert.equal(PERFIS.find((p) => p.id === 'REGIME_REGULAR').id, 'REGIME_REGULAR')
  assert.deepEqual(
    REGIMES_PAGADORA.map((regime) => regime.id),
    ['NAO_CUMULATIVO', 'CUMULATIVO', 'SIMPLES', 'MEI'],
  )
  assert.equal(REGIMES_PAGADORA.find((r) => r.id === 'SIMPLES').creditaCbsIbs, false)
  assert.equal(REGIMES_PAGADORA.find((r) => r.id === 'NAO_CUMULATIVO').creditaIcms, true)
})
