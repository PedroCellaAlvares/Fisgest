import { db } from './db'
import type { Categoria } from './tipos'
import { validarNomeUnico } from './validacao'

const ROTULO = { entidade: 'categoria', genero: 'a', campo: 'nome' } as const

export async function criarCategoria(nome: string, cor: string): Promise<number> {
  const nomeLimpo = await validarNomeUnico(db.categorias, 'nome', nome, ROTULO)
  return db.categorias.add({ nome: nomeLimpo, cor })
}

export function listarCategorias(): Promise<Categoria[]> {
  return db.categorias.orderBy('nome').toArray()
}

export async function editarCategoria(
  id: number,
  dados: Partial<Pick<Categoria, 'nome' | 'cor'>>,
): Promise<void> {
  const nome =
    dados.nome !== undefined ? await validarNomeUnico(db.categorias, 'nome', dados.nome, ROTULO, id) : undefined
  await db.categorias.update(id, { ...dados, ...(nome !== undefined && { nome }) })
}

/** Só apaga se nenhuma conta usar a categoria. */
export async function apagarCategoria(id: number): Promise<void> {
  const emUso = await db.contas.where('categoriaId').equals(id).count()
  if (emUso > 0) {
    throw new Error(`Esta categoria tem ${emUso} conta(s). Mova ou apague as contas antes.`)
  }
  await db.categorias.delete(id)
}

const CATEGORIAS_PADRAO = [
  { nome: 'Conta corrente', cor: '#5aa9e6' },
  { nome: 'Poupança', cor: '#5eb88c' },
  { nome: 'Carteira', cor: '#e3b04b' },
  { nome: 'Corretora', cor: '#9b8cf0' },
]

const CHAVE_PADRAO = 'categorias-padrao-criadas'

/**
 * Na primeira abertura, cria algumas categorias sugeridas.
 * Só roda uma vez: se o usuário apagar tudo depois, não volta a criar.
 */
export async function garantirCategoriasPadrao(): Promise<void> {
  try {
    if (localStorage.getItem(CHAVE_PADRAO)) return
  } catch {
    return
  }
  await db.transaction('rw', db.categorias, async () => {
    if ((await db.categorias.count()) === 0) {
      await db.categorias.bulkAdd(CATEGORIAS_PADRAO as Categoria[])
    }
  })
  try {
    localStorage.setItem(CHAVE_PADRAO, '1')
  } catch {
    /* sem localStorage: só pode se repetir se o banco estiver vazio */
  }
}
