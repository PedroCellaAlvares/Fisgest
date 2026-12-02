import { useState } from 'react'
import { criarMesComCopia } from '../db'
import { NOMES_MES, montarMes, nomeDoMes } from '../utils/meses'

const ANO_ATUAL = new Date().getFullYear()

interface Props {
  sugestao: string // "AAAA-MM"
  mesesExistentes: string[]
  aoCriar: (id: string) => void
  aoCancelar: () => void
}

export default function FormNovoMes({ sugestao, mesesExistentes, aoCriar, aoCancelar }: Props) {
  const [ano, setAno] = useState(Number(sugestao.slice(0, 4)))
  const [mes, setMes] = useState(Number(sugestao.slice(5)))
  const [erro, setErro] = useState('')

  const id = montarMes(ano, mes)
  const jaExiste = mesesExistentes.includes(id)
  const anterior = mesesExistentes.filter((m) => m < id).sort().at(-1)

  const anos: number[] = []
  for (let a = Math.min(ANO_ATUAL - 6, ano); a <= Math.max(ANO_ATUAL + 1, ano); a++) anos.push(a)

  async function criar(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    try {
      await criarMesComCopia(id)
      aoCriar(id)
    } catch (err) {
      setErro(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <form onSubmit={criar}>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <div className="par-campos">
        <div className="campo">
          <label htmlFor="novo-mes">Mês</label>
          <select id="novo-mes" value={mes} onChange={(e) => setMes(Number(e.target.value))}>
            {NOMES_MES.map((nome, i) => (
              <option key={nome} value={i + 1}>
                {nome}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="novo-ano">Ano</label>
          <select id="novo-ano" value={ano} onChange={(e) => setAno(Number(e.target.value))}>
            {anos.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      {jaExiste ? (
        <p className="erro" role="status">
          {nomeDoMes(id)} já existe. Escolha outro mês.
        </p>
      ) : (
        <p className="dica">
          {anterior
            ? `As contas, os investimentos e os valores de ${nomeDoMes(anterior)} serão copiados como ponto de partida. Itens arquivados ficam de fora.`
            : 'Este será o primeiro mês: todas as contas e investimentos ativos entram zerados para você preencher.'}
        </p>
      )}

      <div className="form-rodape">
        <button type="submit" className="btn btn-primario" disabled={jaExiste}>
          Criar mês
        </button>
        <button type="button" className="btn" onClick={aoCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
