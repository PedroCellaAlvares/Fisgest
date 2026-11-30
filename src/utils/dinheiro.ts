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
 * Ponto seguido de 1 ou 2 dígitos no fim, sem vírgula, é tratado como decimal.
 */
export function textoParaCentavos(texto: string): number | null {
  let t = texto.replace(/[R$\s]/g, '')
  if (!t.includes(',') && /^-?\d+\.\d{1,2}$/.test(t)) {
    t = t.replace('.', ',')
  }
  const limpo = t.replace(/\./g, '').replace(',', '.')
  if (limpo === '' || !/^-?\d+(\.\d+)?$/.test(limpo)) return null
  return Math.round(parseFloat(limpo) * 100)
}
