import { db } from './db'
import type {
  Categoria,
  Conta,
  Meta,
  Mes,
  Papel,
  PosicaoPapel,
  SaldoConta,
  SubtipoPapel,
  TipoPapel,
} from './tipos'

export const APP_BACKUP = 'painel-patrimonio'
/** Versão 2 (Fase 8) acrescenta subtiposPapel e metas; backups da versão 1 continuam valendo. */
export const VERSAO_BACKUP = 2
const CHAVE_ULTIMO_BACKUP = 'ultimo-backup-em'

export interface DadosBackup {
  categorias: Categoria[]
  contas: Conta[]
  tiposPapel: TipoPapel[]
  subtiposPapel: SubtipoPapel[]
  metas: Meta[]
  papeis: Papel[]
  meses: Mes[]
  saldosConta: SaldoConta[]
  posicoesPapel: PosicaoPapel[]
}

export interface ArquivoBackup {
  app: typeof APP_BACKUP
  versao: number
  exportadoEm: string
  dados: DadosBackup
}

export type ContagemBackup = Record<keyof DadosBackup, number>

const TABELAS: (keyof DadosBackup)[] = [
  'categorias',
  'contas',
  'tiposPapel',
  'subtiposPapel',
  'metas',
  'papeis',
  'meses',
  'saldosConta',
  'posicoesPapel',
]

// ---------- Exportar ----------

export async function montarBackup(): Promise<ArquivoBackup> {
  const dados = await db.transaction(
    'r',
    [
      db.categorias,
      db.contas,
      db.tiposPapel,
      db.subtiposPapel,
      db.metas,
      db.papeis,
      db.meses,
      db.saldosConta,
      db.posicoesPapel,
    ],
    async () => ({
      categorias: await db.categorias.toArray(),
      contas: await db.contas.toArray(),
      tiposPapel: await db.tiposPapel.toArray(),
      subtiposPapel: await db.subtiposPapel.toArray(),
      metas: await db.metas.toArray(),
      papeis: await db.papeis.toArray(),
      meses: await db.meses.toArray(),
      saldosConta: await db.saldosConta.toArray(),
      posicoesPapel: await db.posicoesPapel.toArray(),
    }),
  )
  return { app: APP_BACKUP, versao: VERSAO_BACKUP, exportadoEm: new Date().toISOString(), dados }
}

export function contarDados(d: DadosBackup): ContagemBackup {
  return Object.fromEntries(TABELAS.map((t) => [t, d[t].length])) as ContagemBackup
}

export function nomeArquivoBackup(data = new Date(), prefixo = 'painel-patrimonio'): string {
  const dois = (n: number) => String(n).padStart(2, '0')
  return `${prefixo}-${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}.json`
}

/** Baixa o backup como arquivo e marca a data do último backup neste navegador. */
export async function baixarBackup(prefixo?: string): Promise<ArquivoBackup> {
  const backup = await montarBackup()
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivoBackup(new Date(), prefixo)
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  registrarBackupFeito()
  return backup
}

// ---------- Data do último backup (guardada só neste navegador) ----------

export function registrarBackupFeito(quando = new Date()): void {
  try {
    localStorage.setItem(CHAVE_ULTIMO_BACKUP, quando.toISOString())
  } catch {
    /* sem localStorage: o app funciona, só não lembra a data */
  }
}

export function lerUltimoBackup(): Date | null {
  try {
    const t = localStorage.getItem(CHAVE_ULTIMO_BACKUP)
    if (!t) return null
    const d = new Date(t)
    return Number.isNaN(d.getTime()) ? null : d
  } catch {
    return null
  }
}

export function diasDesde(data: Date, agora = new Date()): number {
  return Math.floor((agora.getTime() - data.getTime()) / 86_400_000)
}

// ---------- Validar ----------

const FORMATO_MES = /^\d{4}-(0[1-9]|1[0-2])$/

const ehObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const ehInteiro = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v)
const ehNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const ehTexto = (v: unknown): v is string => typeof v === 'string'

/**
 * Confere o conteúdo ANTES de apagar qualquer coisa. Devolve a lista de problemas
 * (vazia = arquivo bom). Para cedo se a estrutura geral estiver errada.
 */
