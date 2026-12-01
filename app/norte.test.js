// Baseline do norte — o retrato do que se paga hoje.
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  BaselineInvalidoError,
  calcularBaseline,
  calcularBreakEven,
  construirNorte,
  montarDelta,
  normalizarBaseline,
  normalizarCenario,
  serieAnual,
  serieMensal,
} from './norte.js'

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
    { ano: 2028, icms: 7, pis: 0, cofins: 0, cbs: 8.4, ibs: 0.1, carga: 15.5 },
    { ano: 2029, icms: 7, pis: 0, cofins: 0, cbs: 8.4, ibs: 0.1, carga: 15.5 },
    { ano: 2030, icms: 7, pis: 0, cofins: 0, cbs: 8.4, ibs: 0.1, carga: 15.5 },
    { ano: 2031, icms: 7, pis: 0, cofins: 0, cbs: 8.4, ibs: 0.1, carga: 15.5 },
    { ano: 2032, icms: 7, pis: 0, cofins: 0, cbs: 8.4, ibs: 0.1, carga: 15.5 },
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
  // AUD-004: o 1% de teste aparece no CT-e e não vira crédito.
  perto(b.creditoNaoAproveitado, 665)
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
  // 6.151,25 de PIS/COFINS não creditado + 665,00 do 1% de teste (AUD-004).
  perto(b.creditoNaoAproveitado, 6816.25)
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

