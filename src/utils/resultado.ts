import type { PosicaoPapel } from '../db'
import { formatarReais } from './dinheiro'

/**
 * Quanto o investimento rendeu em relação ao que foi pago.
 * O custo já considera os dividendos recebidos: custo = quantidade × preço médio − dividendos acumulados
 * (é o mesmo que usar o "preço médio ajustado").
 */
export interface Resultado {
  custo: number // centavos, já descontados os dividendos acumulados (pode ficar zero ou negativo)
  valorAtual: number // centavos
  ganho: number // centavos; negativo = prejuízo
  percentual: number | null // 0.0857 = 8,57%; null quando o custo ajustado é zero ou negativo
}

export interface ResultadoSomado extends Resultado {
  medidos: number // quantos papéis entraram na conta
  total: number // quantos papéis poderiam entrar (os que têm preço por unidade)
}

/** Soma dos dividendos das posições de um papel até um mês (inclusive). Ignora meses posteriores. */
export function dividendosAcumulados(posicoesDoPapel: PosicaoPapel[], ateMesId: string): number {
  return posicoesDoPapel
    .filter((p) => p.mesId <= ateMesId)
    .reduce((soma, p) => soma + (p.dividendos ?? 0), 0)
}

/**
 * Preço médio depois de descontar os dividendos acumulados, em centavos por unidade.
 * Devolve null se não há preço médio ou quantidade. Pode dar zero ou negativo
 * (quando os dividendos já pagaram o investimento).
 */
export function precoMedioAjustado(pos: PosicaoPapel, acumulado: number): number | null {
  if (!pos.precoMedio || pos.precoMedio <= 0 || pos.quantidade <= 0) return null
  return pos.precoMedio - acumulado / pos.quantidade
}

/**
 * Resultado de uma posição, ou null se não dá para medir:
 * sem preço médio (vazio ou zero), sem quantidade ou sem preço por unidade.
 * `acumulado` são os dividendos recebidos até este mês (veja dividendosAcumulados).
 */
export function resultadoDaPosicao(pos: PosicaoPapel, acumulado = 0): Resultado | null {
  if (pos.precoUnitario === undefined) return null
  if (!pos.precoMedio || pos.precoMedio <= 0 || pos.quantidade <= 0) return null
  const custoBruto = Math.round(pos.quantidade * pos.precoMedio)
  if (custoBruto <= 0) return null
  const custo = custoBruto - acumulado
  const ganho = pos.valorAtualTotal - custo
  return {
    custo,
    valorAtual: pos.valorAtualTotal,
    ganho,
    percentual: custo > 0 ? ganho / custo : null,
  }
}

/**
 * Soma os resultados que existem. O percentual é sobre o custo só dos papéis medidos.
 * Devolve null se nenhum deles pôde ser medido.
 */
export function somarResultados(lista: (Resultado | null)[]): ResultadoSomado | null {
  const medidos = lista.filter((r): r is Resultado => r !== null)
  if (medidos.length === 0) return null
  const custo = medidos.reduce((s, r) => s + r.custo, 0)
  const valorAtual = medidos.reduce((s, r) => s + r.valorAtual, 0)
  const ganho = valorAtual - custo
  return {
    custo,
    valorAtual,
    ganho,
    percentual: custo > 0 ? ganho / custo : null,
    medidos: medidos.length,
    total: lista.length,
  }
}

const formatadorPercentual = new Intl.NumberFormat('pt-BR', {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
})

/** 0.0857 -> "+8,57%" | -0.05 -> "-5,00%" */
export function formatarPercentual(razao: number): string {
  return formatadorPercentual.format(razao)
}

/** 30000 -> "+R$ 300,00" | -12000 -> "-R$ 120,00" | 0 -> "R$ 0,00" */
export function formatarGanho(centavos: number): string {
  const sinal = centavos > 0 ? '+' : centavos < 0 ? '-' : ''
  return sinal + formatarReais(Math.abs(centavos))
}

export function classeGanho(centavos: number): 'ganho' | 'perda' | 'neutro' {
  return centavos > 0 ? 'ganho' : centavos < 0 ? 'perda' : 'neutro'
}
