import { useMemo } from 'react'
import { useMeses, useTodasPosicoes, useTodosSaldos } from '../db'
import { totaisPorMes, type TotaisMes } from '../utils/patrimonio'

/** Totais de todos os meses (contas, investimentos, patrimônio) e a lista de ids. Undefined enquanto carrega. */
export function useTotaisMeses(): { totais: Map<string, TotaisMes>; ids: string[] } | undefined {
  const meses = useMeses()
  const saldos = useTodosSaldos()
  const posicoes = useTodasPosicoes()
  return useMemo(() => {
    if (!meses || !saldos || !posicoes) return undefined
    return { totais: totaisPorMes(saldos, posicoes), ids: meses.map((m) => m.id) }
  }, [meses, saldos, posicoes])
}
