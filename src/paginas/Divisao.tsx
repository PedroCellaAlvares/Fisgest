import { useEffect, useMemo, useState } from 'react'
import {
  definirMeta,
  garantirSubtiposPadrao,
  garantirTiposPadrao,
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
import { calcularDivisao, formatarMeta, sugerirAporte, textoParaPontos } from '../utils/divisao'
import type { LinhaDivisao } from '../utils/divisao'
import { nomeDoMes } from '../utils/meses'

const pct = (n: number) =>
  `${(n * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`

function rotuloFalta(falta: number): string {
  if (falta === 0) return '—'
  return falta > 0 ? `Falta ${formatarReais(falta)}` : `Passou ${formatarReais(-falta)}`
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

  if (meses === undefined || !resultado) return null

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

  // Linhas agrupadas: as de um mesmo tipo ficam juntas, com um cabeçalho de subtotal.
  const grupos: { tipoId: number | null; nome: string; linhas: LinhaDivisao[] }[] = []
  for (const l of linhas) {
    const ultimo = grupos[grupos.length - 1]
    if (l.grupo && ultimo && ultimo.tipoId === l.grupo.tipoId) ultimo.linhas.push(l)
    else grupos.push({ tipoId: l.grupo?.tipoId ?? null, nome: l.grupo?.nome ?? l.nome, linhas: [l] })
  }

  function linha(l: LinhaDivisao, dentroDeGrupo: boolean) {
    const aportar = sugestao.get(l.chave) ?? 0
    const depois = baseNova > 0 ? (l.valor + aportar) / baseNova : 0
    return (
      <tr key={l.chave} className={dentroDeGrupo ? 'sub-linha' : undefined}>
        <th scope="row">
          <span className="bolinha" style={{ background: l.cor }} aria-hidden="true" />
          {l.nome}
        </th>
        <td className="num">
          {formatarReais(l.valor)}
          <small>{pct(l.percentualAtual)}</small>
        </td>
        <td className="num meta">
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
        </td>
        <td className="num falta">
          {l.metaPontos > 0 || l.valor > 0 ? rotuloFalta(l.falta) : '—'}
        </td>
        {aporte > 0 && (
          <td className="num aportar">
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
  }

  return (
    <>
      <header className="pagina-topo">
        <div>
          <h1>Divisão</h1>
          <p>
            Defina como quer dividir seus investimentos e veja onde aportar para chegar mais
            perto. Papéis dolarizados contam só na categoria “Dolarizado”.
          </p>
        </div>
        <div className="acoes">
          <label className="seletor-mes">
            Mês
            <select value={mesId} onChange={(e) => setMesEscolhido(e.target.value)}>
              {meses.map((m) => (
                <option key={m.id} value={m.id}>
                  {nomeDoMes(m.id)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <section className="painel-grafico resumo-divisao">
        <div>
          <span className="rotulo-resumo">Na divisão</span>
          <strong>{formatarReais(base)}</strong>
        </div>
        <div>
          <span className="rotulo-resumo">Reserva e outros fora da divisão</span>
          <strong>{formatarReais(foraDaDivisao)}</strong>
        </div>
        <div>
          <span className="rotulo-resumo">Caixa das contas (fora)</span>
          <strong>{formatarReais(caixa)}</strong>
        </div>
        <div>
          <span className="rotulo-resumo">Soma das metas</span>
          <strong
            className={
              somaMetaPontos === 10000 ? 'resultado ganho' : somaMetaPontos > 10000 ? 'resultado perda' : ''
            }
          >
            {formatarMeta(somaMetaPontos)}
          </strong>
        </div>
      </section>

      {somaMetaPontos !== 10000 && (
        <p className="aviso-meta" role="status">
          {somaMetaPontos === 0
            ? 'Defina a meta de cada categoria na tabela abaixo. Elas devem somar 100%.'
            : resto > 0
              ? `As metas somam ${formatarMeta(somaMetaPontos)}: faltam ${formatarMeta(resto)} para fechar 100%.`
              : `As metas somam ${formatarMeta(somaMetaPontos)}: passam ${formatarMeta(-resto)} de 100%.`}
        </p>
      )}

      <section className="painel-grafico aporte-painel">
        <label className="aporte-campo">
          <span>Quanto vou aportar</span>
          <CampoDinheiro valor={aporte} rotulo="Valor do aporte" aoSalvar={setAporte} />
        </label>
        {aporte > 0 && (
          <p className="texto-suave">
            {totalAportado > 0
              ? 'Distribuído entre as categorias mais abaixo da meta, sem vender nada.'
              : 'Defina metas (acima de 0%) para o app sugerir onde aportar.'}
          </p>
        )}
      </section>

      <div className="tabela-divisao-rolagem">
        <table className="tabela-divisao">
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
            {grupos.map((g) => {
              if (g.tipoId === null || g.linhas.length === 0) return g.linhas.map((l) => linha(l, false))
              const valor = g.linhas.reduce((s, l) => s + l.valor, 0)
              const meta = g.linhas.reduce((s, l) => s + l.metaPontos, 0)
              return [
                <tr key={`g${g.tipoId}`} className="grupo-linha">
                  <th scope="row">{g.nome}</th>
                  <td className="num">
                    {formatarReais(valor)}
                    <small>{pct(base > 0 ? valor / base : 0)}</small>
                  </td>
                  <td className="num">{meta > 0 ? formatarMeta(meta) : '—'}</td>
                  <td />
                  {aporte > 0 && <td />}
                </tr>,
                ...g.linhas.map((l) => linha(l, true)),
              ]
            })}
          </tbody>
        </table>
      </div>

      <p className="texto-suave rodape-divisao">
        Valores de {nomeDoMes(mesId)}. Reserva de emergência (e qualquer subtipo marcado como “fora
        da divisão”) e o caixa das contas contam no patrimônio, mas não entram aqui.
      </p>
    </>
  )
}
