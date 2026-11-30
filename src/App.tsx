import { useState } from 'react'
import TesteBanco from './TesteBanco'

// Telas do menu lateral. As reais entram nas próximas fases.
const TELAS = ['Meses', 'Contas', 'Investimentos', 'Evolução', 'Teste do banco'] as const
type Tela = (typeof TELAS)[number]

function App() {
  const [tela, setTela] = useState<Tela>('Teste do banco')

  return (
    <div className="app">
      <nav className="menu">
        <h1>Painel de Patrimônio</h1>
        {TELAS.map((t) => (
          <button key={t} className={t === tela ? 'ativo' : ''} onClick={() => setTela(t)}>
            {t}
          </button>
        ))}
      </nav>
      <main className="conteudo">
        {tela === 'Teste do banco' ? (
          <TesteBanco />
        ) : (
          <p className="vazio">A tela “{tela}” será construída numa próxima fase.</p>
        )}
      </main>
    </div>
  )
}

export default App
