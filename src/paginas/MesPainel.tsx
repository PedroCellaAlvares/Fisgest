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
  useTiposPapel,
  useTodasPosicoes,
  type PosicaoPapel,
} from '../db'
import CampoDinheiro from '../components/CampoDinheiro'
import Gaveta from '../components/Gaveta'
import { formatarReais } from '../utils/dinheiro'
import { nomeDoMes } from '../utils/meses'
import {
  dividendosAcumulados,
  resultadoDaPosicao,
  somarResultados,
} from '../utils/resultado'
import ChipResultado from '../components/ChipResultado'
import PapeisDaConta from './PapeisDaConta'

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
  const tipos = useTiposPapel()
  const todasPosicoes = useTodasPosicoes()

  const [adicionando, setAdicionando] = useState(false)
  const [abertas, setAbertas] = useState<Set<number>>(new Set())
  const [confirmandoApagar, setConfirmandoApagar] = useState(false)
  const [tirando, setTirando] = useState<number | null>(null)
  const [salvo, setSalvo] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const contaPorId = useMemo(() => new Map((contas ?? []).map((c) => [c.id, c])), [contas])

  if (!saldos || !posicoes || !contas || !categorias || !papeis || !tipos || !todasPosicoes || !mes)
    return null

  const totalContas = saldos.reduce((soma, s) => soma + s.valor, 0)
  const totalInvestimentos = posicoes.reduce((soma, p) => soma + p.valorAtualTotal, 0)
  // Posições do mês separadas por conta (null = papel sem conta ou com conta que não existe mais).
  const papelPorId = new Map(papeis.map((p) => [p.id, p]))
  const posicoesPorConta = new Map<number | null, PosicaoPapel[]>()
  for (const pos of posicoes) {
    const cid = papelPorId.get(pos.papelId)?.contaId
    const chave = cid !== undefined && contaPorId.has(cid) ? cid : null
    posicoesPorConta.set(chave, [...(posicoesPorConta.get(chave) ?? []), pos])
  }
  const idsPapeisNoMes = new Set(posicoes.map((p) => p.papelId))
  const somaInvestido = (lista: PosicaoPapel[] = []) =>
    lista.reduce((soma, p) => soma + p.valorAtualTotal, 0)
  const resultadoDe = (lista: PosicaoPapel[] = []) =>
    somarResultados(
      lista
        .filter((p) => papelPorId.get(p.papelId)?.modoValor === 'unitario')
        .map((p) =>
          resultadoDaPosicao(
            p,
            dividendosAcumulados(
              todasPosicoes.filter((x) => x.papelId === p.papelId),
              mesId,
            ),
          ),
        ),
    )
  const semConta = posicoesPorConta.get(null) ?? []

  const idsNoMes = new Set(saldos.map((s) => s.contaId))
  const saldoPorConta = new Map(saldos.map((x) => [x.contaId, x.valor]))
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

  // Uma conta aparece se tem saldo no mês ou se tem papéis no mês.
  const idsVisiveis = new Set([...idsNoMes, ...[...posicoesPorConta.keys()].filter((k): k is number => k !== null)])
  const grupos = categorias
    .map((cat) => ({
      cat,
      linhas: [...idsVisiveis]
        .map((id) => ({ contaId: id, conta: contaPorId.get(id) }))
        .filter((l) => l.conta?.categoriaId === cat.id)
        .sort((a, b) => a.conta!.nome.localeCompare(b.conta!.nome, 'pt-BR')),
    }))
    .filter((g) => g.linhas.length > 0)
  const todasVisiveis = [...idsVisiveis]
  const tudoAberto = todasVisiveis.length > 0 && todasVisiveis.every((id) => abertas.has(id))

  function alternar(id: number) {
    setAbertas((atual) => {
      const novo = new Set(atual)
      if (novo.has(id)) novo.delete(id)
      else novo.add(id)
      return novo
    })
  }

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
        {todasVisiveis.length > 0 && (
          <button
            className="btn btn-fantasma"
            onClick={() => setAbertas(tudoAberto ? new Set() : new Set(todasVisiveis))}
          >
            {tudoAberto ? 'Recolher todas' : 'Expandir todas'}
          </button>
        )}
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
        const subtotal = linhas.reduce(
          (soma, l) => soma + (saldoPorConta.get(l.contaId) ?? 0) + somaInvestido(posicoesPorConta.get(l.contaId)),
          0,
        )
        return (
          <section key={cat.id} className="secao" style={{ ['--cor' as string]: cat.cor }}>
            <div className="secao-topo">
              <h2>{cat.nome}</h2>
              <span className="subtotal">{formatarReais(subtotal)}</span>
            </div>
            <ul className="lista-contas">
              {linhas.map(({ contaId, conta }) => {
                const temSaldo = idsNoMes.has(contaId)
                const valorCaixa = saldoPorConta.get(contaId) ?? 0
                const doMes = posicoesPorConta.get(contaId) ?? []
                const investido = somaInvestido(doMes)
                const resultado = resultadoDe(doMes)
                const temPapeis = papeis.some((p) => !p.arquivado && p.contaId === contaId) || doMes.length > 0
                const aberta = abertas.has(contaId)
                return (
                  <li key={contaId} className="conta-bloco">
                    <div className="conta-linha posicao">
                      <button
                        type="button"
                        className="conta-toggle"
                        aria-expanded={aberta}
                        aria-label={`${aberta ? 'Recolher' : 'Abrir'} papéis de ${conta!.nome}`}
                        onClick={() => alternar(contaId)}
                      >
                        <span className={'seta' + (aberta ? ' aberta' : '')} aria-hidden="true">
                          ▸
                        </span>
                        <span className="nome">
                          {conta!.nome}
                          {conta!.arquivada && <span className="selo">Arquivada</span>}
                        </span>
                        {doMes.length > 0 && (
                          <span className="contagem">
                            {doMes.length} {doMes.length === 1 ? 'papel' : 'papéis'}
                          </span>
                        )}
                      </button>
                      <span className="salvo" aria-live="polite">
                        {salvo === contaId ? 'Salvo ✓' : ''}
                      </span>
                      {temPapeis && <span className="rotulo-caixa">Caixa</span>}
                      <CampoDinheiro
                        key={`${contaId}:${valorCaixa}`}
                        valor={valorCaixa}
                        rotulo={`Saldo de ${conta!.nome}`}
                        aoSalvar={(c) => salvarSaldo(contaId, c)}
                      />
                      {!temSaldo ? (
                        <span className="rotulo-caixa" title="Esta conta só aparece aqui porque tem papéis no mês">
                          sem caixa
                        </span>
                      ) : tirando === contaId ? (
                        <button
                          className="btn btn-perigo"
                          onClick={() => {
                            setTirando(null)
                            executar(() => removerSaldo(mesId, contaId))
                          }}
                        >
                          Confirmar
                        </button>
                      ) : (
                        <button
                          className="btn btn-fantasma"
                          aria-label={`Tirar ${conta!.nome} deste mês`}
                          onClick={() => setTirando(contaId)}
                        >
                          Tirar
                        </button>
                      )}
                      {temPapeis && (
                        <div className="linha-medio">
                          <span className="rotulo-medio">Em investimentos</span>
                          <strong>{formatarReais(investido)}</strong>
                          <span className="rotulo-medio">· Total da conta</span>
                          <strong className="destaque">{formatarReais(valorCaixa + investido)}</strong>
                          {resultado && <ChipResultado resultado={resultado} />}
                        </div>
                      )}
                    </div>
                    {aberta && (
                      <PapeisDaConta
                        mesId={mesId}
                        contaId={contaId}
                        contaNoMes={temSaldo}
                        posicoes={doMes}
                        idsNoMes={idsPapeisNoMes}
                        papeis={papeis}
                        tipos={tipos}
                        todasPosicoes={todasPosicoes}
                      />
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}

      {semConta.length > 0 && (
        <section className="secao" style={{ ['--cor' as string]: '#8b9bb0' }}>
          <div className="secao-topo">
            <h2>Papéis sem conta</h2>
            <span className="subtotal">{formatarReais(somaInvestido(semConta))}</span>
          </div>
          <PapeisDaConta
            mesId={mesId}
            contaId={null}
            contaNoMes
            posicoes={semConta}
            idsNoMes={idsPapeisNoMes}
            papeis={papeis}
            tipos={tipos}
            todasPosicoes={todasPosicoes}
          />
        </section>
      )}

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
