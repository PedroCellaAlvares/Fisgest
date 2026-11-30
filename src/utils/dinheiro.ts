const formatadorBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** 123456 -> "R$ 1.234,56" */
export function formatarReais(centavos: number): string {
  return formatadorBRL.format(centavos / 100)
}

/**
 * Converte o texto digitado em centavos.
 * "1.234,56" -> 123456 | "50" -> 5000 | "abc" -> null
 */
export function textoParaCentavos(texto: string): number | null {
  const limpo = texto.replace(/[R$\s.]/g, '').replace(',', '.')
  if (limpo === '' || !/^-?\d+(\.\d+)?$/.test(limpo)) return null
  return Math.round(parseFloat(limpo) * 100)
}
