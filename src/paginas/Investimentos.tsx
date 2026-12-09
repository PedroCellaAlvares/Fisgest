import { useEffect, useState } from 'react'
import {
  garantirSubtiposPadrao,
  garantirTiposPadrao,
  useContas,
  usePapeis,
  useSubtipos,
  useTiposPapel,
  type Papel,
  type TipoPapel,
} from '../db'
import Gaveta from '../components/Gaveta'
import FormPapel from './FormPapel'
import FormTipoPapel from './FormTipoPapel'

type Painel =
  | { tipo: 'tipo'; tipoPapel?: TipoPapel }
  | { tipo: 'papel'; papel?: Papel; tipoId?: number }
  | null

export default function Investimentos() {
  const [mostrarArquivados, setMostrarArquivados] = useState(false)
  const [painel, setPainel] = useState<Painel>(null)
  const tipos = useTiposPapel()
  const subtipos = useSubtipos()
  const papeis = usePapeis(mostrarArquivados)
  const contas = useContas(true)

  useEffect(() => {
    garantirTiposPadrao().then(garantirSubtiposPadrao)
  }, [])

  const fechar = () => setPainel(null)
  const contaDe = (p: Papel) => contas?.find((c) => c.id === p.contaId)?.nome
  const semTipos = tipos?.length === 0
  const semContas = contas !== undefined && !contas.some((c) => !c.arquivada)

  return (
    <>
      <header className="pagina-topo">
        <div>
          <h1>Investimentos</h1>
          <p>
            Cadastre os papéis que você tem. Quantidades e valores entram mês a mês, na tela de
            Meses.
          </p>
        </div>
        <div className="acoes">
          <button className="btn" onClick={() => setPainel({ tipo: 'tipo' })}>
            Novo tipo
          </button>
          <button
            className="btn btn-primario"
            disabled={semTipos || semContas}
            title={
              semTipos
                ? 'Crie um tipo primeiro'
                : semContas
                  ? 'Cadastre uma conta na tela Contas primeiro'
                  : undefined
            }
            onClick={() => setPainel({ tipo: 'papel' })}
          >
            Novo papel
          </button>
        </div>
      </header>

      {semContas && !semTipos && (
        <p className="erro" role="status">
          Para cadastrar papéis, primeiro cadastre a conta onde eles ficam (sua corretora, por
          exemplo) na tela Contas.
        </p>
      )}

      {semTipos && (
        <div className="vazio-grande">
          <h2>Comece por um tipo</h2>
          <p>
            Tipos agrupam os papéis, como “Ações”, “Renda fixa” ou “Cripto”. Depois é só adicionar
            os papéis dentro deles.
          </p>
          <button className="btn btn-primario" onClick={() => setPainel({ tipo: 'tipo' })}>
            Criar tipo
          </button>
        </div>
      )}

      {tipos?.map((t) => {
        const doGrupo = (papeis ?? [])
          .filter((p) => p.tipoId === t.id)
          .sort((a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR'))
        return (
          <section key={t.id} className="secao" style={{ ['--cor' as string]: t.cor }}>
            <div className="secao-topo">
              <h2>{t.nome}</h2>
              <span className="contagem">
                {doGrupo.length} {doGrupo.length === 1 ? 'papel' : 'papéis'}
              </span>
              <button
                className="btn btn-fantasma"
                onClick={() => setPainel({ tipo: 'tipo', tipoPapel: t })}
              >
                Editar tipo
              </button>
            </div>

            {doGrupo.length === 0 ? (
              <p className="secao-vazia">Nenhum papel aqui ainda.</p>
            ) : (
              <ul className="lista-contas">
                {doGrupo.map((papel) => (
                  <li key={papel.id} className={'conta-linha' + (papel.arquivado ? ' arquivada' : '')}>
                    <span className="nome">{papel.codigo}</span>
                    {contaDe(papel) ? (
                      <span className="selo">{contaDe(papel)}</span>
                    ) : (
                      <span className="selo aviso">Sem conta</span>
                    )}
                    {papel.subtipoId !== undefined && (
                      <span className="selo">
                        {subtipos?.find((s) => s.id === papel.subtipoId)?.nome}
                      </span>
                    )}
                    {papel.dolarizado && <span className="selo dolar">Dolarizado</span>}
                    <span className="selo">
                      {papel.modoValor === 'unitario' ? 'Preço por unidade' : 'Valor total'}
                    </span>
                    {papel.arquivado && <span className="selo">Arquivado</span>}
                    <button
                      className="btn btn-fantasma"
                      onClick={() => setPainel({ tipo: 'papel', papel })}
                    >
                      Editar
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="secao-rodape">
              <button
                className="btn btn-fantasma"
                onClick={() => setPainel({ tipo: 'papel', tipoId: t.id })}
              >
                + Adicionar papel
              </button>
            </div>
          </section>
        )
      })}

      {!semTipos && (
        <label className="opcao-arquivadas">
          <input
            type="checkbox"
            checked={mostrarArquivados}
            onChange={(e) => setMostrarArquivados(e.target.checked)}
          />
          Mostrar papéis arquivados
        </label>
      )}

      {painel?.tipo === 'tipo' && (
        <Gaveta titulo={painel.tipoPapel ? 'Editar tipo' : 'Novo tipo'} aoFechar={fechar}>
          <FormTipoPapel
            key={painel.tipoPapel?.id ?? 'novo'}
            tipo={painel.tipoPapel}
            aoConcluir={fechar}
          />
        </Gaveta>
      )}

      {painel?.tipo === 'papel' && tipos && subtipos && contas && (
        <Gaveta titulo={painel.papel ? 'Editar papel' : 'Novo papel'} aoFechar={fechar}>
          <FormPapel
            key={painel.papel?.id ?? 'novo'}
            papel={painel.papel}
            tipos={tipos}
            subtipos={subtipos}
            contas={contas}
            tipoInicial={painel.tipoId}
            aoConcluir={fechar}
          />
        </Gaveta>
      )}
    </>
  )
}
