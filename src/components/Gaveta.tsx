import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  titulo: string
  aoFechar: () => void
  children: ReactNode
}

/** Painel que desliza pela direita. Fecha com Esc, com o X ou clicando fora. */
export default function Gaveta({ titulo, aoFechar, children }: Props) {
  const corpo = useRef<HTMLDivElement>(null)
  // Guarda a função mais recente sem refazer o efeito a cada renderização.
  const fechar = useRef(aoFechar)
  useEffect(() => {
    fechar.current = aoFechar
  })

  useEffect(() => {
    const aoApertar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar.current()
    }
    window.addEventListener('keydown', aoApertar)
    corpo.current?.querySelector<HTMLElement>('input, select, button')?.focus()
    return () => window.removeEventListener('keydown', aoApertar)
  }, [])

  return (
    <div
      className="gaveta-fundo"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) aoFechar()
      }}
    >
      <aside className="gaveta" role="dialog" aria-modal="true" aria-label={titulo}>
        <header className="gaveta-topo">
          <h2>{titulo}</h2>
          <button className="btn btn-fantasma" onClick={aoFechar} aria-label="Fechar">
            ✕
          </button>
        </header>
        <div className="gaveta-corpo" ref={corpo}>
          {children}
        </div>
      </aside>
    </div>
  )
}
