import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, diasDesde, lerUltimoBackup } from '../db'

export const DIAS_PARA_AVISAR = 30

interface Props {
  irParaBackup: () => void
}

/** Faixa discreta no topo: aparece se há dados e o último backup tem 30 dias ou mais (ou nunca houve). */
export default function AvisoBackup({ irParaBackup }: Props) {
  const temDados = useLiveQuery(async () => (await db.meses.count()) > 0, [])
  const [dispensado, setDispensado] = useState(false)
  if (!temDados || dispensado) return null

  const ultimo = lerUltimoBackup()
  const dias = ultimo ? diasDesde(ultimo) : null
  if (dias !== null && dias < DIAS_PARA_AVISAR) return null

  return (
    <div className="aviso-backup" role="status">
      <span>
        {dias === null
          ? 'Você ainda não fez backup dos seus dados.'
          : `Faz ${dias} dias que você não faz backup dos seus dados.`}
      </span>
      <span className="aviso-backup-acoes">
        <button className="btn btn-primario" onClick={irParaBackup}>
          Fazer backup
        </button>
        <button className="btn btn-fantasma" onClick={() => setDispensado(true)}>
          Lembrar depois
        </button>
      </span>
    </div>
  )
}
