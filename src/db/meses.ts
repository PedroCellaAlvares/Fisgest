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

/**
 * Cria o mês já preenchido, tudo de uma vez (ou nada, se der erro):
 * - se existe um mês anterior, copia os saldos das contas e as posições dos papéis dele
 *   (só os que ainda estão ativos);
 * - se é o primeiro mês, coloca todas as contas e papéis ativos zerados.
 * "Anterior" é o mês mais recente que vem antes do novo, mesmo que haja meses pulados.
 * Devolve quantas contas e quantos papéis entraram no mês.
 */
export async function criarMesComCopia(id: string): Promise<{ contas: number; papeis: number }> {
  if (!FORMATO_MES.test(id)) throw new Error('Mês inválido. Use o formato AAAA-MM (ex.: 2026-11).')
  return db.transaction(
    'rw',
    [db.meses, db.saldosConta, db.contas, db.posicoesPapel, db.papeis],
    async () => {
      if (await db.meses.get(id)) throw new Error(`O mês ${id} já existe.`)
      await db.meses.add({ id })

      const contasAtivas = (await db.contas.toArray()).filter((c) => !c.arquivada)
      const papeisAtivos = (await db.papeis.toArray()).filter((p) => !p.arquivado)
      const idsContas = new Set(contasAtivas.map((c) => c.id))
      const idsPapeis = new Set(papeisAtivos.map((p) => p.id))
      const anterior = await db.meses.where('id').below(id).last()

      let saldos: SaldoConta[]
      let posicoes: PosicaoPapel[]
      if (anterior) {
        const saldosAnt = await db.saldosConta.where('mesId').equals(anterior.id).toArray()
        saldos = saldosAnt
          .filter((s) => idsContas.has(s.contaId))
          .map((s) => ({ ...s, mesId: id }))
        const posicoesAnt = await db.posicoesPapel.where('mesId').equals(anterior.id).toArray()
        posicoes = posicoesAnt
          .filter((p) => idsPapeis.has(p.papelId))
          .map((p) => {
            const copia: PosicaoPapel = { ...p, mesId: id }
            delete copia.dividendos // dividendos são do mês em que caíram; o novo mês começa sem eles
            return copia
          })
      } else {
        saldos = contasAtivas.map((c) => ({ mesId: id, contaId: c.id, valor: 0 }))
        posicoes = papeisAtivos.map((p) => ({
          mesId: id,
          papelId: p.id,
          quantidade: p.modoValor === 'total' ? 1 : 0,
          ...(p.modoValor === 'unitario' && { precoUnitario: 0 }),
          valorAtualTotal: 0,
        }))
      }
      await db.saldosConta.bulkAdd(saldos)
      await db.posicoesPapel.bulkAdd(posicoes)
      return { contas: saldos.length, papeis: posicoes.length }
    },
  )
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
  // Para aceitar saldo negativo (conta no vermelho), basta apagar a linha abaixo.
  if (valor < 0) throw new Error('O saldo não pode ser negativo. Se a conta está zerada, informe 0,00.')
  await db.saldosConta.put({ mesId, contaId, valor })
}

export function listarSaldosDoMes(mesId: string): Promise<SaldoConta[]> {
  return db.saldosConta.where('mesId').equals(mesId).toArray()
}

export async function removerSaldo(mesId: string, contaId: number): Promise<void> {
  await db.saldosConta.delete([mesId, contaId])
}

// ---------- Posições dos papéis ----------

/**
 * Papel no modo "unitario": grava quantidade e preço de 1 unidade (em centavos, pode ter
 * casas extras, ex.: 0,0042) e calcula o total arredondado para centavos.
 */
export async function definirPosicaoUnitaria(
  mesId: string,
  papelId: number,
  quantidade: number,
  precoUnitario: number,
  precoMedio?: number,
  dividendos?: number,
): Promise<void> {
  if (!Number.isFinite(quantidade) || quantidade < 0) {
    throw new Error('A quantidade deve ser um número maior ou igual a zero.')
  }
  if (!Number.isFinite(precoUnitario) || precoUnitario < 0) {
    throw new Error('O preço deve ser um número maior ou igual a zero.')
  }
  if (precoMedio !== undefined && (!Number.isFinite(precoMedio) || precoMedio < 0)) {
    throw new Error('O preço médio deve ser um número maior ou igual a zero.')
  }
  if (dividendos !== undefined && (!Number.isInteger(dividendos) || dividendos < 0)) {
    throw new Error('Os dividendos devem estar em centavos (número inteiro, zero ou mais).')
  }
  const valorAtualTotal = Math.round(quantidade * precoUnitario)
  await db.posicoesPapel.put({
    mesId,
    papelId,
    quantidade,
    precoUnitario,
    valorAtualTotal,
    ...(precoMedio !== undefined && { precoMedio }),
    ...(dividendos !== undefined && dividendos > 0 && { dividendos }),
  })
}

/**
 * Muda só a quantidade, o preço atual, o preço médio e/ou os dividendos de uma posição "unitaria", mantendo o resto
 * como está no banco (a leitura e a gravação acontecem juntas, na mesma transação).
 */
export async function ajustarPosicaoUnitaria(
  mesId: string,
  papelId: number,
  mudancas: { quantidade?: number; precoUnitario?: number; precoMedio?: number; dividendos?: number },
): Promise<void> {
  await db.transaction('rw', db.posicoesPapel, async () => {
    const atual = await db.posicoesPapel.get([mesId, papelId])
    const quantidade = mudancas.quantidade ?? atual?.quantidade ?? 0
    const precoAtual =
      atual?.precoUnitario ?? (atual && atual.quantidade > 0 ? atual.valorAtualTotal / atual.quantidade : 0)
    await definirPosicaoUnitaria(
      mesId,
      papelId,
      quantidade,
      mudancas.precoUnitario ?? precoAtual,
      mudancas.precoMedio ?? atual?.precoMedio, // o preço médio nunca se perde ao editar o resto
      mudancas.dividendos ?? atual?.dividendos, // nem os dividendos do mês
    )
  })
}

/** Papel no modo "total": grava só o valor total de hoje (em centavos); a quantidade vale 1. */
export async function definirPosicaoTotal(
  mesId: string,
  papelId: number,
  valorAtualTotal: number,
): Promise<void> {
  if (!Number.isInteger(valorAtualTotal)) {
    throw new Error('O valor deve estar em centavos (número inteiro).')
  }
  if (valorAtualTotal < 0) throw new Error('O valor não pode ser negativo.')
  await db.posicoesPapel.put({ mesId, papelId, quantidade: 1, valorAtualTotal })
}

/** Versão genérica: cria ou substitui a posição de (mês, papel) exatamente como informado. */
export async function definirPosicao(
  mesId: string,
  papelId: number,
  quantidade: number,
  valorAtualTotal: number,
): Promise<void> {
  if (!Number.isInteger(valorAtualTotal)) {
    throw new Error('O valor deve estar em centavos (número inteiro).')
  }
  if (valorAtualTotal < 0) throw new Error('O valor não pode ser negativo.')
  await db.posicoesPapel.put({ mesId, papelId, quantidade, valorAtualTotal })
}

export function listarPosicoesDoMes(mesId: string): Promise<PosicaoPapel[]> {
  return db.posicoesPapel.where('mesId').equals(mesId).toArray()
}

export async function removerPosicao(mesId: string, papelId: number): Promise<void> {
  await db.posicoesPapel.delete([mesId, papelId])
}
