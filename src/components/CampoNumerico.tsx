import { useState } from 'react'

interface Props {
  valor: number
  rotulo: string // lido por leitores de tela, ex.: "Quantidade de PETR4"
  prefixo?: string // ex.: "R$"
  sufixo?: string // ex.: "%"
  estreito?: boolean
  placeholder?: string
  vazioSeZero?: boolean // mostra o campo vazio quando o valor é 0 (para campos opcionais)
  formatar: (n: number) => string
  ler: (texto: string) => number | null // devolve null se o texto for inválido
  aoSalvar: (n: number) => void
}

/**
 * Campo numérico que grava ao sair do campo (Tab, clique fora) ou ao apertar Enter.
 * Quem usa deve trocar a `key` quando o valor mudar, para o texto se atualizar.
 */
export default function CampoNumerico({
  valor,
  rotulo,
  prefixo,
  sufixo,
  estreito,
  placeholder = '0',
  vazioSeZero,
  formatar,
  ler,
  aoSalvar,
}: Props) {
  const textoDe = (n: number) => (vazioSeZero && n === 0 ? '' : formatar(n))
  const [texto, setTexto] = useState(textoDe(valor))
  const [invalido, setInvalido] = useState(false)

  function confirmar() {
    // Campo vazio vale zero.
    const n = texto.trim() === '' ? 0 : ler(texto)
    if (n === null) {
      setInvalido(true)
      return
    }
    setInvalido(false)
    setTexto(textoDe(n))
    if (n !== valor) aoSalvar(n)
  }

  return (
    <label
      className={'campo-dinheiro' + (estreito ? ' estreito' : '') + (invalido ? ' invalido' : '')}
    >
      {prefixo && (
        <span className="prefixo" aria-hidden="true">
          {prefixo}
        </span>
      )}
      <input
        type="text"
        inputMode="decimal"
        aria-label={rotulo}
        aria-invalid={invalido}
        placeholder={placeholder}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={confirmar}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
      {sufixo && (
        <span className="prefixo sufixo" aria-hidden="true">
          {sufixo}
        </span>
      )}
    </label>
  )
}
