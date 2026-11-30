// Hooks para as telas: re-renderizam sozinhos quando o banco muda.
import { useLiveQuery } from 'dexie-react-hooks'
import { listarCategorias } from './categorias'
import { listarContas } from './contas'
import { listarPapeis } from './papeis'
import { listarMeses, listarPosicoesDoMes, listarSaldosDoMes } from './meses'

// Retornam `undefined` enquanto carregam e depois a lista (pode ser []).

export const useCategorias = () => useLiveQuery(() => listarCategorias(), [])

export const useContas = (incluirArquivadas = false) =>
  useLiveQuery(() => listarContas(incluirArquivadas), [incluirArquivadas])

export const usePapeis = (incluirArquivados = false) =>
  useLiveQuery(() => listarPapeis(incluirArquivados), [incluirArquivados])

export const useMeses = () => useLiveQuery(() => listarMeses(), [])

export const useSaldosDoMes = (mesId: string) =>
  useLiveQuery(() => listarSaldosDoMes(mesId), [mesId])

export const usePosicoesDoMes = (mesId: string) =>
  useLiveQuery(() => listarPosicoesDoMes(mesId), [mesId])
