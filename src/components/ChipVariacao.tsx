import { classeGanho, formatarGanho, formatarPercentual } from '../utils/resultado'
import type { Variacao } from '../utils/patrimonio'

/** Quanto subiu ou caiu, em R$ e %. Verde = subiu, vermelho = caiu. */
export default function ChipVariacao({ variacao: v, soPercentual }: { variacao: Variacao; soPercentual?: boolean }) {
  const pct = v.percentual !== null ? formatarPercentual(v.percentual) : null
  return (
    <span className={'resultado ' + classeGanho(v.valor)}>
      {soPercentual ? (pct ?? formatarGanho(v.valor)) : formatarGanho(v.valor) + (pct ? ` (${pct})` : '')}
    </span>
  )
}
