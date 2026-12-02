import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ajustarPosicaoUnitaria,
  definirPosicaoTotal,
  definirPosicaoUnitaria,
  removerPosicao,
  usePapeis,
  usePosicoesDoMes,
  useTiposPapel,
  type Papel,
  type PosicaoPapel,
} from '../db'
import CampoDinheiro from '../components/CampoDinheiro'
import ChipResultado from '../components/ChipResultado'
import CampoNumerico from '../components/CampoNumerico'
import Gaveta from '../components/Gaveta'
import { formatarReais } from '../utils/dinheiro'
import { resultadoDaPosicao, somarResultados } from '../utils/resultado'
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

/** Bloco "Investimentos" do painel do mês: papéis do mês, agrupados por tipo, com subtotais. */
export default function PosicoesMes({ mesId }: Props) {
  const posicoes = usePosicoesDoMes(mesId)
  const papeis = usePapeis(true) // inclui arquivados: o histórico do mês continua visível
  const tipos = useTiposPapel()

  const [adicionando, setAdicionando] = useState(false)
  const [tirando, setTirando] = useState<number | null>(null)
  const [salvo, setSalvo] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const papelPorId = useMemo(() => new Map((papeis ?? []).map((p) => [p.id, p])), [papeis])

  if (!posicoes || !papeis || !tipos) return null

  const total = posicoes.reduce((soma, p) => soma + p.valorAtualTotal, 0)
  const resultadoBloco = somarResultados(
    posicoes
      .filter((p) => papelPorId.get(p.papelId)?.modoValor === 'unitario')
      .map(resultadoDaPosicao),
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

  const grupos = tipos
    .map((tipo) => ({
      tipo,
      linhas: posicoes
        .map((pos) => ({ pos, papel: papelPorId.get(pos.papelId) }))
        .filter((l) => l.papel?.tipoId === tipo.id)
        .sort((a, b) => a.papel!.codigo.localeCompare(b.papel!.codigo, 'pt-BR')),
    }))
    .filter((g) => g.linhas.length > 0)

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

      {grupos.map(({ tipo, linhas }) => {
        const subtotal = linhas.reduce((soma, l) => soma + l.pos.valorAtualTotal, 0)
        const resultadoTipo = somarResultados(
          linhas.filter((l) => l.papel!.modoValor === 'unitario').map((l) => resultadoDaPosicao(l.pos)),
        )
        return (
          <section key={tipo.id} className="secao" style={{ ['--cor' as string]: tipo.cor }}>
            <div className="secao-topo">
              <h2>{tipo.nome}</h2>
              {resultadoTipo && <ChipResultado resultado={resultadoTipo} />}
              <span className="subtotal">{formatarReais(subtotal)}</span>
            </div>
            <ul className="lista-contas">
              {linhas.map(({ pos, papel }) => (
                <li key={pos.papelId} className="conta-linha posicao">
                  <span className="nome">
                    {papel!.codigo}
                    {papel!.arquivado && <span className="selo">Arquivado</span>}
                  </span>
                  <span className="salvo" aria-live="polite">
                    {salvo === pos.papelId ? 'Salvo ✓' : ''}
                  </span>

                  {papel!.modoValor === 'unitario' ? (
                    <div className="campos-posicao">
                      <CampoNumerico
                        key={`q:${pos.quantidade}`}
                        estreito
                        valor={pos.quantidade}
                        rotulo={`Quantidade de ${papel!.codigo}`}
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
                        rotulo={`Preço de 1 unidade de ${papel!.codigo}`}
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
                        rotulo={`Valor total de ${papel!.codigo}`}
                        aoSalvar={(c) =>
                          executar(() => definirPosicaoTotal(mesId, pos.papelId, c), pos.papelId)
                        }
                      />
                    </div>
                  )}

                  {papel!.modoValor === 'unitario' && (
                    <div className="linha-medio">
                      <span className="rotulo-medio">Preço médio</span>
                      <CampoNumerico
                        key={`m:${pos.precoMedio ?? 0}`}
                        valor={pos.precoMedio ?? 0}
                        prefixo="R$"
                        placeholder="Opcional"
                        vazioSeZero
                        rotulo={`Preço médio de ${papel!.codigo}`}
                        formatar={formatarPreco}
                        ler={textoParaPreco}
                        aoSalvar={(m) =>
                          executar(
                            () => ajustarPosicaoUnitaria(mesId, pos.papelId, { precoMedio: m }),
                            pos.papelId,
                          )
                        }
                      />
                      {resultadoDaPosicao(pos) ? (
                        <ChipResultado resultado={resultadoDaPosicao(pos)!} />
                      ) : (
                        <span className="dica-medio">Informe o preço médio para ver o resultado.</span>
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
                      aria-label={`Tirar ${papel!.codigo} deste mês`}
                      onClick={() => setTirando(pos.papelId)}
                    >
                      Tirar
                    </button>
                  )}
                </li>
              ))}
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
                const tipo = tipos.find((t) => t.id === p.tipoId)
                return (
                  <li key={p.id} style={{ ['--cor' as string]: tipo?.cor }}>
                    <span className="bolinha" aria-hidden="true" />
                    <span className="nome">
                      {p.codigo}
                      <small>{tipo?.nome}</small>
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
