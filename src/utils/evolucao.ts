import {
  baseDoAno,
  mesAnteriorExistente,
  TOTAIS_VAZIOS,
  variacao,
  type TotaisMes,
  type Variacao,
} from './patrimonio'

export type Periodo = 6 | 12 | 'tudo'

export interface PontoEvolucao {
  mesId: string
  rotulo: string // "nov/26"
  contas: number // centavos
  investimentos: number
  patrimonio: number
  varMes: Variacao | null // contra o mês anterior que existe na lista; null no primeiro mês
  noAno: Variacao | null // contra o fim do ano anterior (ou o primeiro mês do ano); null se não há base
}

const ABREV = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** "2026-11" -> "nov/26" */
export function rotuloCurto(mesId: string): string {
  const [ano, mes] = mesId.split('-').map(Number)
  return `${ABREV[mes - 1]}/${String(ano).slice(2)}`
}

const indice = (id: string) => {
  const [ano, mes] = id.split('-').map(Number)
  return ano * 12 + (mes - 1)
}

/**
 * Meses que entram no gráfico, do mais antigo para o mais novo.
 * "6" e "12" contam em meses de calendário a partir do mês mais recente registrado, incluindo o
 * mês de partida (6 meses = de 6 meses atrás até agora). Meses sem registro não têm ponto.
 */
export function mesesDoPeriodo(ids: string[], periodo: Periodo): string[] {
  const ordenados = [...ids].sort()
  if (periodo === 'tudo' || ordenados.length === 0) return ordenados
  const maisRecente = indice(ordenados[ordenados.length - 1])
  return ordenados.filter((id) => indice(id) >= maisRecente - periodo)
}

export function pontosEvolucao(
  ids: string[],
  totais: Map<string, TotaisMes>,
  periodo: Periodo,
): PontoEvolucao[] {
  return mesesDoPeriodo(ids, periodo).map((mesId) => {
    const t = totais.get(mesId) ?? { contas: 0, investimentos: 0, patrimonio: 0 }
    const antId = mesAnteriorExistente(ids, mesId)
    const ant = antId ? totais.get(antId) : undefined
    const baseId = baseDoAno(ids, mesId)
    return {
      mesId,
      rotulo: rotuloCurto(mesId),
      contas: t.contas,
      investimentos: t.investimentos,
      patrimonio: t.patrimonio,
      varMes: antId ? variacao(t.patrimonio, ant?.patrimonio ?? 0) : null,
      noAno: baseId ? variacao(t.patrimonio, totais.get(baseId)?.patrimonio ?? 0) : null,
    }
  })
}

export interface FatiaDistribuicao {
  chave: string
  nome: string
  cor: string
  valor: number // centavos
  percentual: number // 0.25 = 25%
}

export const COR_CAIXA = '#8b9bb0'

/** Como o patrimônio de um mês se divide: um pedaço por tipo de papel mais o caixa das contas. */
export function distribuicaoDoMes(
  posicoes: { papelId: number; valorAtualTotal: number }[],
  tipoDoPapel: Map<number, number>,
  tipos: { id: number; nome: string; cor: string }[],
  caixa: number,
): FatiaDistribuicao[] {
  const porTipo = new Map<number | 'outros', number>()
  for (const p of posicoes) {
    const t = tipoDoPapel.get(p.papelId)
    const chave = t !== undefined && tipos.some((x) => x.id === t) ? t : 'outros'
    porTipo.set(chave, (porTipo.get(chave) ?? 0) + p.valorAtualTotal)
  }
  const bruto: Omit<FatiaDistribuicao, 'percentual'>[] = [
    ...tipos.map((t) => ({ chave: `t${t.id}`, nome: t.nome, cor: t.cor, valor: porTipo.get(t.id) ?? 0 })),
    { chave: 'outros', nome: 'Outros', cor: '#6b7a8c', valor: porTipo.get('outros') ?? 0 },
    { chave: 'caixa', nome: 'Contas (caixa)', cor: COR_CAIXA, valor: caixa },
  ].filter((f) => f.valor > 0)
  const total = bruto.reduce((s, f) => s + f.valor, 0)
  return bruto
    .map((f) => ({ ...f, percentual: f.valor / total }))
    .sort((a, b) => b.valor - a.valor)
}

export interface ResumoDoPeriodo {
  baseId: string // mês de partida
  ultimoId: string // mês mais recente registrado
  base: TotaisMes
  atual: TotaisMes
  patrimonio: Variacao
  parcial: boolean // true quando o histórico é menor que o período pedido (parte do primeiro mês registrado)
}

/**
 * Quanto o patrimônio mudou no período: do mês mais recente contra o mês de N meses atrás
 * (ou o registrado mais próximo antes dele). "tudo" parte do primeiro mês registrado.
 * Se o histórico for menor que o período, parte do primeiro mês e marca `parcial`.
 * Null com menos de dois meses registrados.
 */
export function resumoDoPeriodo(
  ids: string[],
  totais: Map<string, TotaisMes>,
  periodo: Periodo,
): ResumoDoPeriodo | null {
  const ordenados = [...ids].sort()
  if (ordenados.length < 2) return null
  const ultimoId = ordenados[ordenados.length - 1]
  const primeiroId = ordenados[0]
  let baseId = primeiroId
  let parcial = false
  if (periodo !== 'tudo') {
    const alvo = indice(ultimoId) - periodo
    const candidatos = ordenados.filter((id) => indice(id) <= alvo)
    if (candidatos.length > 0) baseId = candidatos[candidatos.length - 1]
    else parcial = true
  }
  const base = totais.get(baseId) ?? TOTAIS_VAZIOS
  const atual = totais.get(ultimoId) ?? TOTAIS_VAZIOS
  return { baseId, ultimoId, base, atual, patrimonio: variacao(atual.patrimonio, base.patrimonio), parcial }
}
