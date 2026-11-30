import { useMemo, useState } from 'react'
import { useMeses, useTodosSaldos } from '../db'
import Gaveta from '../components/Gaveta'
import { formatarReais } from '../utils/dinheiro'
import { mesAtual, nomeDoMes, proximoMes } from '../utils/meses'
import FormNovoMes from './FormNovoMes'
import MesPainel from './MesPainel'

export default function Meses() {
  const meses = useMeses()
  const saldos = useTodosSaldos()
  const [aberto, setAberto] = useState<string | null>(null)
  const [criando, setCriando] = useState(false)

  // Total e quantidade de contas de cada mês, para a lista.
  const resumo = useMemo(() => {
    const mapa = new Map<string, { total: number; contas: number }>()
    for (const s of saldos ?? []) {
      const atual = mapa.get(s.mesId) ?? { total: 0, contas: 0 }
      atual.total += s.valor
      atual.contas += 1
      mapa.set(s.mesId, atual)
    }
    return mapa
  }, [saldos])

  if (aberto) return <MesPainel mesId={aberto} aoVoltar={() => setAberto(null)} />

  const ids = meses?.map((m) => m.id) ?? []
  const sugestao = ids.length > 0 ? proximoMes(ids[0]) : mesAtual() // ids[0] é o mais recente

  return (
    <>
      <header className="pagina-topo">
        <div>
          <h1>Meses</h1>
          <p>Cada mês guarda o saldo das suas contas. Abra um mês para preencher ou atualizar.</p>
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
            Crie o primeiro mês para registrar quanto você tem em cada conta. Os próximos meses
            já nascem com os saldos do mês anterior.
          </p>
          <button className="btn btn-primario" onClick={() => setCriando(true)}>
            Criar primeiro mês
          </button>
        </div>
      )}

      {meses && meses.length > 0 && (
        <ul className="lista-meses">
          {meses.map((m) => {
            const r = resumo.get(m.id) ?? { total: 0, contas: 0 }
            return (
              <li key={m.id}>
                <button className="linha-mes" onClick={() => setAberto(m.id)}>
                  <span className="mes-nome">
                    {nomeDoMes(m.id)}
                    {m.observacao && <small>{m.observacao}</small>}
                  </span>
                  <span className="contagem">
                    {r.contas} {r.contas === 1 ? 'conta' : 'contas'}
                  </span>
                  <span className="mes-total">{formatarReais(r.total)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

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
