import { useState } from 'react'
import AvisoBackup from './components/AvisoBackup'
import Backup from './paginas/Backup'
import Contas from './paginas/Contas'
import Divisao from './paginas/Divisao'
import Evolucao from './paginas/Evolucao'
import Investimentos from './paginas/Investimentos'
import Meses from './paginas/Meses'

// Telas do menu lateral.
const TELAS = ['Meses', 'Contas', 'Investimentos', 'Evolução', 'Divisão', 'Backup'] as const
type Nome = (typeof TELAS)[number]

function App() {
  const [tela, setTela] = useState<Nome>('Meses')

  return (
    <div className="app">
      <nav className="menu" aria-label="Menu principal">
        <div className="marca">
          <i aria-hidden="true" />
          Patrimônio
        </div>
        {TELAS.map((t) => (
          <button
            key={t}
            className={'menu-item' + (t === tela ? ' ativo' : '')}
            aria-current={t === tela ? 'page' : undefined}
            onClick={() => setTela(t)}
          >
            {t}
          </button>
        ))}
      </nav>
      <main className="conteudo">
        <AvisoBackup irParaBackup={() => setTela('Backup')} />
        {tela === 'Meses' ? (
          <Meses />
        ) : tela === 'Contas' ? (
          <Contas />
        ) : tela === 'Investimentos' ? (
          <Investimentos />
        ) : tela === 'Evolução' ? (
          <Evolucao />
        ) : tela === 'Divisão' ? (
          <Divisao />
        ) : (
          <Backup />
        )}
      </main>
    </div>
  )
}

export default App
