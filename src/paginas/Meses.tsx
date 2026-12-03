import { useMemo, useState } from 'react'
import { useMeses } from '../db'
import ChipVariacao from '../components/ChipVariacao'
import { useTotaisMeses } from '../hooks/useTotaisMeses'
import {
  mesAnteriorExistente,
  TOTAIS_VAZIOS,
  variacao,
  type TotaisMes,
} from '../utils/patrimonio'
import Gaveta from '../components/Gaveta'
import { formatarReais } from '../utils/dinheiro'
import { mesAtual, nomeCurtoDoMes, nomeDoMes, proximoMes } from '../utils/meses'
import FormNovoMes from './FormNovoMes'
import MesPainel from './MesPainel'

export default function Meses() {
  const meses = useMeses()
  const [aberto, setAberto] = useState<string | null>(null)
  const [criando, setCriando] = useState(false)

  const resumoGeral = useTotaisMeses()
  const resumo = resumoGeral?.totais ?? new Map<string, TotaisMes>()

  // Meses agrupados por ano, do mais recente para o mais antigo (useMeses já vem do mais recente).
  const anos = useMemo(() => {
    const mapa = new Map<string, NonNullable<typeof meses>>()
    for (const m of meses ?? []) {
      const ano = m.id.slice(0, 4)
      mapa.set(ano, [...(mapa.get(ano) ?? []), m])
    }
    return [...mapa.entries()]
  }, [meses])

  if (aberto) return <MesPainel mesId={aberto} aoVoltar={() => setAberto(null)} />

  const ids = meses?.map((m) => m.id) ?? []
  const sugestao = ids.length > 0 ? proximoMes(ids[0]) : mesAtual() // ids[0] é o mais recente

  return (
    <>
      <header className="pagina-topo">
        <div>
          <h1>Meses</h1>
          <p>
            Cada mês guarda o saldo das suas contas e o valor dos seus investimentos. Abra um mês
            para preencher ou atualizar.
          </p>
        </div>
        <div className="acoes">
          <button className="btn btn-primario" onClick={() => setCriando(true)}>
            Novo mês
          </button>
        </div>
      </header>

      {meses?.length === 0 && (
        <div className="vazio-grande">
          <h2>Nenhum mês ainda</h2>
          <p>
            Crie o primeiro mês para registrar quanto você tem em cada conta e investimento. Os
            próximos meses já nascem com os valores do mês anterior.
          </p>
          <button className="btn btn-primario" onClick={() => setCriando(true)}>
            Criar primeiro mês
          </button>
        </div>
      )}

      {anos.map(([ano, doAno]) => (
        <section key={ano} className="ano">
          <h2 className="ano-titulo">{ano}</h2>
          <ul className="cubos-meses">
            {doAno.map((m) => {
              const t = resumo.get(m.id) ?? TOTAIS_VAZIOS
              const antId = mesAnteriorExistente(ids, m.id)
              const v = antId ? variacao(t.patrimonio, (resumo.get(antId) ?? TOTAIS_VAZIOS).patrimonio) : null
              return (
                <li key={m.id}>
                  <button
                    className="cubo-mes"
                    onClick={() => setAberto(m.id)}
                    aria-label={`${nomeDoMes(m.id)}, ${formatarReais(t.patrimonio)}`}
                    title={m.observacao || undefined}
                  >
                    <span className="cubo-nome">{nomeCurtoDoMes(m.id)}</span>
                    <span className="cubo-total">{formatarReais(t.patrimonio)}</span>
                    {v && <ChipVariacao variacao={v} soPercentual />}
                    <span className="cubo-detalhe">
                      {t.qtdContas} {t.qtdContas === 1 ? 'conta' : 'contas'} · {t.qtdPapeis}{' '}
                      {t.qtdPapeis === 1 ? 'papel' : 'papéis'}
                    </span>
                    {m.observacao && <span className="cubo-nota" aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      {criando && (
        <Gaveta titulo="Novo mês" aoFechar={() => setCriando(false)}>
          <FormNovoMes
            sugestao={sugestao}
            mesesExistentes={ids}
            aoCancelar={() => setCriando(false)}
            aoCriar={(id) => {
              setCriando(false)
              setAberto(id)
            }}
          />
        </Gaveta>
      )}
    </>
  )
}
