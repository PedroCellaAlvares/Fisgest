import { db } from './db'
import type { Meta } from './tipos'

const FORMATO_CHAVE = /^(dolar|tipo:\d+|sub:\d+)$/

export const META_MAXIMA = 10000 // 100,00%

export function listarMetas(): Promise<Meta[]> {
  return db.metas.toArray()
}

/**
 * Põe a categoria na divisão desejada com a meta em centésimos de %.
 * Zero é válido: a categoria fica na lista, ainda sem porcentagem.
 */
export async function definirMeta(chave: string, pontos: number): Promise<void> {
  if (!FORMATO_CHAVE.test(chave)) throw new Error('Categoria da meta inválida.')
  if (!Number.isInteger(pontos) || pontos < 0 || pontos > META_MAXIMA) {
    throw new Error('A meta deve estar entre 0% e 100%.')
  }
  await db.metas.put({ chave, pontos })
}

/** Tira a categoria da divisão desejada. */
export async function removerMeta(chave: string): Promise<void> {
  await db.metas.delete(chave)
}
