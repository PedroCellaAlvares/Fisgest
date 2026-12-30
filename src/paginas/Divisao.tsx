import { useEffect, useMemo, useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import {
  definirMeta,
  garantirSubtiposPadrao,
  garantirTiposPadrao,
  removerMeta,
  useMetas,
  useMeses,
  usePapeis,
  usePosicoesDoMes,
  useSaldosDoMes,
  useSubtipos,
  useTiposPapel,
} from '../db'
import CampoDinheiro from '../components/CampoDinheiro'
import CampoNumerico from '../components/CampoNumerico'
import { formatarReais } from '../utils/dinheiro'
import {
  calcularDivisao,
  categoriasDisponiveis,
  formatarMeta,
  sugerirAporte,
  textoParaPontos,
} from '../utils/divisao'
import { nomeDoMes } from '../utils/meses'
import { ehToque } from '../utils/toque'

const pct = (n: number) =>
  `${(n * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`

function rotuloFalta(falta: number): string {
  if (falta === 0) return '—'
  return falta > 0 ? `Falta ${formatarReais(falta)}` : `Passou ${formatarReais(-falta)}`
}

interface Fatia {
  chave: string
  nome: string
  cor: string
  peso: number // o que define o tamanho da fatia
  detalhe: string // texto da legenda e da dica (ex.: "R$ 1.000,00")
}

interface LabelProps {
  cx: number
  cy: number
  midAngle: number
  innerRadius: number
  outerRadius: number
  percent: number
}

/** Porcentagem dentro da fatia; fatias pequenas ficam sem texto (a legenda mostra). */
function rotuloFatia({ cx, cy, midAngle, innerRadius, outerRadius, percent }: LabelProps) {
  if (percent < 0.07) return null
  const r = innerRadius + (outerRadius - innerRadius) * 0.6
  const rad = (-midAngle * Math.PI) / 180
  return (
    <text
      x={cx + r * Math.cos(rad)}
      y={cy + r * Math.sin(rad)}
      fill="#0e1822"
      fontWeight={700}
      fontSize={13}
      textAnchor="middle"
      dominantBaseline="central"
    >
      {Math.round(percent * 100)}%
    </text>
  )
}

function Pizza({ titulo, fatias, vazio }: { titulo: string; fatias: Fatia[]; vazio: string }) {
  const total = fatias.reduce((s, f) => s + f.peso, 0)
  if (fatias.length === 0 || total <= 0) return <p className="pizza-vazia">{vazio}</p>
  return (
    <>
      <div className="pizza-divisao" role="img" aria-label={titulo}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={fatias}
              dataKey="peso"
              nameKey="nome"
              outerRadius="95%"
              paddingAngle={fatias.length > 1 ? 1 : 0}
              stroke="none"
              label={rotuloFatia as never}
              labelLine={false}
              isAnimationActive={false}
            >
              {fatias.map((f) => (
                <Cell key={f.chave} fill={f.cor} />
              ))}
            </Pie>
            <Tooltip
              trigger={ehToque() ? 'click' : 'hover'}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const f = payload[0].payload as Fatia
                return (
                  <div className="dica-grafico" role="status">
                    <strong>{f.nome}</strong>
                    <div className="dica-linha">
                      {f.detalhe && <span>{f.detalhe}</span>}
                      <b>{pct(f.peso / total)}</b>
                    </div>
                  </div>
                )
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="pizza-legenda">
        {fatias.map((f) => (
          <li key={f.chave} style={{ ['--cor' as string]: f.cor }}>
            <span className="bolinha" aria-hidden="true" />
            <span className="nome">{f.nome}</span>
            {f.detalhe && <span className="valor">{f.detalhe}</span>}
            <span className="pct">{pct(f.peso / total)}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

export default function Divisao() {
  const meses = useMeses()
  const [mesEscolhido, setMesEscolhido] = useState<string | null>(null)
  const [aporte, setAporte] = useState(0)
  const tipos = useTiposPapel()
  const subtipos = useSubtipos()
  const papeis = usePapeis(true)
  const metas = useMetas()

  useEffect(() => {
    garantirTiposPadrao().then(garantirSubtiposPadrao)
  }, [])

  const mesId = mesEscolhido ?? meses?.[0]?.id ?? ''
  const posicoes = usePosicoesDoMes(mesId)
  const saldos = useSaldosDoMes(mesId)

  const resultado = useMemo(
    () =>
      papeis && posicoes && tipos && subtipos && metas
        ? calcularDivisao({ papeis, posicoes, tipos, subtipos, metas })
        : null,
    [papeis, posicoes, tipos, subtipos, metas],
  )
  const sugestao = useMemo(
    () => (resultado ? sugerirAporte(resultado.linhas, aporte) : new Map<string, number>()),
    [resultado, aporte],
  )

  if (meses === undefined || !resultado || !tipos || !subtipos || !metas) return null

  if (meses.length === 0) {
    return (
      <>
        <header className="pagina-topo">
          <div>
            <h1>Divisão</h1>
          </div>
        </header>
        <div className="vazio-grande">
          <h2>Nenhum mês ainda</h2>
          <p>Crie um mês na tela Meses e registre seus investimentos para planejar a divisão.</p>
        </div>
      </>
    )
  }

  const caixa = (saldos ?? []).reduce((s, x) => s + x.valor, 0)
  const { linhas, base, foraDaDivisao, somaMetaPontos } = resultado
  const resto = 10000 - somaMetaPontos
  const totalAportado = [...sugestao.values()].reduce((s, v) => s + v, 0)
  const baseNova = base + totalAportado

  const disponiveis = categoriasDisponiveis(tipos, subtipos)
  const naLista = new Set(metas.map((m) => m.chave))
  const faltamAdicionar = disponiveis.filter((d) => !naLista.has(d.chave))
  const tiposComSubs = new Set(
    subtipos.filter((s) => !s.foraDaDivisao).map((s) => s.tipoId),
  )
  const nomeNaLista = (d: (typeof disponiveis)[number]) =>
    d.grupo
      ? `${d.grupo} › ${d.nome}`
      : d.tipoId !== undefined && tiposComSubs.has(d.tipoId)
        ? `${d.nome} (classe toda)`
        : d.nome

  const fatiasDesejada: Fatia[] = linhas
    .filter((l) => l.metaPontos > 0)
    .map((l) => ({
      chave: l.chave,
      nome: l.nome,
      cor: l.cor,
      peso: l.metaPontos,
      detalhe: '',
    }))
  const fatiasAtual: Fatia[] = linhas
    .filter((l) => l.valor > 0)
    .map((l) => ({
      chave: l.chave,
      nome: l.nome,
      cor: l.cor,
      peso: l.valor,
      detalhe: formatarReais(l.valor),
    }))

  async function adicionar(chave: string) {
    if (!chave) return
    await definirMeta(chave, Math.max(0, resto))
  }

  const ordemAporte = linhas
    .map((l) => ({ l, v: sugestao.get(l.chave) ?? 0 }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v)

  return (
    <div className="divisao-pagina">
      <header className="pagina-topo compacto">
        <div>
          <h1>Divisão</h1>
          <p>
            Monte a divisão que você quer e compare com o que tem. Papéis dolarizados contam só em
            “Dolarizado”.
          </p>
        </div>
      </header>

      <div className="pizzas-divisao">
        <section className="painel-grafico" aria-label="Divisão desejada">
          <div className="pizza-topo">
            <h2>O que eu quero</h2>
            <span
              className={
                'resultado ' +
                (somaMetaPontos === 10000 ? 'ganho' : somaMetaPontos > 10000 ? 'perda' : 'neutro')
              }
            >
              Soma {formatarMeta(somaMetaPontos)}
            </span>
          </div>
          <Pizza
            titulo="Gráfico de pizza da divisão desejada"
            fatias={fatiasDesejada}
            vazio="Adicione categorias abaixo e defina a porcentagem de cada uma."
          />

          {somaMetaPontos !== 10000 && somaMetaPontos > 0 && (
            <p className="aviso-meta" role="status">
              {resto > 0
                ? `As metas somam ${formatarMeta(somaMetaPontos)}: faltam ${formatarMeta(resto)} para fechar 100%.`
                : `As metas somam ${formatarMeta(somaMetaPontos)}: passam ${formatarMeta(-resto)} de 100%.`}
            </p>
          )}

          <ul className="lista-metas">
            {linhas
              .filter((l) => l.naMeta)
              .map((l) => (
                <li key={l.chave}>
                  <span className="bolinha" style={{ background: l.cor }} aria-hidden="true" />
                  <span className="nome">
                    {l.nome}
                    {l.grupo && <small>{l.grupo}</small>}
                  </span>
                  <CampoNumerico
                    key={`${l.chave}:${l.metaPontos}`}
                    estreito
                    sufixo="%"
                    valor={l.metaPontos}
                    rotulo={`Meta de ${l.nome}`}
                    placeholder="0"
                    vazioSeZero
                    formatar={(p) => formatarMeta(p).replace('%', '')}
                    ler={textoParaPontos}
                    aoSalvar={(p) => definirMeta(l.chave, p)}
                  />
                  <button
                    className="btn btn-fantasma"
                    aria-label={`Remover ${l.nome} da divisão desejada`}
                    onClick={() => removerMeta(l.chave)}
                  >
                    ✕
                  </button>
                </li>
              ))}
          </ul>

          {faltamAdicionar.length > 0 && (
            <label className="adicionar-meta">
              <span className="sr-only">Adicionar categoria</span>
              <select
                aria-label="Adicionar categoria"
                value=""
                onChange={(e) => adicionar(e.target.value)}
              >
                <option value="">+ Adicionar categoria…</option>
                {faltamAdicionar.map((d) => (
                  <option key={d.chave} value={d.chave}>
                    {nomeNaLista(d)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>

        <section className="painel-grafico" aria-label="Divisão atual">
          <div className="pizza-topo">
            <h2>O que eu tenho</h2>
            <label className="seletor-mes">
              <span className="sr-only">Mês</span>
              <select aria-label="Mês" value={mesId} onChange={(e) => setMesEscolhido(e.target.value)}>
                {meses.map((m) => (
                  <option key={m.id} value={m.id}>
                    {nomeDoMes(m.id)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Pizza
            titulo={`Gráfico de pizza da divisão em ${nomeDoMes(mesId)}`}
            fatias={fatiasAtual}
            vazio="Sem investimentos na divisão neste mês."
          />
          <dl className="fora-divisao">
            <div>
              <dt>Na divisão</dt>
              <dd>{formatarReais(base)}</dd>
            </div>
            <div>
              <dt>Fora: reserva e similares</dt>
              <dd>{formatarReais(foraDaDivisao)}</dd>
            </div>
            <div>
              <dt>Fora: caixa das contas</dt>
              <dd>{formatarReais(caixa)}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="painel-grafico aporte-painel" aria-label="Aporte">
        <label className="aporte-campo">
          <span>Quanto vou aportar</span>
          <CampoDinheiro valor={aporte} rotulo="Valor do aporte" aoSalvar={setAporte} />
        </label>
        {aporte > 0 && (
          <p className="texto-suave">
            {totalAportado > 0
              ? 'Distribuído entre as categorias mais abaixo da meta, sem vender nada.'
              : 'Defina porcentagens (acima de 0%) para o app sugerir onde aportar.'}
          </p>
        )}
      </section>

      <section className="aporte-rapido" aria-label="Onde aportar">
        {aporte <= 0 ? (
          <p className="texto-suave">Digite quanto vai investir para ver quanto vai em cada categoria.</p>
        ) : ordemAporte.length === 0 ? (
          <p className="texto-suave">
            Defina porcentagens (acima de 0%) na divisão desejada para ver onde aportar.
          </p>
        ) : (
          <>
            <ul>
              {ordemAporte.map(({ l, v }) => (
                <li key={l.chave}>
                  <span className="bolinha" style={{ background: l.cor }} aria-hidden="true" />
                  <span className="quanto">
                    Aportar <strong>{formatarReais(v)}</strong> em {l.nome}
                  </span>
                  <small>
                    {pct(l.percentualAtual)} → {pct(baseNova > 0 ? (l.valor + v) / baseNova : 0)}
                    {l.metaPontos > 0 && ` (meta ${formatarMeta(l.metaPontos)})`}
                  </small>
                </li>
              ))}
            </ul>
            <p className="aporte-total">
              Total <strong>{formatarReais(totalAportado)}</strong>
            </p>
          </>
        )}
      </section>

      {linhas.length > 0 && (
        <div className="tabela-divisao-rolagem">
          <table className="tabela-divisao tabela-cartoes">
            <thead>
              <tr>
                <th scope="col">Categoria</th>
                <th scope="col" className="num">Atual</th>
                <th scope="col" className="num">Meta</th>
                <th scope="col" className="num">Para chegar na meta</th>
                {aporte > 0 && <th scope="col" className="num">Aportar</th>}
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => {
                const aportar = sugestao.get(l.chave) ?? 0
                const depois = baseNova > 0 ? (l.valor + aportar) / baseNova : 0
                return (
                  <tr key={l.chave}>
                    <th scope="row">
                      <span className="bolinha" style={{ background: l.cor }} aria-hidden="true" />
                      {l.nome}
                    </th>
                    <td className="num" data-label="Atual">
                      {formatarReais(l.valor)}
                      <small>{pct(l.percentualAtual)}</small>
                    </td>
                    <td className="num" data-label="Meta">
                      {l.metaPontos > 0 ? formatarMeta(l.metaPontos) : '—'}
                    </td>
                    <td className="num falta" data-label="Para chegar na meta">
                      {l.metaPontos > 0 ? rotuloFalta(l.falta) : '—'}
                    </td>
                    {aporte > 0 && (
                      <td className="num aportar" data-label="Aportar">
                        {aportar > 0 ? (
                          <>
                            <strong>{formatarReais(aportar)}</strong>
                            <small>vai a {pct(depois)}</small>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="texto-suave rodape-divisao">
        Valores de {nomeDoMes(mesId)}. Só aparece o que tem valor ou está na lista desejada. Reserva
        de emergência (e qualquer subtipo “fora da divisão”) e o caixa das contas contam no
        patrimônio, mas não entram aqui.
      </p>
    </div>
  )
}
