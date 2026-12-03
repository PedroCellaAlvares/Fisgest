import { useEffect, useMemo, useRef, useState } from 'react'
import {
  apagarMes,
  definirSaldo,
  editarObservacaoMes,
  removerSaldo,
  useCategorias,
  useContas,
  useMes,
  usePapeis,
  usePosicoesDoMes,
  useSaldosDoMes,
} from '../db'
import CampoDinheiro from '../components/CampoDinheiro'
import Gaveta from '../components/Gaveta'
import { formatarReais } from '../utils/dinheiro'
import { nomeDoMes } from '../utils/meses'
import PosicoesMes from './PosicoesMes'

interface Props {
  mesId: string
  aoVoltar: () => void
}

export default function MesPainel({ mesId, aoVoltar }: Props) {
  const mes = useMes(mesId)
  const saldos = useSaldosDoMes(mesId)
  const posicoes = usePosicoesDoMes(mesId)
  const contas = useContas(true) // inclui arquivadas: o histórico do mês continua visível
  const categorias = useCategorias()
  const papeis = usePapeis(true)

  const [adicionando, setAdicionando] = useState(false)
  const [confirmandoApagar, setConfirmandoApagar] = useState(false)
  const [tirando, setTirando] = useState<number | null>(null)
  const [salvo, setSalvo] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const contaPorId = useMemo(() => new Map((contas ?? []).map((c) => [c.id, c])), [contas])

  if (!saldos || !posicoes || !contas || !categorias || !papeis || !mes) return null

  const totalContas = saldos.reduce((soma, s) => soma + s.valor, 0)
  const totalInvestimentos = posicoes.reduce((soma, p) => soma + p.valorAtualTotal, 0)
  // Quanto há em papéis vinculados a cada conta neste mês (a conta mostra: caixa + investimentos).
  const investimentosPorConta = new Map<number, number>()
  for (const pos of posicoes) {
    const contaId = papeis.find((p) => p.id === pos.papelId)?.contaId
    if (contaId !== undefined) {
      investimentosPorConta.set(contaId, (investimentosPorConta.get(contaId) ?? 0) + pos.valorAtualTotal)
    }
  }
  const idsNoMes = new Set(saldos.map((s) => s.contaId))
  const disponiveis = contas.filter((c) => !c.arquivada && !idsNoMes.has(c.id))

  async function executar(acao: () => Promise<unknown>) {
    setErro('')
    try {
      await acao()
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    }
  }

  function salvarSaldo(contaId: number, centavos: number) {
    executar(async () => {
      await definirSaldo(mesId, contaId, centavos)
      setSalvo(contaId)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setSalvo(null), 1600)
    })
  }

  const grupos = categorias
    .map((cat) => ({
      cat,
      linhas: saldos
        .map((s) => ({ saldo: s, conta: contaPorId.get(s.contaId) }))
        .filter((l) => l.conta?.categoriaId === cat.id)
        .sort((a, b) => a.conta!.nome.localeCompare(b.conta!.nome, 'pt-BR')),
    }))
    .filter((g) => g.linhas.length > 0)

  return (
    <>
      <button className="voltar" onClick={aoVoltar}>
        ← Todos os meses
      </button>

      <header className="pagina-topo">
        <div>
          <h1>{nomeDoMes(mesId)}</h1>
          <div className="totais">
            <p className="total-contas">
              <span>Total em contas</span>
              <strong>{formatarReais(totalContas)}</strong>
            </p>
            <p className="total-contas">
              <span>Total em investimentos</span>
              <strong>{formatarReais(totalInvestimentos)}</strong>
            </p>
          </div>
        </div>
      </header>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <div className="campo campo-observacao">
        <label htmlFor="obs-mes">Anotação do mês</label>
        <input
          key={mes.observacao ?? ''}
          id="obs-mes"
          type="text"
          placeholder="Opcional. Ex.: recebi o 13º, paguei o carro"
          defaultValue={mes.observacao ?? ''}
          onBlur={(e) => {
            if (e.target.value !== (mes.observacao ?? '')) {
              executar(() => editarObservacaoMes(mesId, e.target.value))
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
      </div>

      <div className="bloco-topo">
        <h2 className="bloco-titulo">Contas</h2>
        <span className="bloco-total">{formatarReais(totalContas)}</span>
        <button className="btn btn-primario" onClick={() => setAdicionando(true)}>
          Adicionar conta ao mês
        </button>
      </div>

      {grupos.length === 0 && (
        <div className="vazio-grande">
          <h2>Nenhuma conta neste mês</h2>
          <p>
            Adicione as contas que você quer acompanhar em {nomeDoMes(mesId)}. Para cadastrar
            contas novas, use a tela Contas.
          </p>
          <button className="btn btn-primario" onClick={() => setAdicionando(true)}>
            Adicionar conta ao mês
          </button>
        </div>
      )}

      {grupos.map(({ cat, linhas }) => {
        const subtotal = linhas.reduce((soma, l) => soma + l.saldo.valor, 0)
        return (
          <section key={cat.id} className="secao" style={{ ['--cor' as string]: cat.cor }}>
            <div className="secao-topo">
              <h2>{cat.nome}</h2>
              <span className="subtotal">{formatarReais(subtotal)}</span>
            </div>
            <ul className="lista-contas">
              {linhas.map(({ saldo, conta }) => {
                const emPapeis = investimentosPorConta.get(saldo.contaId)
                return (
                <li
                  key={saldo.contaId}
                  className={'conta-linha' + (emPapeis !== undefined ? ' posicao' : '')}
                >
                  <span className="nome">
                    {conta!.nome}
                    {conta!.arquivada && <span className="selo">Arquivada</span>}
                  </span>
                  <span className="salvo" aria-live="polite">
                    {salvo === saldo.contaId ? 'Salvo ✓' : ''}
                  </span>
                  {emPapeis !== undefined && <span className="rotulo-caixa">Caixa</span>}
                  <CampoDinheiro
                    key={`${saldo.contaId}:${saldo.valor}`}
                    valor={saldo.valor}
                    rotulo={`Saldo de ${conta!.nome}`}
                    aoSalvar={(c) => salvarSaldo(saldo.contaId, c)}
                  />
                  {tirando === saldo.contaId ? (
                    <button
                      className="btn btn-perigo"
                      onClick={() => {
                        setTirando(null)
                        executar(() => removerSaldo(mesId, saldo.contaId))
                      }}
                    >
                      Confirmar
                    </button>
                  ) : (
                    <button
                      className="btn btn-fantasma"
                      aria-label={`Tirar ${conta!.nome} deste mês`}
                      onClick={() => setTirando(saldo.contaId)}
                    >
                      Tirar
                    </button>
                  )}
                  {emPapeis !== undefined && (
                    <div className="linha-medio">
                      <span className="rotulo-medio">Em investimentos</span>
                      <strong>{formatarReais(emPapeis)}</strong>
                      <span className="rotulo-medio">· Total da conta</span>
                      <strong className="destaque">{formatarReais(saldo.valor + emPapeis)}</strong>
                    </div>
                  )}
                </li>
                )
              })}
            </ul>
          </section>
        )
      })}

      <PosicoesMes mesId={mesId} />

      <div className="zona-perigo">
        {confirmandoApagar ? (
          <>
            <span>Apagar {nomeDoMes(mesId)} e todos os valores dele?</span>
            <button
              className="btn btn-perigo"
              onClick={() =>
                executar(async () => {
                  await apagarMes(mesId)
                  aoVoltar()
                })
              }
            >
              Sim, apagar o mês
            </button>
            <button className="btn" onClick={() => setConfirmandoApagar(false)}>
              Cancelar
            </button>
          </>
        ) : (
          <button className="btn btn-perigo" onClick={() => setConfirmandoApagar(true)}>
            Apagar este mês
          </button>
        )}
      </div>

      {adicionando && (
        <Gaveta titulo="Adicionar conta ao mês" aoFechar={() => setAdicionando(false)}>
          {disponiveis.length === 0 ? (
            <p className="dica">
              Todas as contas ativas já estão neste mês. Para cadastrar uma conta nova, use a
              tela Contas.
            </p>
          ) : (
            <ul className="lista-disponiveis">
              {disponiveis.map((c) => {
                const cat = categorias.find((k) => k.id === c.categoriaId)
                return (
                  <li key={c.id} style={{ ['--cor' as string]: cat?.cor }}>
                    <span className="bolinha" aria-hidden="true" />
                    <span className="nome">
                      {c.nome}
                      <small>{cat?.nome}</small>
                    </span>
                    <button
                      className="btn"
                      onClick={() => executar(() => definirSaldo(mesId, c.id, 0))}
                    >
                      Adicionar
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <div className="form-rodape">
            <button className="btn btn-primario" onClick={() => setAdicionando(false)}>
              Concluir
            </button>
          </div>
        </Gaveta>
      )}
    </>
  )
}
