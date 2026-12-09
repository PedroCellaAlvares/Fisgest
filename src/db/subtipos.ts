import { db } from './db'
import type { SubtipoPapel } from './tipos'
import { validarNomeUnico } from './validacao'

const ROTULO = { entidade: 'subtipo', genero: 'o', campo: 'nome' } as const

export async function criarSubtipo(
  nome: string,
  tipoId: number,
  foraDaDivisao = false,
): Promise<number> {
  if (!(await db.tiposPapel.get(tipoId))) throw new Error('Tipo não encontrado.')
  const nomeLimpo = await validarNomeUnico(
    db.subtiposPapel,
    'nome',
    nome,
    ROTULO,
    undefined,
    (s) => s.tipoId === tipoId,
  )
  return db.subtiposPapel.add({ nome: nomeLimpo, tipoId, foraDaDivisao })
}

export function listarSubtipos(): Promise<SubtipoPapel[]> {
  return db.subtiposPapel.orderBy('id').toArray()
}

export async function editarSubtipo(
  id: number,
  dados: Partial<Pick<SubtipoPapel, 'nome' | 'foraDaDivisao'>>,
): Promise<void> {
  const atual = await db.subtiposPapel.get(id)
  if (!atual) throw new Error('Subtipo não encontrado.')
  const nome =
    dados.nome !== undefined
      ? await validarNomeUnico(db.subtiposPapel, 'nome', dados.nome, ROTULO, id, (s) => s.tipoId === atual.tipoId)
      : undefined
  await db.transaction('rw', [db.subtiposPapel, db.metas], async () => {
    await db.subtiposPapel.update(id, {
      ...(nome !== undefined && { nome }),
      ...(dados.foraDaDivisao !== undefined && { foraDaDivisao: dados.foraDaDivisao }),
    })
    // Fora da divisão não tem meta.
    if (dados.foraDaDivisao) await db.metas.delete(`sub:${id}`)
  })
}

/** Só apaga se nenhum papel usar o subtipo. */
export async function apagarSubtipo(id: number): Promise<void> {
  const emUso = (await db.papeis.toArray()).filter((p) => p.subtipoId === id).length
  if (emUso > 0) {
    throw new Error(`Este subtipo tem ${emUso} papel(is). Mude o subtipo dos papéis antes.`)
  }
  await db.transaction('rw', [db.subtiposPapel, db.metas], async () => {
    await db.subtiposPapel.delete(id)
    await db.metas.delete(`sub:${id}`)
  })
}

const SUBTIPOS_RENDA_FIXA: { nome: string; foraDaDivisao: boolean }[] = [
  { nome: 'Pré-fixado', foraDaDivisao: false },
  { nome: 'Pós-fixado', foraDaDivisao: false },
  { nome: 'LCI e LCA', foraDaDivisao: false },
  { nome: 'CRI e CRA', foraDaDivisao: false },
  { nome: 'IPCA+', foraDaDivisao: false },
  { nome: 'Selic', foraDaDivisao: false },
  { nome: 'Reserva de emergência', foraDaDivisao: true },
]

const CHAVE_PADRAO = 'subtipos-renda-fixa-criados'

/**
 * Cria os subtipos sugeridos dentro do tipo "Renda fixa" (se ele existir e ainda não tiver subtipos).
 * Só marca como feito quando o tipo existe, então roda de novo depois que ele for criado.
 */
export async function garantirSubtiposPadrao(): Promise<void> {
  try {
    if (localStorage.getItem(CHAVE_PADRAO)) return
  } catch {
    return
  }
  const criou = await db.transaction('rw', [db.tiposPapel, db.subtiposPapel], async () => {
    const base = (t: string) =>
      t.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
    const tipo = (await db.tiposPapel.toArray()).find((t) => base(t.nome) === 'renda fixa')
    if (!tipo) return false
    if ((await db.subtiposPapel.where('tipoId').equals(tipo.id).count()) === 0) {
      await db.subtiposPapel.bulkAdd(
        SUBTIPOS_RENDA_FIXA.map((s) => ({ ...s, tipoId: tipo.id })) as SubtipoPapel[],
      )
    }
    return true
  })
  if (!criou) return
  try {
    localStorage.setItem(CHAVE_PADRAO, '1')
  } catch {
    /* sem localStorage: só cria se o tipo ainda não tiver subtipos */
  }
}
