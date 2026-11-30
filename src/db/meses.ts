import { db } from './db'
import type { Mes, PosicaoPapel, SaldoConta } from './tipos'

const FORMATO_MES = /^\d{4}-(0[1-9]|1[0-2])$/

// ---------- Meses ----------

export async function criarMes(id: string, observacao?: string): Promise<string> {
  if (!FORMATO_MES.test(id)) throw new Error('Mês inválido. Use o formato AAAA-MM (ex.: 2026-11).')
  if (await db.meses.get(id)) throw new Error(`O mês ${id} já existe.`)
  await db.meses.add({ id, observacao })
  return id
}

/** Do mais recente para o mais antigo. */
export async function listarMeses(): Promise<Mes[]> {
  return (await db.meses.orderBy('id').toArray()).reverse()
}

export function obterMes(id: string): Promise<Mes | undefined> {
  return db.meses.get(id)
}

export async function editarObservacaoMes(id: string, observacao: string): Promise<void> {
  await db.meses.update(id, { observacao })
}

/** Apaga o mês e todos os saldos e posições dele, de uma vez só. */
export async function apagarMes(id: string): Promise<void> {
  await db.transaction('rw', [db.meses, db.saldosConta, db.posicoesPapel], async () => {
    await db.saldosConta.where('mesId').equals(id).delete()
    await db.posicoesPapel.where('mesId').equals(id).delete()
    await db.meses.delete(id)
  })
}

// ---------- Saldos das contas ----------

/** Cria o saldo ou substitui o que já existia para (mês, conta). */
export async function definirSaldo(mesId: string, contaId: number, valor: number): Promise<void> {
  if (!Number.isInteger(valor)) throw new Error('O valor deve estar em centavos (número inteiro).')
  await db.saldosConta.put({ mesId, contaId, valor })
}

export function listarSaldosDoMes(mesId: string): Promise<SaldoConta[]> {
  return db.saldosConta.where('mesId').equals(mesId).toArray()
}

export async function removerSaldo(mesId: string, contaId: number): Promise<void> {
  await db.saldosConta.delete([mesId, contaId])
}

// ---------- Posições dos papéis ----------

/** Cria a posição ou substitui a que já existia para (mês, papel). */
export async function definirPosicao(
  mesId: string,
  papelId: number,
  quantidade: number,
  valorAtualTotal: number,
): Promise<void> {
  if (!Number.isInteger(valorAtualTotal)) {
    throw new Error('O valor deve estar em centavos (número inteiro).')
  }
  await db.posicoesPapel.put({ mesId, papelId, quantidade, valorAtualTotal })
}

export function listarPosicoesDoMes(mesId: string): Promise<PosicaoPapel[]> {
  return db.posicoesPapel.where('mesId').equals(mesId).toArray()
}

export async function removerPosicao(mesId: string, papelId: number): Promise<void> {
  await db.posicoesPapel.delete([mesId, papelId])
}
