import type { Table } from 'dexie'

export const TAMANHO_MAXIMO_NOME = 60

/** Tira espaços das pontas e junta espaços repetidos no meio. */
export function limparTexto(texto: string): string {
  return texto.trim().replace(/\s+/g, ' ')
}

/** Igualdade que ignora maiúsculas, minúsculas e acentos ("Poupanca" = "poupança"). */
export function mesmoTexto(a: string, b: string): boolean {
  const base = (t: string) =>
    limparTexto(t)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
  return base(a) === base(b)
}

export interface Rotulo {
  /** Ex.: "categoria", "conta", "tipo", "papel". */
  entidade: string
  genero: 'o' | 'a'
  /** "nome" ou "código". */
  campo: string
}

/**
 * Valida um nome/código: não vazio, não muito longo e sem repetir outro registro da mesma tabela.
 * Devolve o texto limpo. Na edição, passe o id do próprio registro para ele não contar como repetido.
 */
export async function validarNomeUnico<T extends { id?: number }>(
  tabela: Table<T, number>,
  campo: keyof T & string,
  texto: string,
  rotulo: Rotulo,
  idAtual?: number,
  escopo?: (registro: T) => boolean,
): Promise<string> {
  const limpo = limparTexto(texto)
  const { entidade, genero, campo: nomeCampo } = rotulo
  if (!limpo) throw new Error(`O ${nomeCampo} d${genero} ${entidade} não pode ficar vazio.`)
  if (limpo.length > TAMANHO_MAXIMO_NOME) {
    throw new Error(
      `O ${nomeCampo} d${genero} ${entidade} pode ter no máximo ${TAMANHO_MAXIMO_NOME} caracteres (tem ${limpo.length}).`,
    )
  }
  const todos = (await tabela.toArray()).filter((r) => !escopo || escopo(r))
  const repetido = todos.find((r) => r.id !== idAtual && mesmoTexto(String(r[campo]), limpo))
  if (repetido) {
    throw new Error(
      `Já existe ${genero === 'a' ? 'uma' : 'um'} ${entidade} com ${genero === 'a' ? 'esse' : 'esse'} ${nomeCampo}: "${repetido[campo]}".`,
    )
  }
  return limpo
}
