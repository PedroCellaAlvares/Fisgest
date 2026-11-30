import Dexie, { type EntityTable, type Table } from 'dexie'
import type { Categoria, Conta, Mes, Papel, PosicaoPapel, SaldoConta } from './tipos'

class BancoPatrimonio extends Dexie {
  categorias!: EntityTable<Categoria, 'id'>
  contas!: EntityTable<Conta, 'id'>
  papeis!: EntityTable<Papel, 'id'>
  meses!: EntityTable<Mes, 'id'>
  saldosConta!: Table<SaldoConta, [string, number]>
  posicoesPapel!: Table<PosicaoPapel, [string, number]>

  constructor() {
    super('painel-patrimonio')

    // Só campos usados em buscas entram nos índices.
    // Atenção: boolean NÃO pode ser índice no IndexedDB, por isso
    // "arquivada"/"arquivado" ficam fora e são filtrados em JavaScript.
    this.version(1).stores({
      categorias: '++id, nome',
      contas: '++id, categoriaId',
      papeis: '++id, codigo',
      meses: 'id',
      saldosConta: '[mesId+contaId], mesId, contaId',
      posicoesPapel: '[mesId+papelId], mesId, papelId',
    })
  }
}

export const db = new BancoPatrimonio()
