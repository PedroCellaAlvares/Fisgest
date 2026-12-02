import { useState } from 'react'
import Contas from './paginas/Contas'
import Investimentos from './paginas/Investimentos'
import Meses from './paginas/Meses'

// Telas do menu lateral. As que ainda não existem mostram um aviso.
const TELAS = [
  { nome: 'Meses', fase: 3 },
  { nome: 'Contas', fase: 2 },
  { nome: 'Investimentos', fase: 4 },
  { nome: 'Evolução', fase: 6 },
] as const
type Nome = (typeof TELAS)[number]['nome']

function App() {
  const [tela, setTela] = useState<Nome>('Meses')
  const atual = TELAS.find((t) => t.nome === tela)!

  return (
    <div className="app">
      <nav className="menu" aria-label="Menu principal">
        <div className="marca">
          <i aria-hidden="true" />
          Patrimônio
        </div>
        {TELAS.map((t) => (
          <button
            key={t.nome}
            className={'menu-item' + (t.nome === tela ? ' ativo' : '')}
            aria-current={t.nome === tela ? 'page' : undefined}
            onClick={() => setTela(t.nome)}
          >
            {t.nome}
          </button>
        ))}
      </nav>
      <main className="conteudo">
        {tela === 'Meses' ? (
          <Meses />
        ) : tela === 'Contas' ? (
          <Contas />
        ) : tela === 'Investimentos' ? (
          <Investimentos />
        ) : (
          <div className="vazio-grande">
            <h2>{atual.nome}</h2>
            <p>Esta tela chega na Fase {atual.fase} do plano.</p>
          </div>
        )}
      </main>
    </div>
  )
}

export default App
