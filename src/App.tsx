import { useState } from 'react'
import AvisoBackup from './components/AvisoBackup'
import Backup from './paginas/Backup'
import Contas from './paginas/Contas'
import Divisao from './paginas/Divisao'
import Evolucao from './paginas/Evolucao'
import Investimentos from './paginas/Investimentos'
import Meses from './paginas/Meses'

// Telas do menu (lateral no computador, barra inferior no celular).
const TELAS = ['Meses', 'Contas', 'Investimentos', 'Evolução', 'Divisão', 'Backup'] as const
type Nome = (typeof TELAS)[number]

// Rótulo curto para caber seis itens na barra inferior de 360 px.
const ROTULO_CURTO: Partial<Record<Nome, string>> = { Investimentos: 'Invest.' }

// Ícones simples (24x24, só traço) usados na barra inferior.
const ICONES: Record<Nome, string> = {
  Meses: 'M4 6h16M4 12h16M4 18h10',
  Contas: 'M3 8h18v11H3zM3 8l2-4h14l2 4M8 13h8',
  Investimentos: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  Evolução: 'M3 17l6-6 4 4 8-9M15 6h6v6',
  Divisão: 'M12 3v9h9A9 9 0 1 1 12 3zM15 3.5A9 9 0 0 1 20.5 9H15z',
  Backup: 'M12 4v11M7 10l5 5 5-5M5 20h14',
}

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
            aria-label={t}
            aria-current={t === tela ? 'page' : undefined}
            onClick={() => setTela(t)}
          >
            <svg
              className="menu-icone"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={ICONES[t]} />
            </svg>
            <span className="menu-rotulo" aria-hidden="true">
              <span className={ROTULO_CURTO[t] ? 'so-computador' : undefined}>{t}</span>
              {ROTULO_CURTO[t] && <span className="so-celular">{ROTULO_CURTO[t]}</span>}
            </span>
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
