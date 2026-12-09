import Dexie, { type EntityTable, type Table } from 'dexie'
import type {
  Categoria,
  Conta,
  Mes,
  Meta,
  Papel,
  PosicaoPapel,
  SaldoConta,
  SubtipoPapel,
  TipoPapel,
} from './tipos'

class BancoPatrimonio extends Dexie {
  categorias!: EntityTable<Categoria, 'id'>
  contas!: EntityTable<Conta, 'id'>
  tiposPapel!: EntityTable<TipoPapel, 'id'>
  subtiposPapel!: EntityTable<SubtipoPapel, 'id'>
  metas!: Table<Meta, string>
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

    // Versão 2 (Fase 4): tipos de papel criados pelo usuário e modo de valor por papel.
    // Só as tabelas que mudaram precisam ser listadas; as outras continuam como estavam.
    this.version(2)
      .stores({
        tiposPapel: '++id, nome',
        papeis: '++id, codigo, tipoId',
      })
      .upgrade(async (tx) => {
        // Papéis antigos tinham um "tipo" fixo (texto). Converte para os tipos novos.
        const nomes: Record<string, string> = {
          acao: 'Ações',
          fii: 'Fundos imobiliários',
          etf: 'ETFs',
          renda_fixa: 'Renda fixa',
          cripto: 'Cripto',
          outro: 'Outros',
        }
        const tipos = tx.table('tiposPapel')
        const papeis = tx.table('papeis')
        const idPorNome = new Map<string, number>()
        for (const p of await papeis.toArray()) {
          const nome = nomes[p.tipo as string] ?? 'Outros'
          let tipoId = idPorNome.get(nome)
          if (tipoId === undefined) {
            tipoId = (await tipos.add({ nome, cor: '#8b9bb0' })) as number
            idPorNome.set(nome, tipoId)
          }
          await papeis.update(p.id, { tipoId, modoValor: 'unitario', tipo: undefined })
        }
      })

    // Versão 3: cada papel pertence a uma conta (campo "contaId"), com índice para buscar por conta.
    // Não precisa converter dados: papéis antigos ficam sem conta até o usuário escolher uma.
    this.version(3).stores({
      papeis: '++id, codigo, tipoId, contaId',
    })

    // Versão 4 (Fase 8): subtipos, metas da divisão desejada. Papéis ganham "subtipoId" e
    // "dolarizado" (campos opcionais, sem índice): papéis antigos continuam valendo como estão.
    this.version(4).stores({
      subtiposPapel: '++id, tipoId',
      metas: 'chave',
    })
  }
}

export const db = new BancoPatrimonio()
