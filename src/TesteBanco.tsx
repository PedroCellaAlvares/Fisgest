// TELA TEMPORÁRIA da Fase 1: serve só para provar que o banco grava e lê.
// Pode apagar este arquivo (e o item do menu) quando a Fase 2 começar.
import { useState } from 'react'
import {
  apagarCategoria,
  apagarConta,
  criarCategoria,
  criarConta,
  criarMes,
  definirSaldo,
  useCategorias,
  useContas,
  useMeses,
  useSaldosDoMes,
} from './db'
import { formatarReais, textoParaCentavos } from './utils/dinheiro'

function mesAtual(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export default function TesteBanco() {
  const categorias = useCategorias()
  const contas = useContas()
  const meses = useMeses()
  const mes = mesAtual()
  const saldos = useSaldosDoMes(mes)

  const [nomeCategoria, setNomeCategoria] = useState('')
  const [nomeConta, setNomeConta] = useState('')
  const [categoriaId, setCategoriaId] = useState<number | ''>('')
  const [erro, setErro] = useState('')

  // Executa uma ação do banco e mostra o erro (se houver) na tela.
  async function executar(acao: () => Promise<unknown>) {
    setErro('')
    try {
      await acao()
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <>
      <h2>Teste do banco (Fase 1)</h2>
      <p className="vazio">
        Crie dados, recarregue a página (F5) e confira que eles continuam aqui.
      </p>
      {erro && <p className="erro">{erro}</p>}

      <section className="cartao">
        <h3>Categorias</h3>
        <div className="linha">
          <input
            placeholder="Nome (ex.: Conta corrente)"
            value={nomeCategoria}
            onChange={(e) => setNomeCategoria(e.target.value)}
          />
          <button
            onClick={() =>
              executar(async () => {
                await criarCategoria(nomeCategoria, '#3b82f6')
                setNomeCategoria('')
              })
            }
          >
            Adicionar
          </button>
        </div>
        {categorias?.length === 0 && <p className="vazio">Nenhuma categoria.</p>}
        <ul>
          {categorias?.map((c) => (
            <li key={c.id}>
              {c.nome} <button onClick={() => executar(() => apagarCategoria(c.id))}>apagar</button>
            </li>
          ))}
        </ul>
      </section>

      <section className="cartao">
        <h3>Contas</h3>
        <div className="linha">
          <input
            placeholder="Nome (ex.: Nubank)"
            value={nomeConta}
            onChange={(e) => setNomeConta(e.target.value)}
          />
          <select
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value ? Number(e.target.value) : '')}
          >
            <option value="">Categoria…</option>
            {categorias?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
          <button
            onClick={() =>
              executar(async () => {
                if (categoriaId === '') throw new Error('Escolha uma categoria.')
                await criarConta(nomeConta, categoriaId)
                setNomeConta('')
              })
            }
          >
            Adicionar
          </button>
        </div>
        {contas?.length === 0 && <p className="vazio">Nenhuma conta.</p>}
        <ul>
          {contas?.map((c) => {
            const saldo = saldos?.find((s) => s.contaId === c.id)
            return (
              <li key={c.id}>
                {c.nome} — {saldo ? formatarReais(saldo.valor) : 'sem saldo em ' + mes}{' '}
                <button
                  onClick={() =>
                    executar(async () => {
                      const texto = window.prompt(`Saldo de ${c.nome} em ${mes} (ex.: 1.234,56)`)
                      if (texto === null) return
                      const centavos = textoParaCentavos(texto)
                      if (centavos === null) throw new Error('Valor inválido.')
                      await criarMes(mes).catch(() => undefined) // ignora se o mês já existe
                      await definirSaldo(mes, c.id, centavos)
                    })
                  }
                >
                  definir saldo
                </button>{' '}
                <button onClick={() => executar(() => apagarConta(c.id))}>apagar</button>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="cartao">
        <h3>Meses cadastrados</h3>
        {meses?.length === 0 && <p className="vazio">Nenhum mês ainda.</p>}
        <ul>
          {meses?.map((m) => (
            <li key={m.id}>{m.id}</li>
          ))}
        </ul>
      </section>
    </>
  )
}
