// Tipos do banco. Todos os valores em dinheiro são guardados em CENTAVOS (número inteiro).

export interface Categoria {
  id: number
  nome: string
  cor: string // ex.: "#3b82f6"
}

export interface Conta {
  id: number
  nome: string
  categoriaId: number
  arquivada: boolean
}

export const TIPOS_PAPEL = {
  acao: 'Ação',
  fii: 'Fundo imobiliário',
  etf: 'ETF',
  renda_fixa: 'Renda fixa',
  cripto: 'Cripto',
  outro: 'Outro',
} as const

export type TipoPapel = keyof typeof TIPOS_PAPEL

export interface Papel {
  id: number
  codigo: string // ex.: PETR4, Tesouro Selic, BTC
  tipo: TipoPapel
  arquivado: boolean
}

export interface Mes {
  id: string // formato "AAAA-MM", ex.: "2026-11"
  observacao?: string
}

export interface SaldoConta {
  mesId: string
  contaId: number
  valor: number // centavos
}

export interface PosicaoPapel {
  mesId: string
  papelId: number
  quantidade: number // pode ser fracionada (ex.: 0.0123 BTC)
  valorAtualTotal: number // centavos
}