export function validarBackup(conteudo: unknown): { erros: string[]; backup?: ArquivoBackup } {
  if (!ehObjeto(conteudo) || conteudo.app !== APP_BACKUP) {
    return { erros: ['Este arquivo não é um backup do Painel de Patrimônio.'] }
  }
  if (!ehInteiro(conteudo.versao) || conteudo.versao > VERSAO_BACKUP) {
    return {
      erros: ['Este backup foi feito por uma versão mais nova do app e não pode ser lido aqui.'],
    }
  }
  if (!ehObjeto(conteudo.dados)) return { erros: ['O backup está sem a parte de dados.'] }
  const dados: Record<string, unknown> = { ...conteudo.dados }
  const erros: string[] = []
  for (const t of TABELAS) {
    // Backups antigos (versão 1) não tinham subtipos nem metas: valem como listas vazias.
    if (dados[t] === undefined && conteudo.versao < 2 && (t === 'subtiposPapel' || t === 'metas')) {
      dados[t] = []
    }
    if (!Array.isArray(dados[t])) erros.push(`Faltou a lista "${t}" no backup.`)
  }
  if (erros.length) return { erros }

  const d = dados as unknown as Record<keyof DadosBackup, Record<string, unknown>[]>
  const ERRO_MAX = 10
  const add = (msg: string) => {
    if (erros.length < ERRO_MAX) erros.push(msg)
  }
  const idsUnicos = (tabela: keyof DadosBackup): Set<number> => {
    const ids = new Set<number>()
    d[tabela].forEach((r, i) => {
      if (!ehObjeto(r) || !ehInteiro(r.id) || r.id <= 0) add(`${tabela} #${i + 1}: falta um id válido.`)
      else if (ids.has(r.id)) add(`${tabela}: o id ${r.id} aparece mais de uma vez.`)
      else ids.add(r.id)
    })
    return ids
  }

  const idsCat = idsUnicos('categorias')
  const idsConta = idsUnicos('contas')
  const idsTipo = idsUnicos('tiposPapel')
  const idsPapel = idsUnicos('papeis')
  const idsSubtipo = idsUnicos('subtiposPapel')

  d.categorias.forEach((c) => {
    if (!ehTexto(c.nome) || !c.nome.trim()) add(`Categoria ${c.id}: nome vazio ou inválido.`)
    if (!ehTexto(c.cor)) add(`Categoria ${c.id}: cor inválida.`)
  })
  d.tiposPapel.forEach((t) => {
    if (!ehTexto(t.nome) || !t.nome.trim()) add(`Tipo ${t.id}: nome vazio ou inválido.`)
    if (!ehTexto(t.cor)) add(`Tipo ${t.id}: cor inválida.`)
  })
  d.subtiposPapel.forEach((s) => {
    if (!ehTexto(s.nome) || !s.nome.trim()) add(`Subtipo ${s.id}: nome vazio ou inválido.`)
    if (typeof s.foraDaDivisao !== 'boolean') add(`Subtipo ${s.id}: falta indicar se fica fora da divisão.`)
    if (!ehInteiro(s.tipoId) || !idsTipo.has(s.tipoId)) {
      add(`Subtipo ${s.id}: aponta para um tipo que não existe no backup.`)
    }
  })
  const subtipoPorId = new Map(d.subtiposPapel.map((s) => [s.id as number, s]))
  const chavesMeta = new Set<string>()
  d.metas.forEach((m) => {
    const chave = String(m.chave)
    const partes = /^(tipo|sub):(\d+)$/.exec(chave)
    const valida =
      chave === 'dolar' ||
      (partes !== null && (partes[1] === 'tipo' ? idsTipo : idsSubtipo).has(Number(partes[2])))
    if (!valida) add(`Meta "${chave}": a categoria não existe no backup.`)
    if (chavesMeta.has(chave)) add(`Meta "${chave}" aparece mais de uma vez.`)
    chavesMeta.add(chave)
    if (!ehInteiro(m.pontos) || m.pontos < 1 || m.pontos > 10000) add(`Meta "${chave}": percentual inválido.`)
  })

  d.contas.forEach((c) => {
    if (!ehTexto(c.nome) || !c.nome.trim()) add(`Conta ${c.id}: nome vazio ou inválido.`)
    if (typeof c.arquivada !== 'boolean') add(`Conta ${c.id}: falta indicar se está arquivada.`)
    if (!ehInteiro(c.categoriaId) || !idsCat.has(c.categoriaId)) {
      add(`Conta ${c.id}: aponta para uma categoria que não existe no backup.`)
    }
  })
  d.papeis.forEach((p) => {
    if (!ehTexto(p.codigo) || !p.codigo.trim()) add(`Papel ${p.id}: código vazio ou inválido.`)
    if (typeof p.arquivado !== 'boolean') add(`Papel ${p.id}: falta indicar se está arquivado.`)
    if (p.modoValor !== 'unitario' && p.modoValor !== 'total') add(`Papel ${p.id}: modo de valor inválido.`)
    if (!ehInteiro(p.tipoId) || !idsTipo.has(p.tipoId)) {
      add(`Papel ${p.id}: aponta para um tipo que não existe no backup.`)
    }
    if (p.dolarizado !== undefined && typeof p.dolarizado !== 'boolean') add(`Papel ${p.id}: indicação de dolarizado inválida.`)
    if (p.subtipoId !== undefined) {
      const s = ehInteiro(p.subtipoId) ? subtipoPorId.get(p.subtipoId) : undefined
      if (!s) add(`Papel ${p.id}: aponta para um subtipo que não existe no backup.`)
      else if (s.tipoId !== p.tipoId) add(`Papel ${p.id}: o subtipo é de outro tipo.`)
    }
    if (p.contaId !== undefined && (!ehInteiro(p.contaId) || !idsConta.has(p.contaId))) {
      add(`Papel ${p.id}: aponta para uma conta que não existe no backup.`)
    }
  })

  const idsMes = new Set<string>()
  d.meses.forEach((m) => {
    if (!ehTexto(m.id) || !FORMATO_MES.test(m.id)) add(`Mês "${String(m.id)}": formato inválido (esperado AAAA-MM).`)
    else if (idsMes.has(m.id)) add(`Mês ${m.id} aparece mais de uma vez.`)
    else idsMes.add(m.id)
    if (m.observacao !== undefined && !ehTexto(m.observacao)) add(`Mês ${String(m.id)}: observação inválida.`)
  })

  const chavesSaldo = new Set<string>()
  d.saldosConta.forEach((s) => {
    const rotulo = `Saldo de ${String(s.mesId)} / conta ${String(s.contaId)}`
    if (!ehTexto(s.mesId) || !idsMes.has(s.mesId)) add(`${rotulo}: o mês não existe no backup.`)
    if (!ehInteiro(s.contaId) || !idsConta.has(s.contaId)) add(`${rotulo}: a conta não existe no backup.`)
    if (!ehInteiro(s.valor)) add(`${rotulo}: valor inválido.`)
    const k = `${String(s.mesId)}|${String(s.contaId)}`
    if (chavesSaldo.has(k)) add(`${rotulo}: aparece mais de uma vez.`)
    chavesSaldo.add(k)
  })

  const chavesPos = new Set<string>()
  d.posicoesPapel.forEach((p) => {
    const rotulo = `Posição de ${String(p.mesId)} / papel ${String(p.papelId)}`
    if (!ehTexto(p.mesId) || !idsMes.has(p.mesId)) add(`${rotulo}: o mês não existe no backup.`)
    if (!ehInteiro(p.papelId) || !idsPapel.has(p.papelId)) add(`${rotulo}: o papel não existe no backup.`)
    if (!ehNumero(p.quantidade) || p.quantidade < 0) add(`${rotulo}: quantidade inválida.`)
    if (!ehInteiro(p.valorAtualTotal)) add(`${rotulo}: valor total inválido.`)
    for (const campo of ['precoUnitario', 'precoMedio'] as const) {
      const v = p[campo]
      if (v !== undefined && (!ehNumero(v) || v < 0)) add(`${rotulo}: ${campo} inválido.`)
    }
    if (p.dividendos !== undefined && (!ehInteiro(p.dividendos) || p.dividendos < 0)) {
      add(`${rotulo}: dividendos inválidos.`)
    }
    const k = `${String(p.mesId)}|${String(p.papelId)}`
    if (chavesPos.has(k)) add(`${rotulo}: aparece mais de uma vez.`)
    chavesPos.add(k)
  })

  if (erros.length) return { erros }
  return {
    erros: [],
    backup: { ...(conteudo as unknown as ArquivoBackup), dados: dados as unknown as DadosBackup },
  }
}

