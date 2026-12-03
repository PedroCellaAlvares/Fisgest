// Um mês é guardado como texto "AAAA-MM" (ex.: "2026-11").

export const NOMES_MES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

export function montarMes(ano: number, mes: number): string {
  return `${ano}-${String(mes).padStart(2, '0')}`
}

export function mesAtual(): string {
  const d = new Date()
  return montarMes(d.getFullYear(), d.getMonth() + 1)
}

/** "2026-11" -> "2026-12" | "2026-12" -> "2027-01" */
export function proximoMes(id: string): string {
  const [ano, mes] = id.split('-').map(Number)
  return mes === 12 ? montarMes(ano + 1, 1) : montarMes(ano, mes + 1)
}

/** "2026-11" -> "Novembro de 2026" */
export function nomeDoMes(id: string): string {
  const [ano, mes] = id.split('-').map(Number)
  return `${NOMES_MES[mes - 1]} de ${ano}`
}

/** "2026-11" -> "Novembro" (o ano aparece no título do grupo) */
export function nomeCurtoDoMes(id: string): string {
  const [, mes] = id.split('-').map(Number)
  return NOMES_MES[mes - 1]
}
