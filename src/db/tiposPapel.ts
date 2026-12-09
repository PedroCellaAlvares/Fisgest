import { db } from './db'
import type { TipoPapel } from './tipos'
import { validarNomeUnico } from './validacao'

const ROTULO = { entidade: 'tipo', genero: 'o', campo: 'nome' } as const

export async function criarTipoPapel(nome: string, cor: string): Promise<number> {
  const nomeLimpo = await validarNomeUnico(db.tiposPapel, 'nome', nome, ROTULO)
  return db.tiposPapel.add({ nome: nomeLimpo, cor })
}

export function listarTiposPapel(): Promise<TipoPapel[]> {
  return db.tiposPapel.orderBy('nome').toArray()
}

export async function editarTipoPapel(
  id: number,
  dados: Partial<Pick<TipoPapel, 'nome' | 'cor'>>,
): Promise<void> {
  const nome =
    dados.nome !== undefined ? await validarNomeUnico(db.tiposPapel, 'nome', dados.nome, ROTULO, id) : undefined
  await db.tiposPapel.update(id, { ...dados, ...(nome !== undefined && { nome }) })
}

/** Só apaga se nenhum papel usar o tipo. */
export async function apagarTipoPapel(id: number): Promise<void> {
  const emUso = await db.papeis.where('tipoId').equals(id).count()
  if (emUso > 0) {
    throw new Error(`Este tipo tem ${emUso} papel(is). Mova ou apague os papéis antes.`)
  }
  await db.transaction('rw', [db.tiposPapel, db.subtiposPapel, db.metas], async () => {
    const subs = await db.subtiposPapel.where('tipoId').equals(id).primaryKeys()
    await db.subtiposPapel.bulkDelete(subs)
    await db.metas.bulkDelete([`tipo:${id}`, ...subs.map((s) => `sub:${s}`)])
    await db.tiposPapel.delete(id)
  })
}

const TIPOS_PADRAO = [
  { nome: 'Ações', cor: '#5aa9e6' },
  { nome: 'Fundos imobiliários', cor: '#e3b04b' },
  { nome: 'ETFs', cor: '#9b8cf0' },
  { nome: 'Renda fixa', cor: '#5eb88c' },
  { nome: 'Cripto', cor: '#f08a4b' },
]

const CHAVE_PADRAO = 'tipos-papel-padrao-criados'

/**
 * Na primeira abertura, cria alguns tipos sugeridos (o usuário pode editar, apagar e criar os seus).
 * Só roda uma vez: se apagar tudo depois, não volta a criar.
 */
export async function garantirTiposPadrao(): Promise<void> {
  try {
    if (localStorage.getItem(CHAVE_PADRAO)) return
  } catch {
    return
  }
  await db.transaction('rw', db.tiposPapel, async () => {
    if ((await db.tiposPapel.count()) === 0) {
      await db.tiposPapel.bulkAdd(TIPOS_PADRAO)
    }
  })
  try {
    localStorage.setItem(CHAVE_PADRAO, '1')
  } catch {
    /* sem localStorage: só pode se repetir se o banco estiver vazio */
  }
}
