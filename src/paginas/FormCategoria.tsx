import { useState } from 'react'
import { apagarCategoria, criarCategoria, editarCategoria, type Categoria } from '../db'
import SeletorCor from '../components/SeletorCor'
import { PALETA } from '../utils/cores'

interface Props {
  categoria?: Categoria // se vier, estamos editando
  aoConcluir: () => void
}

export default function FormCategoria({ categoria, aoConcluir }: Props) {
  const [nome, setNome] = useState(categoria?.nome ?? '')
  const [cor, setCor] = useState<string>(categoria?.cor ?? PALETA[2].hex)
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
    executar(() =>
      categoria ? editarCategoria(categoria.id, { nome, cor }) : criarCategoria(nome, cor),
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
        <label htmlFor="cat-nome">Nome da categoria</label>
        <input
          id="cat-nome"
          type="text"
          value={nome}
          placeholder="Ex.: Conta corrente"
          onChange={(e) => setNome(e.target.value)}
        />
      </div>

      <div className="campo">
        <span className="rotulo">Cor</span>
        <SeletorCor valor={cor} aoMudar={setCor} />
        <p className="dica">A cor identifica a categoria na lista e, mais tarde, nos gráficos.</p>
      </div>

      <div className="form-rodape">
        <button type="submit" className="btn btn-primario">
          Salvar
        </button>
        <button type="button" className="btn" onClick={aoConcluir}>
          Cancelar
        </button>
        {categoria && <span className="espaco" />}
        {categoria &&
          (confirmando ? (
            <button
              type="button"
              className="btn btn-perigo"
              onClick={() => executar(() => apagarCategoria(categoria.id))}
            >
              Confirmar: apagar categoria
            </button>
          ) : (
            <button type="button" className="btn btn-perigo" onClick={() => setConfirmando(true)}>
              Apagar
            </button>
          ))}
      </div>
    </form>
  )
}
