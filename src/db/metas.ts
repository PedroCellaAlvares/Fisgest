import { db } from './db'
import type { Meta } from './tipos'

const FORMATO_CHAVE = /^(dolar|tipo:\d+|sub:\d+)$/

export const META_MAXIMA = 10000 // 100,00%

export function listarMetas(): Promise<Meta[]> {
  return db.metas.toArray()
}

/** Define a meta (em centésimos de %). Zero apaga a meta. */
export async function definirMeta(chave: string, pontos: number): Promise<void> {
  if (!FORMATO_CHAVE.test(chave)) throw new Error('Categoria da meta inválida.')
  if (!Number.isInteger(pontos) || pontos < 0 || pontos > META_MAXIMA) {
    throw new Error('A meta deve estar entre 0% e 100%.')
  }
  if (pontos === 0) await db.metas.delete(chave)
  else await db.metas.put({ chave, pontos })
}
