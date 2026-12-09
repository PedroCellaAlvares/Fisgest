import { useState } from 'react'
import {
  apagarSubtipo,
  criarSubtipo,
  editarSubtipo,
  useSubtipos,
  type SubtipoPapel,
} from '../db'

interface Props {
  tipoId: number
}

/** Lista e edição dos subtipos de um tipo (ex.: Pré-fixado, IPCA+, Reserva de emergência). */
export default function SubtiposDoTipo({ tipoId }: Props) {
  const todos = useSubtipos()
  const subtipos = (todos ?? []).filter((s) => s.tipoId === tipoId)
  const [editando, setEditando] = useState<SubtipoPapel | 'novo' | null>(null)
  const [nome, setNome] = useState('')
  const [fora, setFora] = useState(false)
  const [erro, setErro] = useState('')

  function abrir(alvo: SubtipoPapel | 'novo') {
    setEditando(alvo)
    setNome(alvo === 'novo' ? '' : alvo.nome)
    setFora(alvo === 'novo' ? false : alvo.foraDaDivisao)
    setErro('')
  }

  async function executar(acao: () => Promise<unknown>) {
    setErro('')
    try {
      await acao()
      setEditando(null)
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    }
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault()
    e.stopPropagation()
    executar(() =>
      editando === 'novo'
        ? criarSubtipo(nome, tipoId, fora)
        : editando
          ? editarSubtipo(editando.id, { nome, foraDaDivisao: fora })
          : Promise.resolve(),
    )
  }

  return (
    <section className="subtipos" aria-label="Subtipos">
      <h3>Subtipos</h3>
      <p className="dica">
        Dividem este tipo em partes para a divisão desejada (ex.: Pré-fixado, IPCA+). Um subtipo
        marcado como “fora da divisão” conta no patrimônio, mas não entra na divisão nem no aporte.
      </p>

      {subtipos.length === 0 && editando === null && (
        <p className="secao-vazia">Nenhum subtipo ainda.</p>
      )}

      <ul className="lista-subtipos">
        {subtipos.map((s) => (
          <li key={s.id}>
            <span className="nome">{s.nome}</span>
            {s.foraDaDivisao && <span className="selo">Fora da divisão</span>}
            <button type="button" className="btn btn-fantasma" onClick={() => abrir(s)}>
              Editar
            </button>
          </li>
        ))}
      </ul>

      {editando !== null ? (
        <form className="form-subtipo" onSubmit={salvar}>
          {erro && (
            <p className="erro" role="alert">
              {erro}
            </p>
          )}
          <div className="campo">
            <label htmlFor="subtipo-nome">
              {editando === 'novo' ? 'Nome do novo subtipo' : 'Nome do subtipo'}
            </label>
            <input
              id="subtipo-nome"
              type="text"
              value={nome}
              placeholder="Ex.: Debêntures"
              onChange={(e) => setNome(e.target.value)}
              autoFocus
            />
          </div>
          <label className="opcao-simples">
            <input
              type="checkbox"
              id="subtipo-fora"
              checked={fora}
              onChange={(e) => setFora(e.target.checked)}
            />
            Fora da divisão (ex.: reserva de emergência)
          </label>
          <div className="form-rodape">
            <button type="submit" className="btn btn-primario">
              Salvar subtipo
            </button>
            <button type="button" className="btn" onClick={() => setEditando(null)}>
              Cancelar
            </button>
            {editando !== 'novo' && <span className="espaco" />}
            {editando !== 'novo' && (
              <button
                type="button"
                className="btn btn-perigo"
                onClick={() => executar(() => apagarSubtipo((editando as SubtipoPapel).id))}
              >
                Apagar subtipo
              </button>
            )}
          </div>
        </form>
      ) : (
        <button type="button" className="btn" onClick={() => abrir('novo')}>
          + Novo subtipo
        </button>
      )}
    </section>
  )
}
