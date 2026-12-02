import type { PosicaoPapel } from '../db'
import { formatarReais } from './dinheiro'

/** Quanto o investimento rendeu em relação ao que foi pago (custo = quantidade × preço médio). */
export interface Resultado {
  custo: number // centavos
  valorAtual: number // centavos
  ganho: number // centavos; negativo = prejuízo
  percentual: number // 0.0857 = 8,57%
}

export interface ResultadoSomado extends Resultado {
  medidos: number // quantos papéis entraram na conta
  total: number // quantos papéis poderiam entrar (os que têm preço por unidade)
}

/**
 * Resultado de uma posição, ou null se não dá para medir:
 * sem preço médio (vazio ou zero), sem quantidade ou sem preço por unidade.
 */
export function resultadoDaPosicao(pos: PosicaoPapel): Resultado | null {
  if (pos.precoUnitario === undefined) return null
  if (!pos.precoMedio || pos.precoMedio <= 0 || pos.quantidade <= 0) return null
  const custo = Math.round(pos.quantidade * pos.precoMedio)
  if (custo <= 0) return null
  const ganho = pos.valorAtualTotal - custo
  return { custo, valorAtual: pos.valorAtualTotal, ganho, percentual: ganho / custo }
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
  return { custo, valorAtual, ganho, percentual: ganho / custo, medidos: medidos.length, total: lista.length }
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
