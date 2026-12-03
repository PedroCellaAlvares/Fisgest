import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ajustarPosicaoUnitaria,
  definirPosicaoTotal,
  definirPosicaoUnitaria,
  removerPosicao,
  useCategorias,
  useContas,
  usePapeis,
  usePosicoesDoMes,
  useTiposPapel,
  useTodasPosicoes,
  type Papel,
  type PosicaoPapel,
} from '../db'
import CampoDinheiro from '../components/CampoDinheiro'
import ChipResultado from '../components/ChipResultado'
import CampoNumerico from '../components/CampoNumerico'
import Gaveta from '../components/Gaveta'
import { centavosParaTexto, formatarReais, textoParaCentavos } from '../utils/dinheiro'
import {
  dividendosAcumulados,
  precoMedioAjustado,
  resultadoDaPosicao,
  somarResultados,
} from '../utils/resultado'
import {
  formatarPreco,
  formatarQuantidade,
  textoParaPreco,
  textoParaQuantidade,
} from '../utils/numeros'

interface Props {
  mesId: string
}

/** Preço de 1 unidade em centavos; se a posição não guardou o preço, deduz do total. */
function precoDe(pos: PosicaoPapel): number {
  return pos.precoUnitario ?? (pos.quantidade > 0 ? pos.valorAtualTotal / pos.quantidade : 0)
}

type Agrupar = 'tipo' | 'conta'
const CHAVE_AGRUPAR = 'painel:agruparInvestimentos'
const COR_SEM_CONTA = '#7d8b99'

function lerAgrupar(): Agrupar {
  try {
    return localStorage.getItem(CHAVE_AGRUPAR) === 'conta' ? 'conta' : 'tipo'
  } catch {
    return 'tipo'
  }
}

/** Leitura de dividendos: não aceita valor negativo. */
function lerDividendos(texto: string): number | null {
  const c = textoParaCentavos(texto)
  return c === null || c < 0 ? null : c
}

