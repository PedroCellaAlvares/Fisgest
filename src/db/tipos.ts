// Tipos do banco. Todos os valores em dinheiro são guardados em CENTAVOS.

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

/** Tipo de investimento criado pelo usuário, ex.: Ações, Fundos imobiliários, Renda fixa. */
export interface TipoPapel {
  id: number
  nome: string
  cor: string
}

/**
 * Como o valor do papel é informado a cada mês:
 * - "unitario": quantidade + preço de 1 unidade (o total é calculado). Ex.: ações, FIIs, cripto.
 * - "total": só o valor total de hoje. Ex.: Tesouro, CDB.
 */
export type ModoValor = 'unitario' | 'total'

export interface Papel {
  id: number
  codigo: string // ex.: PETR4, Tesouro Selic, BTC
  tipoId: number
  modoValor: ModoValor
  /** Conta (corretora) onde o papel está. Obrigatória ao criar/editar; papéis antigos podem não ter. */
  contaId?: number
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
  quantidade: number // pode ser fracionada (ex.: 0.0123 BTC); vale 1 no modo "total"
  precoUnitario?: number // centavos de 1 unidade (pode ter casas extras); só no modo "unitario"
  precoMedio?: number // centavos de 1 unidade pago em média (opcional); só no modo "unitario"; 0 ou vazio = não informado
  dividendos?: number // centavos recebidos NESTE mês (dividendos, rendimentos, JCP); só no modo "unitario"; não é copiado para o mês seguinte
  valorAtualTotal: number // centavos; no modo "unitario" é quantidade × precoUnitario
}