/** Lê o texto de um arquivo .json e valida. Nunca grava nada. */
export function lerBackupDeTexto(texto: string): { erros: string[]; backup?: ArquivoBackup } {
  let conteudo: unknown
  try {
    conteudo = JSON.parse(texto)
  } catch {
    return { erros: ['Não consegui ler o arquivo: ele não é um JSON válido.'] }
  }
  return validarBackup(conteudo)
}

// ---------- Importar ----------

/**
 * Substitui TUDO pelo conteúdo do backup, numa transação só: se algo falhar, nada muda.
 * Valida de novo antes de apagar. Os ids originais são mantidos.
 */
export async function importarBackup(conteudo: unknown): Promise<ContagemBackup> {
  const { erros, backup } = validarBackup(conteudo)
  if (!backup) throw new Error(erros[0])
  const d = backup.dados
  await db.transaction(
    'rw',
    [
      db.categorias,
      db.contas,
      db.tiposPapel,
      db.subtiposPapel,
      db.metas,
      db.papeis,
      db.meses,
      db.saldosConta,
      db.posicoesPapel,
    ],
    async () => {
      await Promise.all([
        db.categorias.clear(),
        db.contas.clear(),
        db.tiposPapel.clear(),
        db.subtiposPapel.clear(),
        db.metas.clear(),
        db.papeis.clear(),
        db.meses.clear(),
        db.saldosConta.clear(),
        db.posicoesPapel.clear(),
      ])
      await db.categorias.bulkAdd(d.categorias)
      await db.contas.bulkAdd(d.contas)
      await db.tiposPapel.bulkAdd(d.tiposPapel)
      await db.subtiposPapel.bulkAdd(d.subtiposPapel)
      await db.metas.bulkAdd(d.metas)
      await db.papeis.bulkAdd(d.papeis)
      await db.meses.bulkAdd(d.meses)
      await db.saldosConta.bulkAdd(d.saldosConta)
      await db.posicoesPapel.bulkAdd(d.posicoesPapel)
    },
  )
  // Já tem dados próprios: não recriar as categorias/tipos sugeridos depois da importação.
  try {
    localStorage.setItem('categorias-padrao-criadas', '1')
    localStorage.setItem('tipos-papel-padrao-criados', '1')
    localStorage.setItem('subtipos-renda-fixa-criados', '1')
  } catch {
    /* ok */
  }
  return contarDados(d)
}
