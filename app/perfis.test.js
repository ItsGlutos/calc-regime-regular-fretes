// Calendário e validação de perfil — a base da comparação normalizada.
import test from 'node:test'
import assert from 'node:assert/strict'

import { calcularPerfil, calendarioDoAno, diasNoMes, normalizarPerfil } from './perfis.js'

test('novembro/2026 tem 19 dias úteis', () => {
  assert.equal(diasNoMes(2026, 11, 'UTEIS'), 19)
})

test('fevereiro/2026 tem 20 dias úteis (Carnaval só entra em UTEIS_EFETIVOS)', () => {
  assert.equal(diasNoMes(2026, 2, 'UTEIS'), 20)
})

test('novembro/2027 tem 20 dias úteis', () => {
  assert.equal(diasNoMes(2027, 11, 'UTEIS'), 20)
})

test('o ano de 2026 tem 253 dias úteis e o de 2027 tem 255', () => {
  assert.equal(calendarioDoAno(2026, 'UTEIS').totalDias, 253)
  assert.equal(calendarioDoAno(2027, 'UTEIS').totalDias, 255)
})

test('o modo FIXO respeita o número informado e limita a 31', () => {
  assert.equal(diasNoMes(2026, 2, 'FIXO', 22), 22)
  assert.equal(diasNoMes(2026, 2, 'FIXO', 40), 31)
  assert.equal(diasNoMes(2026, 2, 'FIXO', 0), 1)
})

test('a soma dos meses equivale ao total do ano', () => {
  const calendario = calendarioDoAno(2026, 'UTEIS')
  const soma = calendario.meses.reduce((total, mes) => total + mes.dias, 0)
  assert.equal(soma, calendario.totalDias)
})

test('AUD-025: a base 2026 tem calendário próprio mesmo com anoReferencia 2027', () => {
  const perfil = normalizarPerfil({
    nome: 'Carreta SP-BA',
    diaria: 3500,
    ufOrigem: 'SP',
    ufDestino: 'BA',
    perfil: 'REGIME_REGULAR',
    modoDias: 'UTEIS',
  })
  const taxas = {
    versaoBaseDados: 'teste',
    porAno: new Map([
      [2026, { ano: 2026, icms: 7, pis: 1.65, cofins: 7.6, cbs: 0.9, ibs: 0.1 }],
      [2027, { ano: 2027, icms: 7, pis: 0, cofins: 0, cbs: 8.4, ibs: 0.1 }],
    ]),
  }
  const resultado = calcularPerfil({
    perfil,
    taxas,
    regimePagadora: 'NAO_CUMULATIVO',
    anoReferencia: 2027,
    mesReferencia: 11,
  })
  const novembroBase = resultado.base.calendario.meses.find((mes) => mes.mes === 11)
  const novembro2027 = resultado.meses.find((mes) => mes.mes === 11)
  assert.equal(resultado.base.ano, 2026)
  assert.equal(novembroBase.dias, 19)
  assert.equal(novembro2027.dias, 20)
})

test('perfil válido recebe os campos normalizados', () => {
  const perfil = normalizarPerfil({
    nome: 'Carreta SP-BA',
    diaria: 3500,
    ufOrigem: 'SP',
    ufDestino: 'BA',
    perfil: 'REGIME_REGULAR',
    modoDias: 'UTEIS',
  })
  assert.equal(perfil.nome, 'Carreta SP-BA')
  assert.equal(perfil.diaria, 3500)
  assert.equal(perfil.ufOrigem, 'SP')
  assert.equal(perfil.ufDestino, 'BA')
  assert.equal(perfil.perfil, 'REGIME_REGULAR')
})

test('perfil sem nome, com diária zero ou UF inválida é recusado', () => {
  assert.throws(() => normalizarPerfil({ nome: 'X', diaria: 3500, ufOrigem: 'SP', perfil: 'REGIME_REGULAR' }))
  assert.throws(() => normalizarPerfil({ nome: 'Teste', diaria: 0, ufOrigem: 'SP', perfil: 'REGIME_REGULAR' }))
  assert.throws(() => normalizarPerfil({ nome: 'Teste', diaria: 3500, ufOrigem: 'XX', perfil: 'REGIME_REGULAR' }))
})
