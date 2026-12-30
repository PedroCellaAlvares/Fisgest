import { useMemo, useState } from 'react'
import {
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { usePapeis, usePosicoesDoMes, useTiposPapel } from '../db'
import ChipVariacao from '../components/ChipVariacao'
import { useTotaisMeses } from '../hooks/useTotaisMeses'
import { formatarReais } from '../utils/dinheiro'
import {
  distribuicaoDoMes,
  pontosEvolucao,
  resumoDoPeriodo,
  type Periodo,
  type PontoEvolucao,
} from '../utils/evolucao'
import { classeGanho, formatarGanho, formatarPercentual } from '../utils/resultado'
import { nomeDoMes } from '../utils/meses'

const COR_PATRIMONIO = '#e3b04b'

const PERIODOS: { valor: Periodo; nome: string }[] = [
  { valor: 6, nome: '6 meses' },
  { valor: 12, nome: '1 ano' },
  { valor: 'tudo', nome: 'Todo o tempo' },
]

/** Eixo vertical enxuto: 1.200,00 -> "R$ 1,2 mil". Recebe centavos. */
function abreviar(centavos: number): string {
  const reais = centavos / 100
  const abs = Math.abs(reais)
  const f = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
  if (abs >= 1_000_000) return `R$ ${f(reais / 1_000_000)} mi`
  if (abs >= 1_000) return `R$ ${f(reais / 1_000)} mil`
  return `R$ ${f(reais)}`
}

interface DicaProps {
  active?: boolean
  payload?: { payload: PontoEvolucao }[]
}

/** Caixinha que aparece ao passar o mouse: patrimônio do mês e variações. */
function Dica({ active, payload }: DicaProps) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="dica-grafico" role="status">
      <strong>{nomeDoMes(p.mesId)}</strong>
      <div className="dica-linha">
        <span className="bolinha" style={{ background: COR_PATRIMONIO }} aria-hidden="true" />
        <span>Patrimônio</span>
        <b>{formatarReais(p.patrimonio)}</b>
      </div>
      {p.noAno && (
        <div className="dica-linha dica-var">
          <span>No ano</span>
          <ChipVariacao variacao={p.noAno} />
        </div>
      )}
      <div className="dica-linha dica-var">
        {p.varMes ? (
          <>
            <span>Mês anterior</span>
            <ChipVariacao variacao={p.varMes} />
          </>
        ) : (
          <span>Primeiro mês registrado</span>
        )}
      </div>
    </div>
  )
}

