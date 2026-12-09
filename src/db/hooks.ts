// Hooks para as telas: re-renderizam sozinhos quando o banco muda.
import { useLiveQuery } from 'dexie-react-hooks'
import { listarCategorias } from './categorias'
import { listarContas } from './contas'
import { listarPapeis } from './papeis'
import { listarTiposPapel } from './tiposPapel'
import { listarSubtipos } from './subtipos'
import { listarMetas } from './metas'
import { db } from './db'
import { listarMeses, listarPosicoesDoMes, listarSaldosDoMes, obterMes } from './meses'

// Retornam `undefined` enquanto carregam e depois a lista (pode ser []).

export const useCategorias = () => useLiveQuery(() => listarCategorias(), [])

export const useContas = (incluirArquivadas = false) =>
  useLiveQuery(() => listarContas(incluirArquivadas), [incluirArquivadas])

export const usePapeis = (incluirArquivados = false) =>
  useLiveQuery(() => listarPapeis(incluirArquivados), [incluirArquivados])

export const useTiposPapel = () => useLiveQuery(() => listarTiposPapel(), [])

export const useSubtipos = () => useLiveQuery(() => listarSubtipos(), [])

export const useMetas = () => useLiveQuery(() => listarMetas(), [])

export const useMeses = () => useLiveQuery(() => listarMeses(), [])

export const useMes = (id: string) => useLiveQuery(() => obterMes(id), [id])

/** Todos os saldos de todos os meses (usado para os totais da lista de meses). */
export const useTodosSaldos = () => useLiveQuery(() => db.saldosConta.toArray(), [])

/** Todas as posições de todos os meses (usado para os totais da lista de meses). */
export const useTodasPosicoes = () => useLiveQuery(() => db.posicoesPapel.toArray(), [])

export const useSaldosDoMes = (mesId: string) =>
  useLiveQuery(() => listarSaldosDoMes(mesId), [mesId])

export const usePosicoesDoMes = (mesId: string) =>
  useLiveQuery(() => listarPosicoesDoMes(mesId), [mesId])
