import { db } from './db'
import type { Categoria } from './tipos'

export async function criarCategoria(nome: string, cor: string): Promise<number> {
  const nomeLimpo = nome.trim()
  if (!nomeLimpo) throw new Error('O nome da categoria não pode ficar vazio.')
  return db.categorias.add({ nome: nomeLimpo, cor })
}

export function listarCategorias(): Promise<Categoria[]> {
  return db.categorias.orderBy('nome').toArray()
}

export async function editarCategoria(
  id: number,
  dados: Partial<Pick<Categoria, 'nome' | 'cor'>>,
): Promise<void> {
  if (dados.nome !== undefined && !dados.nome.trim()) {
    throw new Error('O nome da categoria não pode ficar vazio.')
  }
  await db.categorias.update(id, { ...dados, ...(dados.nome && { nome: dados.nome.trim() }) })
}

/** Só apaga se nenhuma conta usar a categoria. */
export async function apagarCategoria(id: number): Promise<void> {
  const emUso = await db.contas.where('categoriaId').equals(id).count()
  if (emUso > 0) {
    throw new Error(`Esta categoria tem ${emUso} conta(s). Mova ou apague as contas antes.`)
  }
  await db.categorias.delete(id)
}
