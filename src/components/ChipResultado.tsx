import { formatarReais } from '../utils/dinheiro'
import {
  classeGanho,
  formatarGanho,
  formatarPercentual,
  type Resultado,
  type ResultadoSomado,
} from '../utils/resultado'

interface Props {
  resultado: Resultado | ResultadoSomado
}

/** Ganho ou perda em relação ao preço médio, em R$ e %. Verde = ganho, vermelho = perda. */
export default function ChipResultado({ resultado: r }: Props) {
  const parcial = 'medidos' in r && r.medidos < r.total
  return (
    <span
      className={'resultado ' + classeGanho(r.ganho)}
      title={`Resultado em relação ao preço médio. Custo: ${formatarReais(r.custo)}`}
    >
      {formatarGanho(r.ganho)} ({formatarPercentual(r.percentual)})
      {parcial && (
        <small>
          {' '}
          · {r.medidos} de {r.total} papéis
        </small>
      )}
    </span>
  )
}
