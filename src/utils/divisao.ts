import type { Meta, Papel, SubtipoPapel, TipoPapel } from '../db/tipos'
import { PALETA } from './cores'

export const CHAVE_DOLAR = 'dolar'
export const COR_DOLAR = '#4fc3b0'

export const chaveTipo = (id: number) => `tipo:${id}`
export const chaveSubtipo = (id: number) => `sub:${id}`

export interface LinhaDivisao {
  chave: string
  nome: string
  /** Nome do tipo quando a linha é um subtipo; serve de detalhe na tabela. */
  grupo?: string
  cor: string
  valor: number // centavos
  percentualAtual: number // 0.25 = 25% (da base da divisão)
  /** Está na lista da divisão desejada (mesmo que ainda com 0%). */
  naMeta: boolean
  metaPontos: number // centésimos de %
  /** Valor que a categoria teria com a meta aplicada sobre a base atual. */
  valorMeta: number
  /** valorMeta − valor: positivo = falta; negativo = passou da meta. */
  falta: number
}

export interface ResultadoDivisao {
  /** Só o que é relevante: categorias na lista desejada ou com valor. Já na ordem de exibição. */
  linhas: LinhaDivisao[]
  /** Total dos investimentos que entram na divisão (centavos). */
  base: number
  /** Papéis de subtipos "fora da divisão" (ex.: reserva de emergência). */
  foraDaDivisao: number
  somaMetaPontos: number
}

type Dados = {
  papeis: Papel[]
  posicoes: { papelId: number; valorAtualTotal: number }[]
  tipos: TipoPapel[]
  subtipos: SubtipoPapel[]
  metas: Meta[]
}

/**
 * Em qual categoria da divisão o papel cai:
 * - subtipo "fora da divisão" -> "fora" (vale mesmo se dolarizado);
 * - dolarizado -> "dolar";
 * - tem um subtipo que está na lista desejada -> "sub:ID";
 * - senão -> "tipo:ID" (a classe).
 * Assim a divisão atual usa o mesmo nível de detalhe que a desejada.
 */
export function categoriaDoPapel(
  papel: Papel,
  subtipoPorId: Map<number, SubtipoPapel>,
  chavesNaMeta: Set<string>,
): string {
  const sub = papel.subtipoId !== undefined ? subtipoPorId.get(papel.subtipoId) : undefined
  if (sub?.foraDaDivisao) return 'fora'
  if (papel.dolarizado) return CHAVE_DOLAR
  if (sub && chavesNaMeta.has(chaveSubtipo(sub.id))) return chaveSubtipo(sub.id)
  return chaveTipo(papel.tipoId)
}

/** Todas as categorias que podem entrar na lista desejada, na ordem de exibição. */
export function categoriasDisponiveis(
  tipos: TipoPapel[],
  subtipos: SubtipoPapel[],
): { chave: string; nome: string; grupo?: string; tipoId?: number }[] {
  const lista: { chave: string; nome: string; grupo?: string; tipoId?: number }[] = []
  for (const t of [...tipos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))) {
    lista.push({ chave: chaveTipo(t.id), nome: t.nome, tipoId: t.id })
    for (const s of subtipos.filter((x) => x.tipoId === t.id && !x.foraDaDivisao)) {
      lista.push({ chave: chaveSubtipo(s.id), nome: s.nome, grupo: t.nome, tipoId: t.id })
    }
  }
  lista.push({ chave: CHAVE_DOLAR, nome: 'Dolarizado' })
  return lista
}

/** Cor fixa de cada categoria (a mesma nas duas pizzas), pela posição na lista de disponíveis. */
export function corDaCategoria(chave: string, disponiveis: { chave: string }[]): string {
  if (chave === CHAVE_DOLAR) return COR_DOLAR
  const sem = disponiveis.filter((d) => d.chave !== CHAVE_DOLAR)
  const i = Math.max(0, sem.findIndex((d) => d.chave === chave))
  return PALETA[i % PALETA.length].hex
}

