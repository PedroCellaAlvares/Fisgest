import type { PosicaoPapel, SaldoConta } from '../db'

/** Totais de um mês, em centavos. Patrimônio = contas + investimentos. */
export interface TotaisMes {
  contas: number
  investimentos: number
  patrimonio: number
  qtdContas: number
  qtdPapeis: number
}

/** Quanto mudou de um mês para outro. `percentual` é null quando o valor de partida é zero ou negativo. */
export interface Variacao {
  valor: number // centavos; negativo = caiu
  percentual: number | null // 0.05 = +5%
}

/** Totais de todos os meses que têm saldo ou posição, a partir das linhas do banco. */
export function totaisPorMes(
  saldos: Pick<SaldoConta, 'mesId' | 'valor'>[],
  posicoes: Pick<PosicaoPapel, 'mesId' | 'valorAtualTotal'>[],
): Map<string, TotaisMes> {
  const mapa = new Map<string, TotaisMes>()
  const pegar = (mesId: string) => {
    let t = mapa.get(mesId)
    if (!t) {
      t = { contas: 0, investimentos: 0, patrimonio: 0, qtdContas: 0, qtdPapeis: 0 }
      mapa.set(mesId, t)
    }
    return t
  }
  for (const s of saldos) {
    const t = pegar(s.mesId)
    t.contas += s.valor
    t.patrimonio += s.valor
    t.qtdContas += 1
  }
  for (const p of posicoes) {
    const t = pegar(p.mesId)
    t.investimentos += p.valorAtualTotal
    t.patrimonio += p.valorAtualTotal
    t.qtdPapeis += 1
  }
  return mapa
}

export const TOTAIS_VAZIOS: TotaisMes = {
  contas: 0,
  investimentos: 0,
  patrimonio: 0,
  qtdContas: 0,
  qtdPapeis: 0,
}

/** Variação de `anterior` para `atual`. */
export function variacao(atual: number, anterior: number): Variacao {
  const valor = atual - anterior
  return { valor, percentual: anterior > 0 ? valor / anterior : null }
}

/** Mês anterior que existe na lista (pode não ser o mês imediatamente anterior). `ids` em qualquer ordem. */
export function mesAnteriorExistente(ids: string[], mesId: string): string | null {
  const antes = ids.filter((id) => id < mesId).sort()
  return antes.length > 0 ? antes[antes.length - 1] : null
}

/** Primeiro mês registrado, se for anterior a `mesId`. */
export function primeiroMes(ids: string[], mesId: string): string | null {
  const ordenados = [...ids].sort()
  return ordenados.length > 0 && ordenados[0] < mesId ? ordenados[0] : null
}

/** Mesmo mês do ano anterior ("2026-11" -> "2025-11") se existir na lista. */
export function mesmoMesAnoAnterior(ids: string[], mesId: string): string | null {
  const [ano, mes] = mesId.split('-')
  const alvo = `${Number(ano) - 1}-${mes}`
  return ids.includes(alvo) ? alvo : null
}

/**
 * Mês de partida para medir a evolução no ano: o último mês registrado do ano anterior
 * (normalmente dezembro). Se não houver, o primeiro mês registrado do próprio ano, desde que
 * seja anterior ao mês visto. Devolve null quando não há com o que comparar.
 */
export function baseDoAno(ids: string[], mesId: string): string | null {
  const ano = mesId.slice(0, 4)
  const doAnoAnterior = ids.filter((id) => id.slice(0, 4) < ano).sort()
  if (doAnoAnterior.length > 0) return doAnoAnterior[doAnoAnterior.length - 1]
  const primeiroDoAno = ids.filter((id) => id.slice(0, 4) === ano).sort()[0]
  return primeiroDoAno && primeiroDoAno < mesId ? primeiroDoAno : null
}
