import { formatarReais } from '../utils/dinheiro'
import { nomeDoMes } from '../utils/meses'
import {
  mesAnteriorExistente,
  mesmoMesAnoAnterior,
  primeiroMes,
  TOTAIS_VAZIOS,
  variacao,
  type TotaisMes,
} from '../utils/patrimonio'
import ChipVariacao from './ChipVariacao'

interface Props {
  mesId: string
  totais: Map<string, TotaisMes>
  ids: string[]
}

/** Resumo do mês: patrimônio, contas, investimentos e quanto mudou em relação a outros meses. */
export default function CardPatrimonio({ mesId, totais, ids }: Props) {
  const atual = totais.get(mesId) ?? TOTAIS_VAZIOS
  const doMes = (id: string | null) => (id ? (totais.get(id) ?? TOTAIS_VAZIOS) : null)

  const anteriorId = mesAnteriorExistente(ids, mesId)
  const anterior = doMes(anteriorId)
  const primeiroId = primeiroMes(ids, mesId)
  // Se o primeiro mês já é o anterior, a linha "desde o primeiro" repetiria a mesma conta.
  const mostrarPrimeiro = primeiroId !== null && primeiroId !== anteriorId
  const anoAntesId = mesmoMesAnoAnterior(ids, mesId)

  return (
    <section className="card-patrimonio" aria-label="Resumo do mês">
      <div className="patr-principal">
        <span className="patr-rotulo">Patrimônio do mês</span>
        <strong className="patr-valor">{formatarReais(atual.patrimonio)}</strong>
        {anterior && anteriorId ? (
          <span className="patr-var">
            <ChipVariacao variacao={variacao(atual.patrimonio, anterior.patrimonio)} />
            <span className="patr-contra">desde {nomeDoMes(anteriorId)}</span>
          </span>
        ) : (
          <span className="patr-contra">Primeiro mês registrado, ainda sem comparação.</span>
        )}
      </div>

      <div className="totais">
        <p className="total-contas">
          <span>Total em contas</span>
          <strong>{formatarReais(atual.contas)}</strong>
          {anterior && <ChipVariacao variacao={variacao(atual.contas, anterior.contas)} />}
        </p>
        <p className="total-contas">
          <span>Total em investimentos</span>
          <strong>{formatarReais(atual.investimentos)}</strong>
          {anterior && (
            <ChipVariacao variacao={variacao(atual.investimentos, anterior.investimentos)} />
          )}
        </p>
      </div>

      {(mostrarPrimeiro || anoAntesId) && (
        <ul className="patr-comparativos">
          {mostrarPrimeiro && primeiroId && (
            <li>
              <span>Desde o primeiro mês ({nomeDoMes(primeiroId)})</span>
              <ChipVariacao
                variacao={variacao(atual.patrimonio, doMes(primeiroId)!.patrimonio)}
              />
            </li>
          )}
          {anoAntesId && (
            <li>
              <span>Em 12 meses ({nomeDoMes(anoAntesId)})</span>
              <ChipVariacao variacao={variacao(atual.patrimonio, doMes(anoAntesId)!.patrimonio)} />
            </li>
          )}
        </ul>
      )}
    </section>
  )
}