/** Divisão atual x desejada de um mês. Caixa das contas fica de fora (não é passado aqui). */
export function calcularDivisao({ papeis, posicoes, tipos, subtipos, metas }: Dados): ResultadoDivisao {
  const papelPorId = new Map(papeis.map((p) => [p.id, p]))
  const subtipoPorId = new Map(subtipos.map((s) => [s.id, s]))
  const metaPor = new Map(metas.map((m) => [m.chave, m.pontos]))
  const chavesNaMeta = new Set(metaPor.keys())

  const valores = new Map<string, number>()
  let foraDaDivisao = 0
  for (const pos of posicoes) {
    const papel = papelPorId.get(pos.papelId)
    if (!papel) continue
    const cat = categoriaDoPapel(papel, subtipoPorId, chavesNaMeta)
    if (cat === 'fora') foraDaDivisao += pos.valorAtualTotal
    else valores.set(cat, (valores.get(cat) ?? 0) + pos.valorAtualTotal)
  }
  const base = [...valores.values()].reduce((s, v) => s + v, 0)

  const disponiveis = categoriasDisponiveis(tipos, subtipos)
  const subsComMeta = new Set(
    subtipos.filter((s) => chavesNaMeta.has(chaveSubtipo(s.id))).map((s) => s.tipoId),
  )
  const linhas: LinhaDivisao[] = disponiveis
    .filter((d) => chavesNaMeta.has(d.chave) || (valores.get(d.chave) ?? 0) > 0)
    .map((d) => {
      const valor = valores.get(d.chave) ?? 0
      const metaPontos = metaPor.get(d.chave) ?? 0
      const valorMeta = Math.round((base * metaPontos) / 10000)
      // Classe cujas subclasses foram escolhidas: sobra só o que não tem subclasse na lista.
      const demais = d.chave.startsWith('tipo:') && d.tipoId !== undefined && subsComMeta.has(d.tipoId)
      return {
        chave: d.chave,
        nome: demais ? `${d.nome} (demais)` : d.nome,
        grupo: d.grupo,
        cor: corDaCategoria(d.chave, disponiveis),
        valor,
        percentualAtual: base > 0 ? valor / base : 0,
        naMeta: chavesNaMeta.has(d.chave),
        metaPontos,
        valorMeta,
        falta: valorMeta - valor,
      }
    })
  const somaMetaPontos = linhas.reduce((s, l) => s + l.metaPontos, 0)
  return { linhas, base, foraDaDivisao, somaMetaPontos }
}

/**
 * Onde aportar, sem vender nada: leva as categorias mais abaixo da meta para perto dela.
 * Categorias que já passaram da meta (ou sem meta) não recebem. Devolve centavos por chave;
 * a soma é exatamente o aporte. Sem nenhuma meta definida, devolve vazio.
 */
export function sugerirAporte(linhas: LinhaDivisao[], aporte: number): Map<string, number> {
  const resultado = new Map<string, number>()
  if (!(aporte > 0)) return resultado
  let ativos = linhas.filter((l) => l.metaPontos > 0)
  if (ativos.length === 0) return resultado

  let ideais = new Map<string, number>()
  for (;;) {
    const somaMeta = ativos.reduce((s, l) => s + l.metaPontos, 0)
    const total = ativos.reduce((s, l) => s + l.valor, 0) + aporte
    ideais = new Map(ativos.map((l) => [l.chave, (l.metaPontos / somaMeta) * total]))
    const acima = ativos.filter((l) => (ideais.get(l.chave) ?? 0) < l.valor)
    if (acima.length === 0) break
    ativos = ativos.filter((l) => !acima.includes(l))
  }

  let distribuido = 0
  let maior: string | null = null
  for (const l of ativos) {
    const v = Math.max(0, Math.floor((ideais.get(l.chave) ?? 0) - l.valor + 1e-9))
    resultado.set(l.chave, v)
    distribuido += v
    if (maior === null || v > (resultado.get(maior) ?? 0)) maior = l.chave
  }
  // Sobras de arredondamento (alguns centavos) vão para a categoria que mais recebe.
  if (maior !== null) resultado.set(maior, (resultado.get(maior) ?? 0) + (aporte - distribuido))
  for (const [k, v] of [...resultado]) if (v === 0) resultado.delete(k)
  return resultado
}

/** 2550 -> "25,5%" */
export function formatarMeta(pontos: number): string {
  return `${(pontos / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`
}

/** Texto digitado ("12,5", "12.5%", "") -> pontos (1250); null se inválido ou fora de 0–100. */
export function textoParaPontos(texto: string): number | null {
  const t = texto.replace(/[%\s]/g, '')
  if (t === '') return 0
  const limpo = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t
  if (!/^\d+(\.\d+)?$/.test(limpo)) return null
  const pontos = Math.round(parseFloat(limpo) * 100)
  return pontos >= 0 && pontos <= 10000 ? pontos : null
}
