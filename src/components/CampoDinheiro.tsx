import { useState } from 'react'
import { centavosParaTexto, textoParaCentavos } from '../utils/dinheiro'

interface Props {
  valor: number // centavos
  rotulo: string // lido por leitores de tela, ex.: "Saldo de Nubank"
  aoSalvar: (centavos: number) => void
}

/**
 * Campo de valor em reais. Grava ao sair do campo (Tab, clique fora) ou ao apertar Enter.
 * O componente que o usa deve trocar a `key` quando o valor mudar, para o texto se atualizar.
 */
export default function CampoDinheiro({ valor, rotulo, aoSalvar }: Props) {
  const [texto, setTexto] = useState(centavosParaTexto(valor))
  const [invalido, setInvalido] = useState(false)

  function confirmar() {
    // Campo vazio vale zero.
    const centavos = texto.trim() === '' ? 0 : textoParaCentavos(texto)
    if (centavos === null) {
      setInvalido(true)
      return
    }
    setInvalido(false)
    setTexto(centavosParaTexto(centavos))
    if (centavos !== valor) aoSalvar(centavos)
  }

  return (
    <label className={'campo-dinheiro' + (invalido ? ' invalido' : '')}>
      <span className="prefixo" aria-hidden="true">
        R$
      </span>
      <input
        type="text"
        inputMode="decimal"
        aria-label={rotulo}
        aria-invalid={invalido}
        placeholder="0,00"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={confirmar}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
    </label>
  )
}
