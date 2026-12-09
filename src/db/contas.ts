import { db } from './db'
import type { Conta } from './tipos'
import { validarNomeUnico } from './validacao'

const ROTULO = { entidade: 'conta', genero: 'a', campo: 'nome' } as const

export async function criarConta(nome: string, categoriaId: number): Promise<number> {
  const nomeLimpo = await validarNomeUnico(db.contas, 'nome', nome, ROTULO)
  if (!(await db.categorias.get(categoriaId))) throw new Error('Categoria não encontrada.')
  return db.contas.add({ nome: nomeLimpo, categoriaId, arquivada: false })
}

/** Por padrão só traz as contas ativas. */
export async function listarContas(incluirArquivadas = false): Promise<Conta[]> {
  const todas = await db.contas.orderBy('id').toArray()
  return incluirArquivadas ? todas : todas.filter((c) => !c.arquivada)
}

export async function editarConta(
  id: number,
  dados: Partial<Pick<Conta, 'nome' | 'categoriaId' | 'arquivada'>>,
): Promise<void> {
  const nome =
    dados.nome !== undefined ? await validarNomeUnico(db.contas, 'nome', dados.nome, ROTULO, id) : undefined
  if (dados.categoriaId !== undefined && !(await db.categorias.get(dados.categoriaId))) {
    throw new Error('Categoria não encontrada.')
  }
  if (dados.arquivada === true) {
    const ativos = (await db.papeis.where('contaId').equals(id).toArray()).filter((p) => !p.arquivado)
    if (ativos.length > 0) {
      throw new Error(
        `Esta conta tem ${ativos.length} papel(is) ativo(s). Arquive ou mude os papéis de conta antes de arquivá-la.`,
      )
    }
  }
  await db.contas.update(id, { ...dados, ...(nome !== undefined && { nome }) })
}

/** Some dos meses novos, mas o histórico dos meses antigos é mantido. */
export function arquivarConta(id: number) {
  return editarConta(id, { arquivada: true })
}

export function desarquivarConta(id: number) {
  return editarConta(id, { arquivada: false })
}

/** Só apaga de vez se a conta nunca teve saldo em nenhum mês; senão, arquive. */
export async function apagarConta(id: number): Promise<void> {
  const usos = await db.saldosConta.where('contaId').equals(id).count()
  if (usos > 0) {
    throw new Error(`Esta conta tem saldo em ${usos} mês(es). Arquive-a para manter o histórico.`)
  }
  const papeis = await db.papeis.where('contaId').equals(id).count()
  if (papeis > 0) {
    throw new Error(`Esta conta tem ${papeis} papel(is) vinculado(s). Mude os papéis de conta antes de apagá-la.`)
  }
  await db.contas.delete(id)
}
