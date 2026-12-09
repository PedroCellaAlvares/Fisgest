import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import Gaveta from '../components/Gaveta'
import {
  baixarBackup,
  contarDados,
  importarBackup,
  lerBackupDeTexto,
  lerUltimoBackup,
  montarBackup,
  diasDesde,
  type ArquivoBackup,
  type ContagemBackup,
} from '../db'

const NOMES: { chave: keyof ContagemBackup; um: string; varios: string }[] = [
  { chave: 'meses', um: 'mês', varios: 'meses' },
  { chave: 'categorias', um: 'categoria', varios: 'categorias' },
  { chave: 'contas', um: 'conta', varios: 'contas' },
  { chave: 'tiposPapel', um: 'tipo de papel', varios: 'tipos de papel' },
  { chave: 'papeis', um: 'papel', varios: 'papéis' },
  { chave: 'saldosConta', um: 'saldo registrado', varios: 'saldos registrados' },
  { chave: 'posicoesPapel', um: 'posição registrada', varios: 'posições registradas' },
]

function Contagem({ c }: { c: ContagemBackup }) {
  return (
    <ul className="lista-contagem">
      {NOMES.map(({ chave, um, varios }) => (
        <li key={chave}>
          <strong>{c[chave]}</strong> {c[chave] === 1 ? um : varios}
        </li>
      ))}
    </ul>
  )
}

function formatarData(d: Date): string {
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
}

interface Pendente {
  nomeArquivo: string
  backup: ArquivoBackup
}

export default function Backup() {
  const atuais = useLiveQuery(async () => contarDados((await montarBackup()).dados), [])
  const [ultimo, setUltimo] = useState<Date | null>(() => lerUltimoBackup())
  const [erros, setErros] = useState<string[]>([])
  const [mensagem, setMensagem] = useState('')
  const [pendente, setPendente] = useState<Pendente | null>(null)
  const [trabalhando, setTrabalhando] = useState(false)
  const entrada = useRef<HTMLInputElement>(null)

  async function exportar() {
    setErros([])
    setMensagem('')
    try {
      await baixarBackup()
      setUltimo(lerUltimoBackup())
      setMensagem('Backup baixado. Guarde o arquivo em um lugar seguro (nuvem, pendrive…).')
    } catch (e) {
      setErros([e instanceof Error ? e.message : 'Não foi possível gerar o backup.'])
    }
  }

  async function escolherArquivo(arquivo: File | undefined) {
    setErros([])
    setMensagem('')
    if (!arquivo) return
    const { erros: problemas, backup } = lerBackupDeTexto(await arquivo.text())
    if (!backup) {
      setErros(problemas)
      return
    }
    setPendente({ nomeArquivo: arquivo.name, backup })
  }

  async function confirmarImportacao() {
    if (!pendente) return
    setTrabalhando(true)
    setErros([])
    try {
      // Rede de segurança: baixa o que existe agora antes de apagar.
      await baixarBackup('painel-patrimonio-antes-de-importar')
      await importarBackup(pendente.backup)
      setUltimo(lerUltimoBackup())
      setMensagem(
        'Dados substituídos com sucesso. O backup dos dados anteriores foi baixado automaticamente.',
      )
      setPendente(null)
    } catch (e) {
      setErros([e instanceof Error ? e.message : 'Não foi possível importar. Nada foi alterado.'])
      setPendente(null)
    } finally {
      setTrabalhando(false)
      if (entrada.current) entrada.current.value = ''
    }
  }

  function cancelar() {
    setPendente(null)
    if (entrada.current) entrada.current.value = ''
  }

  const dias = ultimo ? diasDesde(ultimo) : null
  const textoUltimo = !ultimo
    ? 'Você ainda não fez backup neste navegador.'
    : `Último backup: ${formatarData(ultimo)} (${
        dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`
      }).`

  return (
    <>
      <header className="pagina-topo">
        <div>
          <h1>Backup</h1>
          <p>
            Seus dados ficam só neste navegador. Baixe um backup de vez em quando para não perder
            nada se limpar o navegador ou trocar de computador.
          </p>
        </div>
      </header>

      {erros.length > 0 && (
        <div className="erro" role="alert">
          {erros.length === 1 ? (
            erros[0]
          ) : (
            <>
              O arquivo tem problemas e nada foi alterado:
              <ul>
                {erros.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {mensagem && (
        <div className="sucesso" role="status">
          {mensagem}
        </div>
      )}

      <section className="painel-grafico bloco-backup">
        <h2>Exportar</h2>
        <p className="texto-suave">{textoUltimo}</p>
        {atuais && <Contagem c={atuais} />}
        <div className="acoes">
          <button className="btn btn-primario" onClick={exportar}>
            Baixar backup
          </button>
        </div>
      </section>

      <section className="painel-grafico bloco-backup">
        <h2>Importar</h2>
        <p className="texto-suave">
          Escolha um arquivo de backup. Ele <strong>substitui tudo</strong> o que está aqui. Antes
          de apagar, o app baixa um backup dos dados atuais.
        </p>
        <input
          ref={entrada}
          type="file"
          accept=".json,application/json"
          id="arquivo-backup"
          className="entrada-arquivo"
          onChange={(e) => escolherArquivo(e.target.files?.[0])}
        />
        <div className="acoes">
          <label htmlFor="arquivo-backup" className="btn">
            Escolher arquivo…
          </label>
        </div>
      </section>

      {pendente && (
        <Gaveta titulo="Substituir todos os dados?" aoFechar={cancelar}>
          <p>
            Arquivo <strong>{pendente.nomeArquivo}</strong>, gerado em{' '}
            {formatarData(new Date(pendente.backup.exportadoEm))}, contém:
          </p>
          <Contagem c={contarDados(pendente.backup.dados)} />
          {atuais && (
            <>
              <p>Isto vai apagar o que existe hoje neste navegador:</p>
              <Contagem c={atuais} />
            </>
          )}
          <p className="texto-suave">
            Por segurança, um backup dos dados de agora será baixado antes da troca.
          </p>
          <div className="form-rodape">
            <button className="btn" onClick={cancelar} disabled={trabalhando}>
              Cancelar
            </button>
            <span className="espaco" />
            <button className="btn btn-perigo" onClick={confirmarImportacao} disabled={trabalhando}>
              {trabalhando ? 'Importando…' : 'Substituir tudo'}
            </button>
          </div>
        </Gaveta>
      )}
    </>
  )
}
