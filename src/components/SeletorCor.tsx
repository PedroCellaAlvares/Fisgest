import { PALETA } from '../utils/cores'

interface Props {
  valor: string
  aoMudar: (hex: string) => void
  rotulo?: string
}

export default function SeletorCor({ valor, aoMudar, rotulo = 'Cor' }: Props) {
  return (
    <div className="cores" role="radiogroup" aria-label={rotulo}>
      {PALETA.map((c) => (
        <button
          key={c.hex}
          type="button"
          role="radio"
          aria-checked={valor === c.hex}
          aria-label={c.nome}
          title={c.nome}
          className="cor"
          style={{ ['--cor' as string]: c.hex }}
          onClick={() => aoMudar(c.hex)}
        />
      ))}
    </div>
  )
}
