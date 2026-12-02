import { textoParaNumero } from './numeros'

const formatadorBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const formatadorNumero = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 123456 -> "R$ 1.234,56" */
export function formatarReais(centavos: number): string {
  return formatadorBRL.format(centavos / 100)
}

/** 123456 -> "1.234,56" (sem o R$, para usar dentro de campos de digitação) */
export function centavosParaTexto(centavos: number): string {
  return formatadorNumero.format(centavos / 100)
}

/**
 * Converte o texto digitado em centavos.
 * "1.234,56" -> 123456 | "50" -> 5000 | "50.5" -> 5050 | "abc" -> null
 */
export function textoParaCentavos(texto: string): number | null {
  const n = textoParaNumero(texto)
  return n === null ? null : Math.round(n * 100)
}
