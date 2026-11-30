import { useState } from 'react'
import { apagarConta, criarConta, editarConta, type Categoria, type Conta } from '../db'

interface Props {
  conta?: Conta // se vier, estamos editando
  categorias: Categoria[]
  categoriaInicial?: number
  aoConcluir: () => void
}

export default function FormConta({ conta, categorias, categoriaInicial, aoConcluir }: Props) {
  const [nome, setNome] = useState(conta?.nome ?? '')
  const [categoriaId, setCategoriaId] = useState<number | ''>(
    conta?.categoriaId ?? categoriaInicial ?? categorias[0]?.id ?? '',
  )
  const [erro, setErro] = useState('')
  const [confirmando, setConfirmando] = useState(false)

  async function executar(acao: () => Promise<unknown>) {
    setErro('')
    try {
      await acao()
      aoConcluir()
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
      setConfirmando(false)
    }
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault()
    if (categoriaId === '') {
      setErro('Escolha uma categoria para a conta.')
      return
    }
    executar(() =>
      conta ? editarConta(conta.id, { nome, categoriaId }) : criarConta(nome, categoriaId),
    )
  }

  return (
    <form onSubmit={salvar}>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <div className="campo">
        <label htmlFor="conta-nome">Nome da conta</label>
        <input
          id="conta-nome"
          type="text"
          value={nome}
          placeholder="Ex.: Nubank, Caixa, Carteira"
          onChange={(e) => setNome(e.target.value)}
        />
      </div>

      <div className="campo">
        <label htmlFor="conta-cat">Categoria</label>
        <select
          id="conta-cat"
          value={categoriaId}
          onChange={(e) => setCategoriaId(e.target.value ? Number(e.target.value) : '')}
        >
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </div>

      <div className="form-rodape">
        <button type="submit" className="btn btn-primario">
          Salvar
        </button>
        <button type="button" className="btn" onClick={aoConcluir}>
          Cancelar
        </button>
        {conta && <span className="espaco" />}
        {conta && (
          <button
            type="button"
            className="btn"
            onClick={() => executar(() => editarConta(conta.id, { arquivada: !conta.arquivada }))}
          >
            {conta.arquivada ? 'Reativar' : 'Arquivar'}
          </button>
        )}
        {conta &&
          (confirmando ? (
            <button
              type="button"
              className="btn btn-perigo"
              onClick={() => executar(() => apagarConta(conta.id))}
            >
              Confirmar: apagar conta
            </button>
          ) : (
            <button type="button" className="btn btn-perigo" onClick={() => setConfirmando(true)}>
              Apagar
            </button>
          ))}
      </div>
      {conta && (
        <p className="dica">
          Arquivar tira a conta dos meses novos e mantém o histórico dos meses antigos.
        </p>
      )}
    </form>
  )
}
