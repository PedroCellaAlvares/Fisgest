const formatadorQuantidade = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 8,
})

const formatadorPreco = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 8,
})

/**
 * Lê um número digitado no padrão brasileiro.
 * "1.234,56" -> 1234.56 | "50" -> 50 | "50.5" -> 50.5 | "0.0123" -> 0.0123 | "abc" -> null
 * Sem vírgula, o ponto é separador de milhar só quando forma grupos de 3 dígitos ("1.234", "12.345.678");
 * nos outros casos ele é tratado como vírgula decimal.
 */
export function textoParaNumero(texto: string): number | null {
  const t = texto.replace(/[R$\s]/g, '')
  let limpo: string
  if (t.includes(',')) {
    limpo = t.replace(/\./g, '').replace(',', '.')
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(t) && !/^-?0\./.test(t)) {
    limpo = t.replace(/\./g, '')
  } else {
    limpo = t
  }
  if (!/^-?\d+(\.\d+)?$/.test(limpo)) return null
  return parseFloat(limpo)
}

/** Quantidade de um papel: até 8 casas, sem zeros sobrando. 0.5 -> "0,5" */
export function formatarQuantidade(n: number): string {
  return formatadorQuantidade.format(n)
}

/** Lê a quantidade digitada. Não aceita valor negativo. */
export function textoParaQuantidade(texto: string): number | null {
  const n = textoParaNumero(texto)
  return n === null || n < 0 ? null : n
}

/** Preço de 1 unidade (em centavos, pode ter casas extras) -> "38,00" ou "0,00004213" */
export function formatarPreco(centavos: number): string {
  return formatadorPreco.format(centavos / 100)
}

/** Lê o preço digitado em reais e devolve em centavos, mantendo até 6 casas extras. */
export function textoParaPreco(texto: string): number | null {
  const n = textoParaNumero(texto)
  if (n === null || n < 0) return null
  return Number((n * 100).toFixed(4))
}
