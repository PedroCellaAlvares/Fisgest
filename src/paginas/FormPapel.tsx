import { useState } from 'react'
import {
  apagarPapel,
  criarPapel,
  editarPapel,
  type Conta,
  type ModoValor,
  type Papel,
  type SubtipoPapel,
  type TipoPapel,
} from '../db'

interface Props {
  papel?: Papel // se vier, estamos editando
  tipos: TipoPapel[]
  subtipos: SubtipoPapel[]
  contas: Conta[]
  tipoInicial?: number
  aoConcluir: () => void
}

const MODOS: { valor: ModoValor; titulo: string; texto: string }[] = [
  {
    valor: 'unitario',
    titulo: 'Preço por unidade',
    texto: 'Você informa a quantidade e o preço de 1 unidade; o total é calculado. Bom para ações, FIIs e cripto.',
  },
  {
    valor: 'total',
    titulo: 'Valor total',
    texto: 'Você informa só quanto o investimento vale hoje. Bom para Tesouro, CDB e fundos.',
  },
]

export default function FormPapel({ papel, tipos, subtipos, contas, tipoInicial, aoConcluir }: Props) {
  const [codigo, setCodigo] = useState(papel?.codigo ?? '')
  const [tipoId, setTipoId] = useState<number | ''>(
    papel?.tipoId ?? tipoInicial ?? tipos[0]?.id ?? '',
  )
  const [subtipoId, setSubtipoId] = useState<number | ''>(papel?.subtipoId ?? '')
  const [dolarizado, setDolarizado] = useState(papel?.dolarizado ?? false)
  const [contaId, setContaId] = useState<number | ''>(papel?.contaId ?? '')
  const [modo, setModo] = useState<ModoValor>(papel?.modoValor ?? 'unitario')
  const [erro, setErro] = useState('')
  const [confirmando, setConfirmando] = useState(false)

  const subtiposDoTipo = subtipos.filter((s) => s.tipoId === tipoId)

  // Contas ativas, mais a conta atual do papel (mesmo que já arquivada), para não "sumir" da lista.
  const contasDisponiveis = contas.filter((c) => !c.arquivada || c.id === papel?.contaId)

  async function executar(acao: () => Promise<unknown>) {
    setErro('')
    try {
      await acao()
      aoConcluir()
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
      setConfirmando(false)
    }
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault()
    if (tipoId === '') {
      setErro('Escolha um tipo para o papel.')
      return
    }
    if (contaId === '') {
      setErro('Escolha a conta onde este papel está.')
      return
    }
    executar(() =>
      papel
        ? editarPapel(papel.id, {
            codigo,
            tipoId,
            modoValor: modo,
            contaId,
            subtipoId: subtipoId === '' ? undefined : subtipoId,
            dolarizado,
          })
        : criarPapel(codigo, tipoId, modo, contaId, {
            subtipoId: subtipoId === '' ? undefined : subtipoId,
            dolarizado,
          }),
    )
  }

  return (
    <form onSubmit={salvar}>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <div className="campo">
        <label htmlFor="papel-codigo">Código ou nome</label>
        <input
          id="papel-codigo"
          type="text"
          value={codigo}
          placeholder="Ex.: PETR4, Tesouro Selic, BTC"
          onChange={(e) => setCodigo(e.target.value)}
        />
      </div>

      <div className="campo">
        <label htmlFor="papel-tipo">Tipo</label>
        <select
          id="papel-tipo"
          value={tipoId}
          onChange={(e) => {
            setTipoId(e.target.value ? Number(e.target.value) : '')
            setSubtipoId('') // o subtipo antigo era de outro tipo
          }}
        >
          {tipos.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nome}
            </option>
          ))}
        </select>
      </div>

      {subtiposDoTipo.length > 0 && (
        <div className="campo">
          <label htmlFor="papel-subtipo">Subtipo</label>
          <select
            id="papel-subtipo"
            value={subtipoId}
            onChange={(e) => setSubtipoId(e.target.value ? Number(e.target.value) : '')}
          >
            <option value="">Sem subtipo</option>
            {subtiposDoTipo.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
                {s.foraDaDivisao ? ' (fora da divisão)' : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="campo">
        <label className={'opcao' + (dolarizado ? ' marcada' : '')}>
          <input
            type="checkbox"
            id="papel-dolarizado"
            checked={dolarizado}
            onChange={(e) => setDolarizado(e.target.checked)}
          />
          <span>
            <strong>Ativo dolarizado</strong>
            <small>Na divisão desejada, entra na categoria “Dolarizado” em vez do tipo.</small>
          </span>
        </label>
      </div>

      <div className="campo">
        <label htmlFor="papel-conta">Conta</label>
        <select
          id="papel-conta"
          value={contaId}
          onChange={(e) => setContaId(e.target.value ? Number(e.target.value) : '')}
        >
          <option value="" disabled>
            Escolha a conta…
          </option>
          {contasDisponiveis.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
              {c.arquivada ? ' (arquivada)' : ''}
            </option>
          ))}
        </select>
        {contasDisponiveis.length === 0 ? (
          <p className="dica">
            Você ainda não tem contas. Cadastre sua corretora ou banco na tela Contas e volte aqui.
          </p>
        ) : papel && papel.contaId === undefined ? (
          <p className="dica">Este papel ainda não tem conta. Escolha onde ele está guardado.</p>
        ) : (
          <p className="dica">A corretora ou o banco onde este papel está guardado.</p>
        )}
      </div>

      <div className="campo" role="radiogroup" aria-label="Como informar o valor">
        <span className="rotulo">Como informar o valor a cada mês</span>
        {MODOS.map((m) => (
          <label key={m.valor} className={'opcao' + (modo === m.valor ? ' marcada' : '')}>
            <input
              type="radio"
              name="modo-valor"
              checked={modo === m.valor}
              onChange={() => setModo(m.valor)}
            />
            <span>
              <strong>{m.titulo}</strong>
              <small>{m.texto}</small>
            </span>
          </label>
        ))}
        {papel && (
          <p className="dica">Mudar isso vale para os próximos preenchimentos. Os meses antigos não mudam.</p>
        )}
      </div>

      <div className="form-rodape">
        <button type="submit" className="btn btn-primario" disabled={contasDisponiveis.length === 0}>
          Salvar
        </button>
        <button type="button" className="btn" onClick={aoConcluir}>
          Cancelar
        </button>
        {papel && <span className="espaco" />}
        {papel && (
          <button
            type="button"
            className="btn"
            onClick={() => executar(() => editarPapel(papel.id, { arquivado: !papel.arquivado }))}
          >
            {papel.arquivado ? 'Reativar' : 'Arquivar'}
          </button>
        )}
        {papel &&
          (confirmando ? (
            <button
              type="button"
              className="btn btn-perigo"
              onClick={() => executar(() => apagarPapel(papel.id))}
            >
              Confirmar: apagar papel
            </button>
          ) : (
            <button type="button" className="btn btn-perigo" onClick={() => setConfirmando(true)}>
              Apagar
            </button>
          ))}
      </div>
      {papel && (
        <p className="dica">
          Arquivar tira o papel dos meses novos e mantém o histórico dos meses antigos.
        </p>
      )}
    </form>
  )
}