export default function Evolucao() {
  const resumo = useTotaisMeses()
  const tipos = useTiposPapel()
  const papeis = usePapeis(true)
  const [periodo, setPeriodo] = useState<Periodo>('tudo')
  const [mesEscolhido, setMesEscolhido] = useState<string | null>(null)

  const ultimo = useMemo(() => [...(resumo?.ids ?? [])].sort().pop() ?? '', [resumo])
  const mesPizza = mesEscolhido && resumo?.ids.includes(mesEscolhido) ? mesEscolhido : ultimo
  const posicoesPizza = usePosicoesDoMes(mesPizza || '0000-00')

  const doPeriodo = resumo ? resumoDoPeriodo(resumo.ids, resumo.totais, periodo) : null

  const pontos = useMemo(
    () => (resumo ? pontosEvolucao(resumo.ids, resumo.totais, periodo) : []),
    [resumo, periodo],
  )

  if (!resumo || !tipos || !papeis) return null

  if (resumo.ids.length === 0) {
    return (
      <>
        <header className="pagina-topo">
          <div>
            <h1>Evolução</h1>
            <p>O gráfico do seu patrimônio ao longo dos meses.</p>
          </div>
        </header>
        <div className="vazio-grande">
          <h2>Nenhum mês ainda</h2>
          <p>Crie o primeiro mês na tela Meses. O gráfico começa a aparecer com o primeiro registro.</p>
        </div>
      </>
    )
  }

  const tipoDoPapel = new Map(papeis.map((p) => [p.id, p.tipoId]))
  const caixa = resumo.totais.get(mesPizza)?.contas ?? 0
  const fatias = distribuicaoDoMes(posicoesPizza ?? [], tipoDoPapel, tipos, caixa)
  const totalPizza = fatias.reduce((s, f) => s + f.valor, 0)
  const mesesOrdenados = [...resumo.ids].sort().reverse()

  return (
    <>
      <header className="pagina-topo">
        <div>
          <h1>Evolução</h1>
          <p>Como o seu patrimônio mudou ao longo dos meses.</p>
        </div>
      </header>

      <section className="painel-grafico resumo-ano" aria-label="Resultado do patrimônio">
        <div className="grafico-controles">
          <h2 className="grafico-titulo">Resultado do patrimônio</h2>
          <div className="segmentado" role="group" aria-label="Período">
            {PERIODOS.map((p) => (
              <button
                key={String(p.valor)}
                type="button"
                className={periodo === p.valor ? 'ativo' : ''}
                aria-pressed={periodo === p.valor}
                onClick={() => setPeriodo(p.valor)}
              >
                {p.nome}
              </button>
            ))}
          </div>
        </div>
        {doPeriodo ? (
          <>
            <div className="ano-destaque">
              <strong className={'ano-pct ' + classeGanho(doPeriodo.patrimonio.valor)}>
                {doPeriodo.patrimonio.percentual !== null
                  ? formatarPercentual(doPeriodo.patrimonio.percentual)
                  : formatarGanho(doPeriodo.patrimonio.valor)}
              </strong>
              <span className="ano-valor">
                <ChipVariacao variacao={{ valor: doPeriodo.patrimonio.valor, percentual: null }} />{' '}
                {periodo === 'tudo'
                  ? 'desde o início'
                  : periodo === 12
                    ? 'no último ano'
                    : 'nos últimos 6 meses'}
              </span>
            </div>
            <p className="ano-detalhe">
              De <b>{formatarReais(doPeriodo.base.patrimonio)}</b> ({nomeDoMes(doPeriodo.baseId)}) para{' '}
              <b>{formatarReais(doPeriodo.atual.patrimonio)}</b> ({nomeDoMes(doPeriodo.ultimoId)}).
            </p>
            {doPeriodo.parcial && (
              <p className="dica">
                Ainda não há {periodo === 12 ? '1 ano' : '6 meses'} de histórico, então a conta parte do
                primeiro mês registrado.
              </p>
            )}
            <p className="dica">
              A variação é a diferença bruta: inclui o dinheiro novo que você colocou, não só a
              valorização.
            </p>
          </>
        ) : (
          <p className="dica">
            O resultado aparece a partir do segundo mês registrado.
          </p>
        )}
      </section>

      <section className="painel-grafico" aria-label="Evolução do patrimônio">
        <div className="grafico-area" role="img" aria-label={`Gráfico de linhas com ${pontos.length} meses`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={pontos} margin={{ top: 12, right: 18, bottom: 4, left: 4 }}>
              <CartesianGrid stroke="#35506a" strokeDasharray="3 4" vertical={false} />
              <XAxis
                dataKey="rotulo"
                tick={{ fill: '#b2c3d1', fontSize: 12 }}
                axisLine={{ stroke: '#35506a' }}
                tickLine={false}
                padding={{ left: 16, right: 16 }}
              />
              <YAxis
                tickFormatter={abreviar}
                tick={{ fill: '#b2c3d1', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={78}
                domain={[0, 'auto']}
              />
              <Tooltip
                cursor={{ stroke: '#5a7c9c', strokeDasharray: '3 3' }}
                content={(props) => (
                  <Dica active={props.active} payload={props.payload as unknown as DicaProps['payload']} />
                )}
              />
              <Line
                type="monotone"
                dataKey="patrimonio"
                name="Patrimônio"
                stroke={COR_PATRIMONIO}
                strokeWidth={3}
                dot={{ r: 3.5, fill: COR_PATRIMONIO, strokeWidth: 0 }}
                activeDot={{ r: 6 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {pontos.length === 1 && (
          <p className="dica">Só há um mês neste período. A linha aparece quando houver dois ou mais.</p>
        )}

        <details className="tabela-grafico">
          <summary>Ver os valores em tabela</summary>
          <div className="tabela-rolagem">
            <table className="tabela-cartoes">
              <thead>
                <tr>
                  <th>Mês</th>
                  <th>Patrimônio</th>
                  <th>Mês anterior</th>
                  <th>No ano</th>
                </tr>
              </thead>
              <tbody>
                {[...pontos].reverse().map((p) => (
                  <tr key={p.mesId}>
                    <th scope="row">{p.rotulo}</th>
                    <td data-label="Patrimônio">{formatarReais(p.patrimonio)}</td>
                    <td data-label="Mês anterior">{p.varMes ? <ChipVariacao variacao={p.varMes} /> : '—'}</td>
                    <td data-label="No ano">{p.noAno ? <ChipVariacao variacao={p.noAno} /> : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className="painel-grafico" aria-label="Distribuição do patrimônio">
        <div className="grafico-controles">
          <h2 className="grafico-titulo">Como o patrimônio se divide</h2>
          <label className="seletor-mes">
            <span className="rotulo-medio">Mês</span>
            <select value={mesPizza} onChange={(e) => setMesEscolhido(e.target.value)}>
              {mesesOrdenados.map((id) => (
                <option key={id} value={id}>
                  {nomeDoMes(id)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {fatias.length === 0 ? (
          <p className="dica">Este mês ainda não tem valores. Preencha as contas e os investimentos para ver a divisão.</p>
        ) : (
          <div className="pizza-layout">
            <div className="pizza-area" role="img" aria-label="Gráfico de rosca da distribuição">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={fatias}
                    dataKey="valor"
                    nameKey="nome"
                    innerRadius="58%"
                    outerRadius="92%"
                    paddingAngle={fatias.length > 1 ? 2 : 0}
                    stroke="none"
                    isAnimationActive={false}
                  >
                    {fatias.map((f) => (
                      <Cell key={f.chave} fill={f.cor} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pizza-centro">
                <span>Total</span>
                <strong>{formatarReais(totalPizza)}</strong>
              </div>
            </div>
            <ul className="pizza-legenda">
              {fatias.map((f) => (
                <li key={f.chave} style={{ ['--cor' as string]: f.cor }}>
                  <span className="bolinha" aria-hidden="true" />
                  <span className="nome">{f.nome}</span>
                  <span className="valor">{formatarReais(f.valor)}</span>
                  <span className="pct">{formatarPercentual(f.percentual).replace('+', '')}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </>
  )
}
