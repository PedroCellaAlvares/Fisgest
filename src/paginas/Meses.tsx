import { useMemo, useState } from 'react'
import { useMeses, useTodasPosicoes, useTodosSaldos } from '../db'
import Gaveta from '../components/Gaveta'
import { formatarReais } from '../utils/dinheiro'
import { mesAtual, nomeDoMes, proximoMes } from '../utils/meses'
import FormNovoMes from './FormNovoMes'
import MesPainel from './MesPainel'

export default function Meses() {
  const meses = useMeses()
  const saldos = useTodosSaldos()
  const posicoes = useTodasPosicoes()
  const [aberto, setAberto] = useState<string | null>(null)
  const [criando, setCriando] = useState(false)

  // Total (contas + investimentos) e quantidades de cada mês, para a lista.
  const resumo = useMemo(() => {
    const mapa = new Map<string, { total: number; contas: number; papeis: number }>()
    const pegar = (mesId: string) => {
      const r = mapa.get(mesId) ?? { total: 0, contas: 0, papeis: 0 }
      mapa.set(mesId, r)
      return r
    }
    for (const s of saldos ?? []) {
      const r = pegar(s.mesId)
      r.total += s.valor
      r.contas += 1
    }
    for (const p of posicoes ?? []) {
      const r = pegar(p.mesId)
      r.total += p.valorAtualTotal
      r.papeis += 1
    }
    return mapa
  }, [saldos, posicoes])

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

      {meses && meses.length > 0 && (
        <ul className="lista-meses">
          {meses.map((m) => {
            const r = resumo.get(m.id) ?? { total: 0, contas: 0, papeis: 0 }
            return (
              <li key={m.id}>
                <button className="linha-mes" onClick={() => setAberto(m.id)}>
                  <span className="mes-nome">
                    {nomeDoMes(m.id)}
                    {m.observacao && <small>{m.observacao}</small>}
                  </span>
                  <span className="contagem">
                    {r.contas} {r.contas === 1 ? 'conta' : 'contas'} · {r.papeis}{' '}
                    {r.papeis === 1 ? 'papel' : 'papéis'}
                  </span>
                  <span className="mes-total" title="Contas + investimentos">
                    {formatarReais(r.total)}
                  </span>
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
