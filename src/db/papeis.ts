import { db } from './db'
import type { ModoValor, Papel } from './tipos'
import { validarNomeUnico } from './validacao'

const ROTULO = { entidade: 'papel', genero: 'o', campo: 'código' } as const

export async function criarPapel(
  codigo: string,
  tipoId: number,
  modoValor: ModoValor,
  contaId: number,
): Promise<number> {
  const codigoLimpo = await validarNomeUnico(db.papeis, 'codigo', codigo, ROTULO)
  if (!(await db.tiposPapel.get(tipoId))) throw new Error('Tipo não encontrado.')
  if (!(await db.contas.get(contaId))) throw new Error('Escolha a conta onde este papel está.')
  return db.papeis.add({ codigo: codigoLimpo, tipoId, modoValor, contaId, arquivado: false })
}

/** Por padrão só traz os papéis ativos. */
export async function listarPapeis(incluirArquivados = false): Promise<Papel[]> {
  const todos = await db.papeis.orderBy('codigo').toArray()
  return incluirArquivados ? todos : todos.filter((p) => !p.arquivado)
}

export async function editarPapel(
  id: number,
  dados: Partial<Pick<Papel, 'codigo' | 'tipoId' | 'modoValor' | 'contaId' | 'arquivado'>>,
): Promise<void> {
  const codigo =
    dados.codigo !== undefined ? await validarNomeUnico(db.papeis, 'codigo', dados.codigo, ROTULO, id) : undefined
  if (dados.contaId !== undefined && !(await db.contas.get(dados.contaId))) {
    throw new Error('Escolha a conta onde este papel está.')
  }
  await db.papeis.update(id, { ...dados, ...(codigo !== undefined && { codigo }) })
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
