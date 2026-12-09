import { db } from './db'
import type { ModoValor, Papel } from './tipos'
import { validarNomeUnico } from './validacao'

const ROTULO = { entidade: 'papel', genero: 'o', campo: 'código' } as const

export async function criarPapel(
  codigo: string,
  tipoId: number,
  modoValor: ModoValor,
  contaId: number,
  extras: { subtipoId?: number; dolarizado?: boolean } = {},
): Promise<number> {
  const codigoLimpo = await validarNomeUnico(db.papeis, 'codigo', codigo, ROTULO)
  if (!(await db.tiposPapel.get(tipoId))) throw new Error('Tipo não encontrado.')
  if (!(await db.contas.get(contaId))) throw new Error('Escolha a conta onde este papel está.')
  await validarSubtipo(extras.subtipoId, tipoId)
  return db.papeis.add({
    codigo: codigoLimpo,
    tipoId,
    modoValor,
    contaId,
    arquivado: false,
    ...(extras.subtipoId !== undefined && { subtipoId: extras.subtipoId }),
    ...(extras.dolarizado && { dolarizado: true }),
  })
}

/** O subtipo precisa existir e pertencer ao tipo do papel. */
async function validarSubtipo(subtipoId: number | undefined, tipoId: number): Promise<void> {
  if (subtipoId === undefined) return
  const sub = await db.subtiposPapel.get(subtipoId)
  if (!sub) throw new Error('Subtipo não encontrado.')
  if (sub.tipoId !== tipoId) throw new Error('Este subtipo pertence a outro tipo.')
}

/** Por padrão só traz os papéis ativos. */
export async function listarPapeis(incluirArquivados = false): Promise<Papel[]> {
  const todos = await db.papeis.orderBy('codigo').toArray()
  return incluirArquivados ? todos : todos.filter((p) => !p.arquivado)
}

export async function editarPapel(
  id: number,
  dados: Partial<
    Pick<Papel, 'codigo' | 'tipoId' | 'modoValor' | 'contaId' | 'arquivado' | 'subtipoId' | 'dolarizado'>
  >,
): Promise<void> {
  const codigo =
    dados.codigo !== undefined ? await validarNomeUnico(db.papeis, 'codigo', dados.codigo, ROTULO, id) : undefined
  if (dados.contaId !== undefined && !(await db.contas.get(dados.contaId))) {
    throw new Error('Escolha a conta onde este papel está.')
  }
  const atual = await db.papeis.get(id)
  if (!atual) throw new Error('Papel não encontrado.')
  const tipoFinal = dados.tipoId ?? atual.tipoId
  // Se o tipo mudou e o subtipo não foi informado, o subtipo antigo deixa de valer.
  const subtipoFinal =
    'subtipoId' in dados ? dados.subtipoId : tipoFinal !== atual.tipoId ? undefined : atual.subtipoId
  await validarSubtipo(subtipoFinal, tipoFinal)
  await db.papeis.update(id, {
    subtipoId: subtipoFinal, ...dados, ...(codigo !== undefined && { codigo }) })
}

export function arquivarPapel(id: number) {
  return editarPapel(id, { arquivado: true })
}

export function desarquivarPapel(id: number) {
  return editarPapel(id, { arquivado: false })
}

/** Só apaga de vez se o papel nunca teve posição em nenhum mês; senão, arquive. */
export async function apagarPapel(id: number): Promise<void> {
  const usos = await db.posicoesPapel.where('papelId').equals(id).count()
  if (usos > 0) {
    throw new Error(`Este papel tem posição em ${usos} mês(es). Arquive-o para manter o histórico.`)
  }
  await db.papeis.delete(id)
}
