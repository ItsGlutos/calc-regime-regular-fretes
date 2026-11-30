// Baseline do norte — o retrato do que se paga hoje.
import test from 'node:test'
import assert from 'node:assert/strict'

import { BaselineInvalidoError, calcularBaseline, normalizarBaseline } from './norte.js'

const perto = (atual, esperado, tolerancia = 0.02) =>
  assert.ok(
    Math.abs(Number(atual) - esperado) <= tolerancia,
    `esperado ${esperado}, obtido ${atual}`,
  )

/** Percentuais da projeção, no formato de `taxasDoFretePorAno`. */
function taxasDeTeste() {
  const linhas = [
    { ano: 2026, icms: 7, pis: 1.65, cofins: 7.6, cbs: 0.9, ibs: 0.1, carga: 16.25 },
    { ano: 2027, icms: 7, pis: 0, cofins: 0, cbs: 8.4, ibs: 0.1, carga: 15.5 },
    { ano: 2033, icms: 0, pis: 0, cofins: 0, cbs: 8.5, ibs: 18.5, carga: 27 },
  ]
  return { porAno: new Map(linhas.map((linha) => [linha.ano, linha])) }
}

function baseline2026(extra = {}) {
  const normalizado = normalizarBaseline({
    ano: 2026,
    mes: 11,
    dias: 19,
    diaria: 3500,
    ufOrigem: 'SP',
    ufDestino: 'BA',
    perfil: 'REGIME_REGULAR',
    tipoTransportador: 'TDE',
    regimePagadora: 'NAO_CUMULATIVO',
    tipoOperacao: 'B2B',
    ...extra,
  })
  return calcularBaseline({ baseline: normalizado, taxas: taxasDeTeste() })
}

test('aceite 2026: 66.500,00 → crédito 10.806,25 → custo 55.693,75 → líquido 65.702,00', () => {
  const b = baseline2026()
  perto(b.bruto, 66500)
  perto(b.cargaDestacada, 11471.25)
  perto(b.cargaEfetiva, 10806.25)
  perto(b.cargaEfetivaPct, 16.25)
  perto(b.cargaDestacadaPct, 17.25)
  perto(b.creditoPotencial, 10806.25)
  perto(b.creditoAproveitavel, 10806.25)
  perto(b.creditoPct, 16.25)
  perto(b.custoLiq, 55693.75)
  perto(b.desembolso, 66500)
  perto(b.retencoes.irrf, 798)
  perto(b.liquidoTransportador, 65702)
  perto(b.caixaLiquidoTransportador, 65702)
  perto(b.caixaFisco, 798)
  perto(b.caixaLiquidoTransportador + b.caixaFisco, 66500)
  assert.equal(b.identidade.fecha, true)
})

test('19 dias em novembro/2026 não gera aviso de calendário; 22 dias gera', () => {
  const novembro = baseline2026()
  assert.equal(novembro.diasCalendario, 19)
  assert.equal(novembro.avisos.some((aviso) => aviso.includes('Comparação normalizada')), false)

  const fixo = baseline2026({ dias: 22 })
  assert.equal(fixo.diasCalendario, 19)
  assert.ok(fixo.avisos.some((aviso) => aviso.includes('22 dias/mês')))
})

test('modo INFORMADO reproduz a fatura de 5.955,00 e custo de 4.987,31', () => {
  const b = baseline2026({
    modo: 'INFORMADO',
    valorFrete: 5955,
    icms: 416.85,
    pis: 98.26,
    cofins: 452.58,
    creditoTomado: 967.69,
    retencoes: { irrf: 71.46 },
  })
  perto(b.bruto, 5955)
  perto(b.cargaDestacada, 1027.25)
  perto(b.cargaEfetiva, 967.69)
  perto(b.creditoPotencial, 967.69)
  perto(b.creditoAproveitavel, 967.69)
  perto(b.custoLiq, 4987.31)
  perto(b.retencoes.total, 71.46)
  perto(b.liquidoTransportador, 5883.54)
  perto(b.caixaFisco, 71.46)
  assert.equal(b.retencoes.fonte, 'INFORMADO')
  assert.equal(b.identidade.fecha, true)
})

test('AUD-009: taxas fora da base e desconto entram no terceiro balde', () => {
  const b = baseline2026({ taxasForaBase: 500, desconto: 100 })
  perto(b.desembolso, 66900)
  perto(b.terceiros, 400)
  perto(b.identidade.soma, 66900)
  assert.equal(b.identidade.fecha, true)
  // Os dois baldes tradicionais não fecham quando há terceiros: é o achado.
  perto(b.caixaLiquidoTransportador + b.caixaFisco, 66500)
})

