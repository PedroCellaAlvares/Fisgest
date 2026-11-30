import { PALETA } from '../utils/cores'

interface Props {
  valor: string
  aoMudar: (hex: string) => void
}

export default function SeletorCor({ valor, aoMudar }: Props) {
  return (
    <div className="cores" role="radiogroup" aria-label="Cor da categoria">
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
