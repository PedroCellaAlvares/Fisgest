import { useEffect, useState } from 'react'
import {
  garantirCategoriasPadrao,
  useCategorias,
  useContas,
  type Categoria,
  type Conta,
} from '../db'
import Gaveta from '../components/Gaveta'
import FormCategoria from './FormCategoria'
import FormConta from './FormConta'

type Painel =
  | { tipo: 'categoria'; categoria?: Categoria }
  | { tipo: 'conta'; conta?: Conta; categoriaId?: number }
  | null

export default function Contas() {
  const [mostrarArquivadas, setMostrarArquivadas] = useState(false)
  const [painel, setPainel] = useState<Painel>(null)
  const categorias = useCategorias()
  const contas = useContas(mostrarArquivadas)

  useEffect(() => {
    garantirCategoriasPadrao()
  }, [])

  const fechar = () => setPainel(null)
  const semCategorias = categorias?.length === 0

  return (
    <>
      <header className="pagina-topo">
        <div>
          <h1>Contas</h1>
          <p>
            Cadastre onde o seu dinheiro fica guardado. Os saldos entram mês a mês, na tela de
            Meses.
          </p>
        </div>
        <div className="acoes">
          <button className="btn" onClick={() => setPainel({ tipo: 'categoria' })}>
            Nova categoria
          </button>
          <button
            className="btn btn-primario"
            disabled={semCategorias}
            title={semCategorias ? 'Crie uma categoria primeiro' : undefined}
            onClick={() => setPainel({ tipo: 'conta' })}
          >
            Nova conta
          </button>
        </div>
      </header>

      {semCategorias && (
        <div className="vazio-grande">
          <h2>Comece por uma categoria</h2>
          <p>
            Categorias agrupam as contas, como “Conta corrente” ou “Poupança”. Depois é só
            adicionar as contas dentro delas.
          </p>
          <button className="btn btn-primario" onClick={() => setPainel({ tipo: 'categoria' })}>
            Criar categoria
          </button>
        </div>
      )}

      {categorias?.map((cat) => {
        const doGrupo = (contas ?? [])
          .filter((c) => c.categoriaId === cat.id)
          .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        return (
          <section key={cat.id} className="secao" style={{ ['--cor' as string]: cat.cor }}>
            <div className="secao-topo">
              <h2>{cat.nome}</h2>
              <span className="contagem">
                {doGrupo.length} {doGrupo.length === 1 ? 'conta' : 'contas'}
              </span>
              <button
                className="btn btn-fantasma"
                onClick={() => setPainel({ tipo: 'categoria', categoria: cat })}
              >
                Editar categoria
              </button>
            </div>

            {doGrupo.length === 0 ? (
              <p className="secao-vazia">Nenhuma conta aqui ainda.</p>
            ) : (
              <ul className="lista-contas">
                {doGrupo.map((conta) => (
                  <li key={conta.id} className={'conta-linha' + (conta.arquivada ? ' arquivada' : '')}>
                    <span className="nome">{conta.nome}</span>
                    {conta.arquivada && <span className="selo">Arquivada</span>}
                    <button
                      className="btn btn-fantasma"
                      onClick={() => setPainel({ tipo: 'conta', conta })}
                    >
                      Editar
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="secao-rodape">
              <button
                className="btn btn-fantasma"
                onClick={() => setPainel({ tipo: 'conta', categoriaId: cat.id })}
              >
                + Adicionar conta
              </button>
            </div>
          </section>
        )
      })}

      {!semCategorias && (
        <label className="opcao-arquivadas">
          <input
            type="checkbox"
            checked={mostrarArquivadas}
            onChange={(e) => setMostrarArquivadas(e.target.checked)}
          />
          Mostrar contas arquivadas
        </label>
      )}

      {painel?.tipo === 'categoria' && (
        <Gaveta titulo={painel.categoria ? 'Editar categoria' : 'Nova categoria'} aoFechar={fechar}>
          <FormCategoria
            key={painel.categoria?.id ?? 'nova'}
            categoria={painel.categoria}
            aoConcluir={fechar}
          />
        </Gaveta>
      )}

      {painel?.tipo === 'conta' && categorias && (
        <Gaveta titulo={painel.conta ? 'Editar conta' : 'Nova conta'} aoFechar={fechar}>
          <FormConta
            key={painel.conta?.id ?? 'nova'}
            conta={painel.conta}
            categorias={categorias}
            categoriaInicial={painel.categoriaId}
            aoConcluir={fechar}
          />
        </Gaveta>
      )}
    </>
  )
}