test('Lucro Presumido credita só ICMS em 2026: 4.655,00', () => {
  const b = baseline2026({ regimePagadora: 'CUMULATIVO' })
  perto(b.creditoPotencial, 10806.25)
  perto(b.creditoAproveitavel, 4655)
  perto(b.creditoPct, 7)
  perto(b.custoLiq, 61845)
  perto(b.creditoNaoAproveitado, 6151.25)
})

test('2027 e 2033: a carga efetiva acompanha a tabela e o crédito integral', () => {
  const b2027 = baseline2026({ ano: 2027 })
  perto(b2027.cargaEfetiva, 10307.5)
  perto(b2027.creditoAproveitavel, 10307.5)
  perto(b2027.custoLiq, 56192.5)

  const b2033 = baseline2026({ ano: 2033 })
  perto(b2033.cargaEfetiva, 17955)
  perto(b2033.creditoAproveitavel, 17955)
  perto(b2033.custoLiq, 48545)
})

test('B2C zera o crédito e ignora o crédito informado', () => {
  const b = baseline2026({
    modo: 'INFORMADO',
    tipoOperacao: 'B2C',
    valorFrete: 5955,
    icms: 416.85,
    pis: 98.26,
    cofins: 452.58,
    creditoTomado: 967.69,
  })
  perto(b.creditoAproveitavel, 0)
  perto(b.custoLiq, 5955)
  assert.ok(b.avisos.some((aviso) => aviso.includes('B2C não gera crédito')))
})

test('TAC de 5.955,00 reproduz as retenções do N5 e fecha o caixa', () => {
  const b = baseline2026({
    modo: 'INFORMADO',
    valorFrete: 5955,
    icms: 416.85,
    pis: 98.26,
    cofins: 452.58,
    creditoTomado: 0,
    perfil: 'AUTONOMO_MEI',
    tipoTransportador: 'TAC',
  })
  perto(b.retencoes.irrf, 0)
  perto(b.retencoes.inss, 131.01)
  perto(b.retencoes.sestSenat, 29.78)
  perto(b.retencoes.total, 160.79)
  perto(b.liquidoTransportador, 5794.21)
  perto(b.caixaFisco, 160.79)
  assert.equal(b.identidade.fecha, true)
})

test('o perfil AUTONOMO_MEI deriva TAC e avisa que MEI é PJ', () => {
  const normalizado = normalizarBaseline({ diaria: 3500, perfil: 'AUTONOMO_MEI', mes: 11 })
  assert.equal(normalizado.tipoTransportador, 'TAC')
  assert.ok(normalizado.avisos.some((aviso) => aviso.includes('MEI é PJ')))
})

test('os defaults do baseline seguem o contrato', () => {
  const normalizado = normalizarBaseline({ diaria: 3500 })
  assert.equal(normalizado.modo, 'CALCULADO')
  assert.equal(normalizado.ano, 2026)
  assert.equal(normalizado.dias, 22)
  assert.equal(normalizado.ufOrigem, 'SP')
  assert.equal(normalizado.ufDestino, 'BA')
  assert.equal(normalizado.perfil, 'REGIME_REGULAR')
  assert.equal(normalizado.tipoTransportador, 'TDE')
  assert.equal(normalizado.regimePagadora, 'NAO_CUMULATIVO')
  assert.equal(normalizado.tipoOperacao, 'B2B')
})

test('entradas inválidas são recusadas com campo e mensagem', () => {
  const casos = [
    [{ diaria: 0 }, 'diaria'],
    [{ modo: 'INFORMADO' }, 'valorFrete'],
    [{ diaria: 3500, ano: 2034 }, 'ano'],
    [{ diaria: 3500, ufOrigem: 'XX' }, 'ufOrigem'],
    [{ diaria: 3500, tipoTransportador: 'TAC' }, 'tipoTransportador'],
    [{ diaria: 3500, aliquotaCbs: 1 }, 'aliquotaCbs'],
    [{ modo: 'INFORMADO', valorFrete: 1000, icms: 900, pis: 100, cofins: 100 }, 'icms'],
    [{ diaria: 3500, desconto: 80000 }, 'desconto'],
  ]
  for (const [entrada, campo] of casos) {
    assert.throws(
      () => {
        const normalizado = normalizarBaseline({ mes: 11, ...entrada })
        calcularBaseline({ baseline: normalizado, taxas: taxasDeTeste() })
      },
      (erro) => erro instanceof BaselineInvalidoError && erro.campo === campo,
      `esperava erro em ${campo}`,
    )
  }
})
