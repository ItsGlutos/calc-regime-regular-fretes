// Retenções do CT-e no Node — espelho do RetencaoCteService.java.
import test from 'node:test'
import assert from 'node:assert/strict'

import { calcularRetencoes, tabelaProgressivaMensal } from './retencoes.js'

const perto = (atual, esperado, tolerancia = 0.005) =>
  assert.ok(
    Math.abs(Number(atual) - esperado) <= tolerancia,
    `esperado ${esperado}, obtido ${atual}`,
  )

test('TDE de 66.500,00 retém IRRF de 798,00 (1,2%)', () => {
  const ret = calcularRetencoes({ base: 66500, tipoTransportador: 'TDE' })
  perto(ret.irrf, 798)
  perto(ret.inss, 0)
  perto(ret.sestSenat, 0)
  perto(ret.total, 798)
  assert.equal(ret.itens.length, 1)
})

test('TDE de 5.955,00 retém IRRF de 71,46', () => {
  const ret = calcularRetencoes({ base: 5955, tipoTransportador: 'TDE' })
  perto(ret.irrf, 71.46)
  perto(ret.total, 71.46)
  assert.equal(ret.itens[0].dispensa, false)
})

test('IRRF abaixo de R$ 10,00 é dispensado', () => {
  const ret = calcularRetencoes({ base: 500, tipoTransportador: 'TDE' })
  perto(ret.irrf, 0)
  assert.equal(ret.itens[0].dispensa, true)
})

test('TAC de 5.955,00: IRRF zero pela tabela, INSS de 131,01 e SEST/SENAT de 29,78', () => {
  const ret = calcularRetencoes({ base: 5955, tipoTransportador: 'TAC' })
  perto(ret.irrf, 0)
  perto(ret.inss, 131.01)
  perto(ret.sestSenat, 29.78)
  perto(ret.total, 160.79)
  assert.equal(ret.itens.find((item) => item.codigo === 'IRRF').dispensa, true)
  perto(ret.itens.find((item) => item.codigo === 'INSS').baseCalculo, 1191)
})

test('TAC de 30.000,00: IRRF de 68,56 pela tabela progressiva sobre 10%', () => {
  const ret = calcularRetencoes({ base: 30000, tipoTransportador: 'TAC' })
  perto(ret.irrf, 68.56)
  perto(ret.inss, 660)
  perto(ret.sestSenat, 150)
  perto(ret.total, 878.56)
  perto(ret.itens.find((item) => item.codigo === 'IRRF').baseCalculo, 3000)
})

test('TAC com base acumulada retém só a diferença da tabela', () => {
  const ret = calcularRetencoes({ base: 30000, tipoTransportador: 'TAC', irrfBaseAcumulada: 2000 })
  // tabela(3.000 + 2.000) − tabela(2.000) = 479,00 − 0,00
  perto(ret.irrf, 479)
})

test('Simples e MEI são PJ: só IRRF de 1,2%', () => {
  for (const tipo of ['SIMPLES', 'MEI']) {
    const ret = calcularRetencoes({ base: 5955, tipoTransportador: tipo })
    perto(ret.irrf, 71.46)
    perto(ret.inss, 0)
    perto(ret.sestSenat, 0)
    perto(ret.total, 71.46)
  }
})

test('a tabela progressiva mensal respeita faixas e deduções', () => {
  perto(tabelaProgressivaMensal(2259.2), 0)
  perto(tabelaProgressivaMensal(2826.65), 42.56)
  perto(tabelaProgressivaMensal(4664.68), 386.78)
  perto(tabelaProgressivaMensal(5000), 479)
})
