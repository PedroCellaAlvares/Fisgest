import { useEffect, useRef, useState } from 'react'
import {
  ajustarPosicaoUnitaria,
  definirPosicaoTotal,
  definirPosicaoUnitaria,
  definirSaldo,
  removerPosicao,
  useSubtipos,
  type Papel,
  type PosicaoPapel,
  type TipoPapel,
} from '../db'
import CampoDinheiro from '../components/CampoDinheiro'
import CampoNumerico from '../components/CampoNumerico'
import ChipResultado from '../components/ChipResultado'
import Gaveta from '../components/Gaveta'
import { centavosParaTexto, formatarReais, textoParaCentavos } from '../utils/dinheiro'
import {
  dividendosAcumulados,
  precoMedioAjustado,
  resultadoDaPosicao,
} from '../utils/resultado'
import {
  formatarPreco,
  formatarQuantidade,
  textoParaPreco,
  textoParaQuantidade,
} from '../utils/numeros'

interface Props {
  mesId: string
  contaId: number | null // null = papéis sem conta
  contaNoMes: boolean // a conta já tem saldo neste mês?
  posicoes: PosicaoPapel[] // posições deste mês que pertencem a esta conta
  idsNoMes: Set<number> // papéis que já estão no mês (de qualquer conta)
  papeis: Papel[] // todos, inclusive arquivados
  tipos: TipoPapel[]
  todasPosicoes: PosicaoPapel[] // todos os meses (para acumular dividendos)
}

/** Preço de 1 unidade em centavos; se a posição não guardou o preço, deduz do total. */
function precoDe(pos: PosicaoPapel): number {
  return pos.precoUnitario ?? (pos.quantidade > 0 ? pos.valorAtualTotal / pos.quantidade : 0)
}

/** Dividendos: não aceita valor negativo. */
function lerDividendos(texto: string): number | null {
  const c = textoParaCentavos(texto)
  return c === null || c < 0 ? null : c
}

/** Papéis de uma conta no mês: lista com rolagem própria, para abrir dentro da conta. */
export default function PapeisDaConta({
  mesId,
  contaId,
  contaNoMes,
  posicoes,
  idsNoMes,
  papeis,
  tipos,
  todasPosicoes,
}: Props) {
  const [adicionando, setAdicionando] = useState(false)
  const [tirando, setTirando] = useState<number | null>(null)
  const [salvo, setSalvo] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const subtipos = useSubtipos()
  const papelPorId = new Map(papeis.map((p) => [p.id, p]))
  const tipoPorId = new Map(tipos.map((t) => [t.id, t]))

  const linhas = posicoes
    .map((pos) => ({ pos, papel: papelPorId.get(pos.papelId) }))
    .filter((l): l is { pos: PosicaoPapel; papel: Papel } => l.papel !== undefined)
    .sort(
      (a, b) =>
        (tipoPorId.get(a.papel.tipoId)?.nome ?? '').localeCompare(
          tipoPorId.get(b.papel.tipoId)?.nome ?? '',
          'pt-BR',
        ) || a.papel.codigo.localeCompare(b.papel.codigo, 'pt-BR'),
    )

  const disponiveis = papeis.filter(
    (p) =>
      !p.arquivado &&
      !idsNoMes.has(p.id) &&
      (contaId === null ? p.contaId === undefined : p.contaId === contaId),
  )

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

  async function adicionarAoMes(papel: Papel) {
    // O papel só aparece dentro da conta; garante que a conta esteja no mês.
    if (contaId !== null && !contaNoMes) await definirSaldo(mesId, contaId, 0)
    if (papel.modoValor === 'unitario') await definirPosicaoUnitaria(mesId, papel.id, 0, 0)
    else await definirPosicaoTotal(mesId, papel.id, 0)
  }

  return (
    <div className="papeis-conta">
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      {contaId === null && (
        <p className="aviso-grupo">Edite o papel em Investimentos para escolher a conta.</p>
      )}

      {linhas.length === 0 ? (
        <p className="secao-vazia">Nenhum papel desta conta neste mês.</p>
      ) : (
        <ul className="papeis-rolagem">
          {linhas.map(({ pos, papel }) => {
            const tipo = tipoPorId.get(papel.tipoId)
            const acumulado = dividendosAcumulados(
              todasPosicoes.filter((p) => p.papelId === pos.papelId),
              mesId,
            )
            const ajustado = precoMedioAjustado(pos, acumulado)
            const res = resultadoDaPosicao(pos, acumulado)
            return (
              <li
                key={pos.papelId}
                className="conta-linha posicao papel-linha"
                style={{ ['--cor' as string]: tipo?.cor }}
              >
                <span className="nome">
                  {papel.codigo}
                  <small className="sub">
                    <span className="bolinha" aria-hidden="true" />
                    {tipo?.nome}
                    {papel.subtipoId !== undefined &&
                      ` · ${subtipos?.find((s) => s.id === papel.subtipoId)?.nome ?? ''}`}
                    {papel.dolarizado && <span className="selo dolar">Dolarizado</span>}
                  </small>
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
                          () => ajustarPosicaoUnitaria(mesId, pos.papelId, { precoUnitario: preco }),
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
                  <>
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
                                {ajustado > 0
                                  ? 'R$ ' + formatarPreco(ajustado)
                                  : 'R$ 0 (já se pagou)'}
                              </strong>
                            </>
                          )}
                        </span>
                      )}
                    </div>
                  </>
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
      )}

      <div className="papeis-rodape">
        <button className="btn btn-fantasma" onClick={() => setAdicionando(true)}>
          + Adicionar papel ao mês
        </button>
      </div>

      {adicionando && (
        <Gaveta titulo="Adicionar papel ao mês" aoFechar={() => setAdicionando(false)}>
          {disponiveis.length === 0 ? (
            <p className="dica">
              Não há papéis desta conta para adicionar. Para cadastrar um papel novo, use a tela
              Investimentos.
            </p>
          ) : (
            <ul className="lista-disponiveis">
              {disponiveis.map((p) => {
                const tipo = tipoPorId.get(p.tipoId)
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
    </div>
  )
}