/** Bloco "Investimentos" do painel do mês: papéis do mês, agrupados por tipo, com subtotais. */
export default function PosicoesMes({ mesId }: Props) {
  const posicoes = usePosicoesDoMes(mesId)
  const papeis = usePapeis(true) // inclui arquivados: o histórico do mês continua visível
  const tipos = useTiposPapel()
  const contas = useContas(true)
  const categorias = useCategorias()
  const todasPosicoes = useTodasPosicoes()

  const [agrupar, setAgrupar] = useState<Agrupar>(lerAgrupar)
  const [adicionando, setAdicionando] = useState(false)
  const [tirando, setTirando] = useState<number | null>(null)
  const [salvo, setSalvo] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const papelPorId = useMemo(() => new Map((papeis ?? []).map((p) => [p.id, p])), [papeis])

  if (!posicoes || !papeis || !tipos || !contas || !categorias || !todasPosicoes) return null

  const tipoPorId = new Map(tipos.map((t) => [t.id, t]))
  const contaPorId = new Map(contas.map((c) => [c.id, c]))
  const corDaConta = (contaId: number) =>
    categorias.find((k) => k.id === contaPorId.get(contaId)?.categoriaId)?.cor ?? COR_SEM_CONTA

  function escolherAgrupar(a: Agrupar) {
    setAgrupar(a)
    try {
      localStorage.setItem(CHAVE_AGRUPAR, a)
    } catch {
      /* sem armazenamento: vale só nesta visita */
    }
  }

  /** Dividendos recebidos pelo papel até o mês que está na tela. */
  const acumuladoDe = (papelId: number) =>
    dividendosAcumulados(
      todasPosicoes.filter((p) => p.papelId === papelId),
      mesId,
    )
  const resultadoDe = (pos: PosicaoPapel) => resultadoDaPosicao(pos, acumuladoDe(pos.papelId))

  const total = posicoes.reduce((soma, p) => soma + p.valorAtualTotal, 0)
  const resultadoBloco = somarResultados(
    posicoes
      .filter((p) => papelPorId.get(p.papelId)?.modoValor === 'unitario')
      .map(resultadoDe),
  )
  const idsNoMes = new Set(posicoes.map((p) => p.papelId))
  const disponiveis = papeis.filter((p) => !p.arquivado && !idsNoMes.has(p.id))

  async function executar(acao: () => Promise<unknown>, papelId?: number) {
    setErro('')
    try {
      await acao()
      if (papelId !== undefined) {
        setSalvo(papelId)
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setSalvo(null), 1600)
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    }
  }

  function adicionarAoMes(papel: Papel) {
    return papel.modoValor === 'unitario'
      ? definirPosicaoUnitaria(mesId, papel.id, 0, 0)
      : definirPosicaoTotal(mesId, papel.id, 0)
  }

  const linhasTodas = posicoes
    .map((pos) => ({ pos, papel: papelPorId.get(pos.papelId) }))
    .filter((l): l is { pos: PosicaoPapel; papel: Papel } => l.papel !== undefined)
    .sort((a, b) => a.papel.codigo.localeCompare(b.papel.codigo, 'pt-BR'))

  interface Grupo {
    chave: string
    nome: string
    cor: string
    aviso?: string
    linhas: typeof linhasTodas
  }

  const grupos: Grupo[] =
    agrupar === 'tipo'
      ? tipos
          .map((t) => ({
            chave: `t${t.id}`,
            nome: t.nome,
            cor: t.cor,
            linhas: linhasTodas.filter((l) => l.papel.tipoId === t.id),
          }))
          .filter((g) => g.linhas.length > 0)
      : [
          ...contas
            .map((c) => ({
              chave: `c${c.id}`,
              nome: c.nome,
              cor: corDaConta(c.id),
              linhas: linhasTodas.filter((l) => l.papel.contaId === c.id),
            }))
            .filter((g) => g.linhas.length > 0)
            .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
          {
            chave: 'sem',
            nome: 'Sem conta',
            cor: COR_SEM_CONTA,
            aviso: 'Edite o papel em Investimentos para escolher a conta.',
            linhas: linhasTodas.filter(
              (l) => l.papel.contaId === undefined || !contaPorId.has(l.papel.contaId),
            ),
          },
        ].filter((g) => g.linhas.length > 0)

  return (
    <>
      <div className="bloco-topo">
        <h2 className="bloco-titulo">Investimentos</h2>
        <span className="bloco-total">
          {formatarReais(total)}
          {resultadoBloco && <ChipResultado resultado={resultadoBloco} />}
        </span>
        <button className="btn btn-primario" onClick={() => setAdicionando(true)}>
          Adicionar papel ao mês
        </button>
      </div>

      {posicoes.length > 0 && (
        <div className="agrupar" role="group" aria-label="Agrupar investimentos por">
          <span className="rotulo-medio">Agrupar por</span>
          <div className="segmentado">
            {(['tipo', 'conta'] as const).map((a) => (
              <button
                key={a}
                type="button"
                className={agrupar === a ? 'ativo' : ''}
                aria-pressed={agrupar === a}
                onClick={() => escolherAgrupar(a)}
              >
                {a === 'tipo' ? 'Tipo' : 'Conta'}
              </button>
            ))}
          </div>
        </div>
      )}

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      {grupos.length === 0 && (
        <div className="vazio-grande">
          <h2>Nenhum investimento neste mês</h2>
          <p>
            Adicione os papéis que você tem. Para cadastrar papéis novos, use a tela
            Investimentos.
          </p>
          <button className="btn btn-primario" onClick={() => setAdicionando(true)}>
            Adicionar papel ao mês
          </button>
        </div>
      )}

      {grupos.map(({ chave, nome, cor, aviso, linhas }) => {
        const subtotal = linhas.reduce((soma, l) => soma + l.pos.valorAtualTotal, 0)
        const resultadoGrupo = somarResultados(
          linhas.filter((l) => l.papel.modoValor === 'unitario').map((l) => resultadoDe(l.pos)),
        )
        return (
          <section key={chave} className="secao" style={{ ['--cor' as string]: cor }}>
            <div className="secao-topo">
              <h2>{nome}</h2>
              {resultadoGrupo && <ChipResultado resultado={resultadoGrupo} />}
              <span className="subtotal">{formatarReais(subtotal)}</span>
            </div>
            {aviso && <p className="aviso-grupo">{aviso}</p>}
            <ul className="lista-contas">
              {linhas.map(({ pos, papel: papelLinha }) => {
                const papel = papelLinha
                const subRotulo =
                  agrupar === 'tipo'
                    ? contaPorId.get(papel.contaId ?? -1)?.nome
                    : tipoPorId.get(papel.tipoId)?.nome
                const acumulado = acumuladoDe(pos.papelId)
                const ajustado = precoMedioAjustado(pos, acumulado)
                const res = resultadoDe(pos)
                return (
                <li key={pos.papelId} className="conta-linha posicao">
                  <span className="nome">
                    {papel.codigo}
                    {subRotulo && <small className="sub">{subRotulo}</small>}
                    {papel.arquivado && <span className="selo">Arquivado</span>}
                  </span>
                  <span className="salvo" aria-live="polite">
                    {salvo === pos.papelId ? 'Salvo ✓' : ''}
                  </span>

                  {papel.modoValor === 'unitario' ? (
                    <div className="campos-posicao">
                      <CampoNumerico
                        key={`q:${pos.quantidade}`}
                        estreito
                        valor={pos.quantidade}
                        rotulo={`Quantidade de ${papel.codigo}`}
                        formatar={formatarQuantidade}
                        ler={textoParaQuantidade}
                        aoSalvar={(q) =>
                          executar(
                            () => ajustarPosicaoUnitaria(mesId, pos.papelId, { quantidade: q }),
                            pos.papelId,
                          )
                        }
                      />
                      <span className="operador" aria-hidden="true">
                        ×
                      </span>
                      <CampoNumerico
                        key={`p:${precoDe(pos)}`}
                        valor={precoDe(pos)}
                        prefixo="R$"
                        rotulo={`Preço de 1 unidade de ${papel.codigo}`}
                        formatar={formatarPreco}
                        ler={textoParaPreco}
                        aoSalvar={(preco) =>
                          executar(
                            () =>
                              ajustarPosicaoUnitaria(mesId, pos.papelId, { precoUnitario: preco }),
                            pos.papelId,
                          )
                        }
                      />
                      <span className="operador igual" aria-hidden="true">
                        =
                      </span>
                      <strong className="total-posicao">{formatarReais(pos.valorAtualTotal)}</strong>
                    </div>
                  ) : (
                    <div className="campos-posicao">
                      <CampoDinheiro
                        key={`t:${pos.valorAtualTotal}`}
                        valor={pos.valorAtualTotal}
                        rotulo={`Valor total de ${papel.codigo}`}
                        aoSalvar={(c) =>
                          executar(() => definirPosicaoTotal(mesId, pos.papelId, c), pos.papelId)
                        }
                      />
                    </div>
                  )}

                  {papel.modoValor === 'unitario' && (
                    <div className="linha-medio">
                      <span className="rotulo-medio">Preço médio</span>
                      <CampoNumerico
                        key={`m:${pos.precoMedio ?? 0}`}
                        valor={pos.precoMedio ?? 0}
                        prefixo="R$"
                        placeholder="Opcional"
                        vazioSeZero
                        rotulo={`Preço médio de ${papel.codigo}`}
                        formatar={formatarPreco}
                        ler={textoParaPreco}
                        aoSalvar={(m) =>
                          executar(
                            () => ajustarPosicaoUnitaria(mesId, pos.papelId, { precoMedio: m }),
                            pos.papelId,
                          )
                        }
                      />
                      {res ? (
                        <ChipResultado resultado={res} />
                      ) : (
                        <span className="dica-medio">Informe o preço médio para ver o resultado.</span>
                      )}
                    </div>
                  )}

                  {papel.modoValor === 'unitario' && (
                    <div className="linha-medio">
                      <span className="rotulo-medio">Dividendos do mês</span>
                      <CampoNumerico
                        key={`d:${pos.dividendos ?? 0}`}
                        valor={pos.dividendos ?? 0}
                        prefixo="R$"
                        placeholder="0,00"
                        vazioSeZero
                        rotulo={`Dividendos recebidos no mês de ${papel.codigo}`}
                        formatar={centavosParaTexto}
                        ler={lerDividendos}
                        aoSalvar={(d) =>
                          executar(
                            () => ajustarPosicaoUnitaria(mesId, pos.papelId, { dividendos: d }),
                            pos.papelId,
                          )
                        }
                      />
                      {acumulado > 0 && (
                        <span className="dica-medio">
                          Acumulado até aqui: <strong>{formatarReais(acumulado)}</strong>
                          {ajustado !== null && (
                            <>
                              {' · '}Preço médio ajustado:{' '}
                              <strong>
                                {ajustado > 0 ? 'R$ ' + formatarPreco(ajustado) : 'R$ 0 (já se pagou)'}
                              </strong>
                            </>
                          )}
                        </span>
                      )}
                    </div>
                  )}

                  {tirando === pos.papelId ? (
                    <button
                      className="btn btn-perigo"
                      onClick={() => {
                        setTirando(null)
                        executar(() => removerPosicao(mesId, pos.papelId))
                      }}
                    >
                      Confirmar
                    </button>
                  ) : (
                    <button
                      className="btn btn-fantasma"
                      aria-label={`Tirar ${papel.codigo} deste mês`}
                      onClick={() => setTirando(pos.papelId)}
                    >
                      Tirar
                    </button>
                  )}
                </li>
                )
              })}
            </ul>
          </section>
        )
      })}

      {adicionando && (
        <Gaveta titulo="Adicionar papel ao mês" aoFechar={() => setAdicionando(false)}>
          {disponiveis.length === 0 ? (
            <p className="dica">
              Todos os papéis ativos já estão neste mês. Para cadastrar um papel novo, use a tela
              Investimentos.
            </p>
          ) : (
            <ul className="lista-disponiveis">
              {disponiveis.map((p) => {
                const tipo = tipoPorId.get(p.tipoId)
                const nomeConta = contaPorId.get(p.contaId ?? -1)?.nome
                return (
                  <li key={p.id} style={{ ['--cor' as string]: tipo?.cor }}>
                    <span className="bolinha" aria-hidden="true" />
                    <span className="nome">
                      {p.codigo}
                      <small>{[tipo?.nome, nomeConta ?? 'sem conta'].join(' · ')}</small>
                    </span>
                    <button className="btn" onClick={() => executar(() => adicionarAoMes(p))}>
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