test('AUD-012: MEI escolhido no perfil Autônomo/MEI retém só IRRF; TAC retém INSS e SEST', () => {
  const mei = calcularBaseline({
    baseline: normalizarBaseline({
      ano: 2026,
      mes: 11,
      dias: 19,
      diaria: 3500,
      perfil: 'AUTONOMO_MEI',
      tipoTransportador: 'MEI',
      regimePagadora: 'NAO_CUMULATIVO',
    }),
    taxas: taxasDeTeste(),
  })
  perto(mei.bruto, 66500)
  perto(mei.retencoes.irrf, 798)
  perto(mei.retencoes.inss, 0)
  perto(mei.retencoes.sestSenat, 0)
  perto(mei.retencoes.total, 798)

  const tac = calcularBaseline({
    baseline: normalizarBaseline({
      ano: 2026,
      mes: 11,
      dias: 19,
      diaria: 3500,
      perfil: 'AUTONOMO_MEI',
      tipoTransportador: 'TAC',
      regimePagadora: 'NAO_CUMULATIVO',
    }),
    taxas: taxasDeTeste(),
  })
  perto(tac.retencoes.irrf, 932.75)
  perto(tac.retencoes.inss, 1463)
  perto(tac.retencoes.sestSenat, 332.5)
  perto(tac.retencoes.total, 2728.25)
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

/* ------------------------------------------------------------------ */
/* N2 — motor de deltas                                                */
/* ------------------------------------------------------------------ */

function norte(extraCenario = {}, extraBaseline = {}) {
  const baseline = normalizarBaseline({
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
    ...extraBaseline,
  })
  return construirNorte({
    baseline,
    taxas: taxasDeTeste(),
    anoMensal: extraCenario.anoMensal,
    anoAlvo: extraCenario.anoAlvo,
    ...normalizarCenario(extraCenario),
  })
}

const linhaDe = (resultado, ano) => resultado.serie.find((linha) => linha.ano === ano)

test('a série do norte cobre 2026 a 2033 e marca o ano-base', () => {
  const resultado = norte()
  assert.equal(resultado.serie.length, 8)
  assert.equal(resultado.serie[0].ano, 2026)
  assert.equal(resultado.serie.at(-1).ano, 2033)
  assert.equal(linhaDe(resultado, 2026).ehBaseline, true)
  assert.equal(linhaDe(resultado, 2027).ehBaseline, false)
})

test('2026 travado é neutro nos três deltas', () => {
  const linha = linhaDe(norte(), 2026)
  perto(linha.delta.custo, 0)
  perto(linha.delta.caixa, 0)
  perto(linha.delta.credito, 0)
  assert.equal(linha.delta.identidade.fecha, true)
})

test('2027 travado: +498,75 de custo, caixa zero e −498,75 de crédito', () => {
  const linha = linhaDe(norte(), 2027)
  perto(linha.bruto, 66500)
  perto(linha.creditoAproveitavel, 10307.5)
  perto(linha.custoLiq, 56192.5)
  perto(linha.delta.custo, 498.75)
  perto(linha.delta.caixa, 0)
  perto(linha.delta.credito, -498.75)
  assert.equal(linha.delta.identidade.fecha, true)
})

test('2033 travado: −7.148,75 de custo e +7.148,75 de crédito', () => {
  const linha = linhaDe(norte(), 2033)
  perto(linha.creditoAproveitavel, 17955)
  perto(linha.custoLiq, 48545)
  perto(linha.delta.custo, -7148.75)
  perto(linha.delta.caixa, 0)
  perto(linha.delta.credito, 7148.75)
})

test('2027 com repasse: custo neutro e caixa de −590,24', () => {
  const linha = linhaDe(norte({ politicaPreco: 'REPASSE' }), 2027)
  perto(linha.bruto, 65909.76)
  perto(linha.creditoAproveitavel, 10216.01)
  perto(linha.custoLiq, 55693.75)
  perto(linha.delta.custo, 0)
  perto(linha.delta.caixa, -590.24)
  perto(linha.delta.credito, -590.24)
})

test('2033 com repasse: custo neutro e caixa de +9.792,81', () => {
  const linha = linhaDe(norte({ politicaPreco: 'REPASSE' }), 2033)
  perto(linha.bruto, 76292.81)
  perto(linha.creditoAproveitavel, 20599.06)
  perto(linha.custoLiq, 55693.75)
  perto(linha.delta.custo, 0)
  perto(linha.delta.caixa, 9792.81)
  perto(linha.delta.credito, 9792.81)
})

test('a identidade ΔCusto = ΔCaixa − ΔCrédito fecha em todas as linhas', () => {
  for (const politicaPreco of ['TRAVADO', 'REPASSE']) {
    const resultado = norte({ politicaPreco })
    for (const linha of resultado.serie) {
      perto(linha.delta.custo, linha.delta.caixa - linha.delta.credito)
      assert.equal(linha.delta.identidade.fecha, true, `não fechou em ${politicaPreco}/${linha.ano}`)
    }
  }
})

test('preço negociado de 3.000/dia reduz caixa e custo em 2027', () => {
  const linha = linhaDe(norte({ politicaPreco: 'NEGOCIADO', diariaNegociada: 3000 }), 2027)
  perto(linha.bruto, 57000)
  perto(linha.creditoAproveitavel, 8835)
  perto(linha.custoLiq, 48165)
  perto(linha.delta.caixa, -9500)
  perto(linha.delta.credito, -1971.25)
  perto(linha.delta.custo, -7528.75)
})

test('proporção tributada de 50% limita o crédito sem mexer no potencial', () => {
  const linha = linhaDe(norte({ proporcaoTributada: 50 }), 2026)
  perto(linha.creditoPotencial, 10806.25)
  perto(linha.creditoAproveitavel, 5403.13)
  // Metade do ICMS/PIS/COFINS (5.403,12) + o 1% de teste (665,00) — AUD-004.
  perto(linha.creditoNaoAproveitado, 6068.12)
  perto(linha.custoLiq, 61096.87)
})

test('crédito indisponível vira custo cheio', () => {
  const linha = linhaDe(norte({ creditoDisponivel: false }), 2026)
  perto(linha.creditoAproveitavel, 0)
  perto(linha.custoLiq, 66500)
  perto(linha.delta.custo, 10806.25)
  perto(linha.delta.credito, -10806.25)
})

test('sem retenções, o transportador recebe o bruto e o Fisco fica zerado', () => {
  const linha = linhaDe(norte({ incluirRetencoes: false }), 2026)
  perto(linha.retencoes.total, 0)
  perto(linha.liquidoTransportador, 66500)
  perto(linha.caixaFisco, 0)
  perto(linha.delta.transportador, 798)
  perto(linha.delta.fisco, -798)
})

test('montarDelta calcula os percentuais sobre o baseline', () => {
  const base = baseline2026()
  const cenario = calcularBaseline({
    baseline: { ...normalizarBaseline({ ano: 2027, mes: 11, dias: 19, diaria: 3500 }), ano: 2027 },
    taxas: taxasDeTeste(),
    bruto: 66500,
  })
  const delta = montarDelta(base, cenario)
  perto(delta.custo, 498.75)
  perto(delta.custoPct, 0.8955)
  perto(delta.creditoPct, -4.6154)
  assert.equal(delta.caixaPct, 0)
})

test('o cenário recusa política inválida, preço negociado zero e proporção fora da faixa', () => {
  const casos = [
    [{ politicaPreco: 'OUTRA' }, 'politicaPreco'],
    [{ politicaPreco: 'NEGOCIADO' }, 'diariaNegociada'],
    [{ splitPayment: 'OUTRO' }, 'splitPayment'],
    [{ splitAbrangencia: 'TODOS_OS_DOIS' }, 'splitAbrangencia'],
    [{ splitDataInicio: '2027-02-30' }, 'splitDataInicio'],
    [{ proporcaoTributada: 150 }, 'proporcaoTributada'],
  ]
  for (const [entrada, campo] of casos) {
    assert.throws(
      () => normalizarCenario(entrada),
      (erro) => erro instanceof BaselineInvalidoError && erro.campo === campo,
      `esperava erro em ${campo}`,
    )
  }
})

/* ------------------------------------------------------------------ */
/* N3 — série mensal e anual normalizada                               */
/* ------------------------------------------------------------------ */

test('2026: 228 dias normalizados, 798.000,00 contra 885.500,00 de calendário', () => {
  const resultado = norte()
  const ano = resultado.anos.find((linha) => linha.ano === 2026)
  assert.equal(ano.diasNormalizadosAno, 228)
  assert.equal(ano.diasCalendario, 253)
  assert.equal(ano.mesRepresentativo, 11)
  perto(ano.totalAnoNormalizado, 798000)
  perto(ano.totalAnoCalendario, 885500)
  assert.equal(resultado.normalizacao.dias, 19)
  assert.equal(resultado.normalizacao.diasCalendario, 253)
  perto(resultado.normalizacao.totalAnoNormalizado, 798000)
})

test('2027: 255 dias de calendário, 892.500,00, e novembro com 20 dias', () => {
  const resultado = norte({ anoMensal: 2027 })
  const ano = resultado.anos.find((linha) => linha.ano === 2027)
  assert.equal(ano.diasCalendario, 255)
  perto(ano.totalAnoNormalizado, 798000)
  perto(ano.totalAnoCalendario, 892500)
  assert.equal(resultado.anoMensal, 2027)
  assert.equal(resultado.meses.find((mes) => mes.mes === 11).diasCalendario, 20)
})

test('a soma dos 12 meses é igual ao ano, no normalizado e no calendário', () => {
  for (const ano of [2026, 2027]) {
    const resultado = norte({ anoMensal: ano })
    const linha = resultado.anos.find((item) => item.ano === ano)
    assert.equal(resultado.meses.length, 12)
    assert.deepEqual(
      resultado.meses.map((mes) => mes.mes),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    )
    const normalizado = resultado.meses.reduce((soma, mes) => soma + mes.totalMesNormalizado, 0)
    const calendario = resultado.meses.reduce((soma, mes) => soma + mes.totalMesCalendario, 0)
    perto(normalizado, linha.totalAnoNormalizado)
    perto(calendario, linha.totalAnoCalendario)
  }
})

test('novembro/2026 tem 66.500,00 normalizado e 66.500,00 de calendário', () => {
  const novembro = norte().meses.find((mes) => mes.mes === 11)
  perto(novembro.totalMesNormalizado, 66500)
  perto(novembro.totalMesCalendario, 66500)
  assert.equal(novembro.dias, 19)
  assert.equal(novembro.diasCalendario, 19)
})

test('o delta anual é o mensal vezes 12 e mantém a identidade', () => {
  const resultado = norte()
  const linha2027 = resultado.anos.find((linha) => linha.ano === 2027)
  const linha2033 = resultado.anos.find((linha) => linha.ano === 2033)
  perto(linha2027.delta.custo, 498.75)
  perto(linha2027.deltaAnual.custo, 5985)
  perto(linha2033.deltaAnual.custo, -85785)
  assert.equal(linha2027.deltaAnual.identidade.fecha, true)
  assert.equal(linha2033.deltaAnual.identidade.fecha, true)
})

test('22 dias fixos: normalizado de 924.000,00 e calendário de 885.500,00', () => {
  const resultado = norte({}, { dias: 22 })
  const ano = resultado.anos.find((linha) => linha.ano === 2026)
  assert.equal(ano.diasNormalizadosAno, 264)
  perto(ano.totalAnoNormalizado, 924000)
  perto(ano.totalAnoCalendario, 885500)
})

test('serieAnual e serieMensal expõem o mesmo motor', () => {
  const baseline = normalizarBaseline({
    ano: 2026,
    mes: 11,
    dias: 19,
    diaria: 3500,
  })
  const taxas = taxasDeTeste()
  const anos = serieAnual({ baseline, taxas, ...normalizarCenario({}) })
  const meses = serieMensal({ baseline, taxas, ...normalizarCenario({}), anoMensal: 2027 })
  assert.equal(anos.length, 8)
  assert.equal(meses.length, 12)
  assert.equal(meses[0].ano, 2027)
})

/* ------------------------------------------------------------------ */
/* N4 — ponto de equilíbrio e recomendação                             */
/* ------------------------------------------------------------------ */

test('2027 travado: teto de 65.909,76, diária de 3.468,93 e variação de −0,89%', () => {
  const resultado = norte({ anoAlvo: 2027 })
  const be = resultado.breakEven
  assert.equal(be.ano, 2027)
  perto(be.precoTeto, 65909.76)
  perto(be.diariaTeto, 3468.93)
  perto(be.variacaoPct, -0.8876, 0.0001)
  perto(be.precoPiso, 65909.76)
  perto(be.gap, 0)
  assert.equal(be.data, '2027-01-01')

  const acao = resultado.recomendacoes.find((rec) => rec.acao === 'RENEGOCIAR')
  assert.ok(acao, 'esperava RENEGOCIAR em 2027')
  assert.match(acao.texto, /renegocie para até R\$\s65\.909,76/)
  assert.match(acao.texto, /31\/12\/2026/)
  assert.equal(acao.data, '2026-12-31')
  perto(acao.impactoAnual, 5985)
})

test('AUD-026: NEGOCIADO abaixo do teto pede PAGAR_ATE, não RENEGOCIAR', () => {
  const resultado = norte({ anoAlvo: 2027, politicaPreco: 'NEGOCIADO', diariaNegociada: 3000 })
  const linha = linhaDe(resultado, 2027)
  perto(linha.bruto, 57000)
  perto(linha.deltaAnual.custo, -90345)
  assert.equal(resultado.recomendacoes[0].acao, 'PAGAR_ATE')
  perto(resultado.recomendacoes[0].impactoAnual, -90345)
  assert.doesNotMatch(resultado.recomendacoes[0].texto, /sobe\s*-/)
  assert.match(resultado.recomendacoes[0].texto, /preço travado em R\$\s57\.000,00/)
})

test('AUD-026: REPASSE em 2027 já no teto pede MANTER', () => {
  const resultado = norte({ anoAlvo: 2027, politicaPreco: 'REPASSE' })
  const linha = linhaDe(resultado, 2027)
  perto(linha.bruto, 65909.76)
  assert.equal(resultado.recomendacoes[0].acao, 'MANTER')
  assert.equal(resultado.recomendacoes[0].impactoAnual, 0)
})

test('2033 travado: teto de 76.292,81, diária de 4.015,41 e variação de +14,73%', () => {
  const resultado = norte({ anoAlvo: 2033 })
  const be = resultado.breakEven
  assert.equal(be.ano, 2033)
  perto(be.precoTeto, 76292.81)
  perto(be.diariaTeto, 4015.41)
  perto(be.variacaoPct, 14.726, 0.0001)
  perto(be.precoPiso, 76292.81)
  perto(be.gap, 0)
  assert.equal(be.data, '2033-01-01')

  const acao = resultado.recomendacoes.find((rec) => rec.acao === 'PAGAR_ATE')
  assert.ok(acao, 'esperava PAGAR_ATE em 2033')
  assert.match(acao.texto, /pague até R\$\s76\.292,81/)
  assert.match(acao.texto, /2033-01-01/)
  assert.match(acao.texto, /Hipótese/)
  assert.match(acao.texto, /preço travado/)
  perto(acao.impactoAnual, -85785)
})

test('AUD-007: o ganho do preço travado mostra o outro lado do transportador', () => {
  const resultado = norte({ anoAlvo: 2033 })
  const be = resultado.breakEven
  perto(be.transportador.hoje, 55693.75)
  perto(be.transportador.ano, 48545)
  perto(be.transportador.variacao, -7148.75)

  const acao = resultado.recomendacoes.find((rec) => rec.acao === 'PAGAR_ATE')
  assert.match(acao.texto, /R\$\s7\.148,75\/mês/)
  assert.match(acao.texto, /divisão de ganho/)
  assert.equal(acao.condicao, 'se o transportador aceitar o preço travado')
  for (const rec of resultado.recomendacoes) {
    assert.doesNotMatch(rec.texto, /economia/i)
  }
})

test('Simples/DAS 2033: piso acima do teto e sem faixa de acordo', () => {
  const resultado = norte(
    { anoAlvo: 2033 },
    { perfil: 'SIMPLES_DAS', tipoTransportador: 'SIMPLES', dasTotal: 12, insumos: 60 },
  )
  const be = resultado.breakEven
  perto(be.precoTeto, 67857.14)
  perto(be.precoPiso, 73176.91)
  assert.ok(be.precoPiso > be.precoTeto)
  assert.ok(be.gap > 0)
  perto(be.gap, 5319.77)
  assert.equal(be.fontePiso, 'margem')

  const acao = resultado.recomendacoes.find((rec) => rec.acao === 'TROCAR_REGIME')
  assert.ok(acao, 'esperava TROCAR_REGIME no Simples com gap')
  assert.match(acao.texto, /não há faixa de acordo/)
  assert.match(acao.texto, /R\$\s5\.319,77/)
  perto(acao.impactoAnual, 63837.24)
})

test('repasse 2033: custo neutro e caixa positivo pedem provisionamento', () => {
  const resultado = norte({ anoAlvo: 2033, politicaPreco: 'REPASSE' })
  const linha = linhaDe(resultado, 2033)
  perto(linha.deltaAnual.custo, 0)
  assert.ok(linha.deltaAnual.caixa > 0)
  perto(linha.delta.caixa, 9792.81)

  const acao = resultado.recomendacoes.find((rec) => rec.acao === 'PROVISIONAR_CAIXA')
  assert.ok(acao, 'esperava PROVISIONAR_CAIXA')
  perto(acao.valor, 9792.81)
  perto(acao.impactoAnual, 117513.72)
  assert.match(acao.texto, /custo líquido não muda/)
})

test('2026: o preço-teto é o preço atual e a ação é manter', () => {
  const resultado = norte({ anoAlvo: 2026 })
  perto(resultado.breakEven.precoTeto, 66500)
  perto(resultado.breakEven.gap, 0)
  assert.equal(resultado.recomendacoes[0].acao, 'MANTER')
  assert.equal(resultado.recomendacoes[0].impactoAnual, 0)
})

test('toda recomendação tem data e impactoAnual', () => {
  const cenarios = [
    { anoAlvo: 2027 },
    { anoAlvo: 2033 },
    { anoAlvo: 2033, politicaPreco: 'REPASSE' },
    { anoAlvo: 2026, politicaPreco: 'NEGOCIADO', diariaNegociada: 3000 },
  ]
  for (const cenario of cenarios) {
    const resultado = norte(cenario)
    assert.ok(resultado.recomendacoes.length >= 1)
    for (const rec of resultado.recomendacoes) {
      assert.match(rec.id, /^R\d+$/)
      assert.match(rec.data, /^\d{4}-\d{2}-\d{2}$/)
      assert.equal(typeof rec.impactoAnual, 'number')
      assert.equal(rec.unidade, 'MES')
    }
  }
})

test('ano da recomendação fora do horizonte é recusado', () => {
  assert.throws(
    () => norte({ anoAlvo: 2034 }),
    (erro) => erro instanceof BaselineInvalidoError && erro.campo === 'anoAlvo',
  )
})

test('calcularBreakEven expõe piso, teto e gap a partir do cenário', () => {
  const baseline = normalizarBaseline({ ano: 2026, mes: 11, dias: 19, diaria: 3500 })
  const base = calcularBaseline({ baseline, taxas: taxasDeTeste() })
  const taxas = taxasDeTeste()
  const cenario = calcularBaseline({
    baseline: { ...baseline, ano: 2027 },
    taxas,
    bruto: base.bruto,
  })
  const be = calcularBreakEven({ baseline, base, cenario, ano: 2027 })
  perto(be.precoTeto, 65909.76)
  perto(be.precoPiso, 65909.76)
  perto(be.gap, 0)
  perto(be.transportador.variacao, 498.75)
})

/* ------------------------------------------------------------------ */
/* N6 — split payment como parâmetro de caixa                          */
/* ------------------------------------------------------------------ */

function norteFatura5955(extraCenario = {}, extraBaseline = {}) {
  const baseline = normalizarBaseline({
    ano: 2026,
    mes: 11,
    dias: 19,
    diaria: 3500,
    modo: 'INFORMADO',
    valorFrete: 5955,
    icms: 416.85,
    pis: 98.26,
    cofins: 452.58,
    creditoTomado: 967.69,
    retencoes: { irrf: 71.46 },
    perfil: 'REGIME_REGULAR',
    tipoTransportador: 'TDE',
    regimePagadora: 'NAO_CUMULATIVO',
    tipoOperacao: 'B2B',
    ...extraBaseline,
  })
  return construirNorte({
    baseline,
    taxas: taxasDeTeste(),
    ...normalizarCenario(extraCenario),
    anoMensal: extraCenario.anoMensal,
    anoAlvo: extraCenario.anoAlvo,
  })
}

test('N6: 2026 não tem split nem com ATIVO; líquido de 5.883,54', () => {
  const resultado = norteFatura5955({ splitPayment: 'ATIVO', anoAlvo: 2026 })
  const linha = resultado.anos.find((item) => item.ano === 2026)
  assert.equal(linha.split.ativo, false)
  assert.equal(linha.split.valorSegregado, 0)
  perto(linha.liquidoTransportador, 5883.54)
  perto(linha.desembolso, 5955)
  assert.equal(linha.identidade.fecha, true)
})

test('N6: 2027 AUTO não segrega e mantém o líquido de 5.883,54', () => {
  const resultado = norteFatura5955({ splitPayment: 'AUTO', anoAlvo: 2027 })
  const linha = resultado.anos.find((item) => item.ano === 2027)
  assert.equal(linha.split.ativo, false)
  assert.equal(linha.split.valorSegregado, 0)
  perto(linha.liquidoTransportador, 5883.54)
  assert.match(resultado.avisos.join(' '), /2027/)
})

test('N6: 2027 ATIVO segrega 506,18 e o líquido cai para 5.377,36', () => {
  const resultado = norteFatura5955({ splitPayment: 'ATIVO', anoAlvo: 2027 })
  const linha = resultado.anos.find((item) => item.ano === 2027)
  assert.equal(linha.split.ativo, true)
  perto(linha.split.valorSegregado, 506.18)
  perto(linha.liquidoTransportador, 5377.36)
  perto(linha.caixaFisco, 577.64)
  perto(linha.desembolso, 5955)
  assert.equal(linha.identidade.fecha, true)
  assert.equal(linha.split.efeitoCusto, 0)
  assert.equal(linha.split.efeitoCaixaPagadora, 0)
  perto(linha.split.efeitoCaixaTransportador, -506.18)
  perto(linha.split.efeitoCaixaFisco, 506.18)
  assert.equal(linha.split.comprovante, 'Exigir comprovante do PSP')
})

test('N6: 2028 AUTO segrega para B2B e não para B2C', () => {
  const b2b = norteFatura5955({ splitPayment: 'AUTO', anoAlvo: 2028 })
  const linhaB2b = b2b.anos.find((item) => item.ano === 2028)
  assert.equal(linhaB2b.split.ativo, true)
  perto(linhaB2b.split.valorSegregado, 506.18)
  perto(linhaB2b.liquidoTransportador, 5377.36)

  const b2c = norteFatura5955(
    { splitPayment: 'AUTO', anoAlvo: 2028 },
    { tipoOperacao: 'B2C' },
  )
  const linhaB2c = b2c.anos.find((item) => item.ano === 2028)
  assert.equal(linhaB2c.split.ativo, false)
  assert.equal(linhaB2c.split.valorSegregado, 0)
})

test('N6: o split não muda desembolso, custo nem crédito', () => {
  const sem = norteFatura5955({ splitPayment: 'INATIVO', anoAlvo: 2027 })
  const com = norteFatura5955({ splitPayment: 'ATIVO', anoAlvo: 2027 })
  const a = sem.anos.find((item) => item.ano === 2027)
  const b = com.anos.find((item) => item.ano === 2027)
  perto(a.desembolso, b.desembolso, 0)
  perto(a.custoLiq, b.custoLiq, 0)
  perto(a.creditoAproveitavel, b.creditoAproveitavel, 0)
  perto(a.liquidoTransportador - b.liquidoTransportador, 506.18)
  perto(b.caixaFisco - a.caixaFisco, 506.18)
})

test('N6: splitDataInicio e abrangência TODOS controlam o ano e o mês', () => {
  const depois = norteFatura5955({
    splitPayment: 'AUTO',
    splitDataInicio: '2028-12-01',
    anoAlvo: 2028,
    anoMensal: 2028,
  })
  assert.equal(depois.anos.find((item) => item.ano === 2028).split.ativo, false)
  assert.equal(depois.meses.find((item) => item.mes === 11).split.ativo, false)
  assert.equal(depois.meses.find((item) => item.mes === 12).split.ativo, true)
  perto(depois.meses.find((item) => item.mes === 12).split.valorSegregado, 506.18)

  const b2cTodos = norteFatura5955(
    { splitPayment: 'AUTO', splitAbrangencia: 'TODOS', anoAlvo: 2028 },
    { tipoOperacao: 'B2C' },
  )
  assert.equal(b2cTodos.anos.find((item) => item.ano === 2028).split.ativo, true)
})

test('N6: split ativo gera CONFERIR_DOCUMENTO; INATIVO não gera', () => {
  const com = norte({ anoAlvo: 2033, splitPayment: 'ATIVO' })
  const conf = com.recomendacoes.find((rec) => rec.acao === 'CONFERIR_DOCUMENTO')
  assert.ok(conf, 'esperava CONFERIR_DOCUMENTO com split ativo')
  assert.ok(conf.valor > 0)
  assert.match(conf.texto, /comprovante do split payment/)

  const sem = norte({ anoAlvo: 2033, splitPayment: 'INATIVO' })
  assert.equal(
    sem.recomendacoes.some((rec) => rec.acao === 'CONFERIR_DOCUMENTO'),
    false,
  )
})

/* ------------------------------------------------------------------ */
/* N7 — pagadora no Simples/MEI e proporção por tributo                 */
/* ------------------------------------------------------------------ */

test('N7: Lucro Real credita 16,25% em 2026 e 15,5% em 2027', () => {
  const resultado = norte()
  const a2026 = linhaDe(resultado, 2026)
  perto(a2026.creditoAproveitavel, 10806.25)
  perto(a2026.creditoPct, 16.25)
  perto(a2026.custoLiq, 55693.75)
  const a2027 = linhaDe(resultado, 2027)
  perto(a2027.creditoAproveitavel, 10307.5)
  perto(a2027.creditoPct, 15.5)
})

test('N7: Lucro Presumido credita 7% em 2026 e 15,5% em 2027 (AUD-008)', () => {
  const resultado = norte({}, { regimePagadora: 'CUMULATIVO' })
  const a2026 = linhaDe(resultado, 2026)
  perto(a2026.creditoAproveitavel, 4655)
  perto(a2026.creditoPct, 7)
  perto(a2026.custoLiq, 61845)
  const a2027 = linhaDe(resultado, 2027)
  perto(a2027.creditoAproveitavel, 10307.5)
  perto(a2027.creditoPct, 15.5)
  perto(a2027.custoLiq, 56192.5)
})

test('N7: Simples e MEI não creditam; o custo é o preço cheio', () => {
  for (const regime of ['SIMPLES', 'MEI']) {
    const resultado = norte({}, { regimePagadora: regime })
    const linha = linhaDe(resultado, 2026)
    assert.equal(linha.creditoAproveitavel, 0)
    perto(linha.custoLiq, 66500)
    assert.equal(linha.detalheCredito.fonte, 'CALCULADO')
    perto(linha.detalheCredito.icms.aproveitavel, 0)
  }
})

test('N7: proporção de 50% reduz o crédito pela metade', () => {
  const real = norte({ proporcaoTributada: 50 })
  const a = linhaDe(real, 2026)
  perto(a.creditoAproveitavel, 5403.13)
  perto(a.creditoPct, 8.125)
  perto(a.custoLiq, 61096.87)
  perto(a.detalheCredito.icms.aproveitavel, 2327.5)
  perto(a.detalheCredito.pisCofins.aproveitavel, 3075.63)

  const presumido = norte({ proporcaoTributada: 50 }, { regimePagadora: 'CUMULATIVO' })
  perto(linhaDe(presumido, 2026).creditoAproveitavel, 2327.5)
})

test('N7: Simples com creditaCbsIbsSimples credita o destaque de 2027', () => {
  const sem = norte({ anoAlvo: 2027 }, { regimePagadora: 'SIMPLES' })
  perto(linhaDe(sem, 2027).creditoAproveitavel, 0)

  const com = norte(
    { anoAlvo: 2027 },
    { regimePagadora: 'SIMPLES', creditaCbsIbsSimples: true },
  )
  const a = linhaDe(com, 2027)
  perto(a.creditoAproveitavel, 5652.5)
  perto(a.creditoPct, 8.5)
  // Em 2026 não há CBS/IBS para optante do Simples (art. 348, III, "c").
  perto(linhaDe(com, 2026).creditoAproveitavel, 0)
})

test('N7: B2C não gera crédito em nenhum regime', () => {
  for (const regime of ['NAO_CUMULATIVO', 'CUMULATIVO', 'SIMPLES', 'MEI']) {
    const resultado = norte({}, { regimePagadora: regime, tipoOperacao: 'B2C' })
    for (const ano of [2026, 2027, 2033]) {
      assert.equal(linhaDe(resultado, ano).creditoAproveitavel, 0)
      perto(linhaDe(resultado, ano).custoLiq, 66500)
    }
  }
})

test('N7: o detalhe por tributo soma o crédito aproveitável', () => {
  const resultado = norte()
  for (const ano of [2026, 2027, 2033]) {
    const linha = linhaDe(resultado, ano)
    const soma =
      linha.detalheCredito.icms.aproveitavel +
      linha.detalheCredito.pisCofins.aproveitavel +
      linha.detalheCredito.cbsIbs.aproveitavel
    perto(soma, linha.creditoAproveitavel)
  }
})



test('ano da visão mensal fora do horizonte é recusado', () => {
  assert.throws(
    () => norte({ anoMensal: 2034 }),
    (erro) => erro instanceof BaselineInvalidoError && erro.campo === 'anoMensal',
  )
})

/* ------------------------------------------------------------------ */
/* N9 — proveniência e rótulos de certeza                              */
/* ------------------------------------------------------------------ */

test('N9: toda linha da série traz certeza e fonte completa', () => {
  const resultado = norte()
  for (const linha of resultado.serie) {
    assert.ok(['LEI', 'REFERENCIA', 'PREMISSA'].includes(linha.certeza), `certeza de ${linha.ano}`)
    assert.ok(linha.fonte && typeof linha.fonte === 'object', `fonte de ${linha.ano}`)
    assert.equal(typeof linha.fonte.titulo, 'string')
    assert.match(linha.fonte.url, /^https?:\/\//)
    assert.match(linha.fonte.acesso, /^\d{4}-\d{2}-\d{2}$/)
    assert.ok(linha.nota.length > 0, `nota de ${linha.ano}`)
    assert.equal(linha.premissa.certeza, 'PREMISSA')
  }
})

test('N9: 2026 é LEI e 2027-2033 são REFERENCIA', () => {
  const resultado = norte()
  assert.equal(linhaDe(resultado, 2026).certeza, 'LEI')
  assert.equal(linhaDe(resultado, 2026).naturezaNumero, 'OFICIAL')
  for (const ano of [2027, 2028, 2029, 2030, 2031, 2032, 2033]) {
    const linha = linhaDe(resultado, ano)
    assert.equal(linha.certeza, 'REFERENCIA', `ano ${ano}`)
    assert.equal(linha.naturezaNumero, 'ESTIMATIVA', `ano ${ano}`)
    assert.match(linha.nota, /referência/i)
  }
})

test('N9: diária, dias e rota são premissa, não lei', () => {
  const resultado = norte()
  const premissa = resultado.serie[0].premissa
  assert.equal(premissa.certeza, 'PREMISSA')
  assert.equal(premissa.fonte.id, 'CONTRATO')
  assert.match(premissa.nota, /diária, dias, rota/i)
})

test('N9: retenções, split e break-even têm selo próprio', () => {
  const resultado = norte()
  const linha = linhaDe(resultado, 2027)
  assert.equal(linha.retencoes.proveniencia.certeza, 'LEI')
  assert.match(linha.retencoes.proveniencia.fonte.url, /^https?:\/\//)
  assert.equal(linha.split.proveniencia.certeza, 'PREMISSA')
  assert.match(linha.split.proveniencia.nota, /2028/)
  assert.equal(linha.breakEven.proveniencia.certeza, 'PREMISSA')
  assert.equal(linha.breakEven.proveniencia.naturezaNumero, 'DERIVADO')
  assert.match(linha.breakEven.proveniencia.nota, /não é cotação de mercado/i)
})

test('N9: o baseline de 2026 é lei, com a premissa declarada', () => {
  const resultado = norte()
  assert.equal(resultado.baseline.certeza, 'LEI')
  assert.equal(resultado.baseline.fonte.id, 'LC214')
  assert.match(resultado.baseline.nota, /2026/)
  assert.equal(resultado.baseline.premissa.certeza, 'PREMISSA')
})

test('N9: a recomendação é derivada e avisa que não é ganho garantido', () => {
  const resultado = norte()
  for (const recomendacao of resultado.recomendacoes) {
    assert.equal(recomendacao.certeza, 'PREMISSA')
    assert.equal(recomendacao.naturezaNumero, 'DERIVADO')
    assert.ok(recomendacao.fonte.url)
    assert.match(recomendacao.nota, /não uma economia garantida/i)
  }
})
