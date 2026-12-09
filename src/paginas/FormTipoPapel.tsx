import { useState } from "react";
import {
  apagarTipoPapel,
  criarTipoPapel,
  editarTipoPapel,
  type TipoPapel,
} from "../db";
import SeletorCor from "../components/SeletorCor";
import SubtiposDoTipo from "./SubtiposDoTipo";
import { PALETA } from "../utils/cores";

interface Props {
  tipo?: TipoPapel; // se vier, estamos editando
  aoConcluir: () => void;
}

export default function FormTipoPapel({ tipo, aoConcluir }: Props) {
  const [nome, setNome] = useState(tipo?.nome ?? "");
  const [cor, setCor] = useState<string>(tipo?.cor ?? PALETA[3].hex);
  const [erro, setErro] = useState("");
  const [confirmando, setConfirmando] = useState(false);

  async function executar(acao: () => Promise<unknown>) {
    setErro("");
    try {
      await acao();
      aoConcluir();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
      setConfirmando(false);
    }
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    executar(() =>
      tipo
        ? editarTipoPapel(tipo.id, { nome, cor })
        : criarTipoPapel(nome, cor),
    );
  }

  return (
    <>
      <form onSubmit={salvar}>
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        <div className="campo">
          <label htmlFor="tipo-nome">Nome do tipo</label>
          <input
            id="tipo-nome"
            type="text"
            value={nome}
            placeholder="Ex.: Ações, Previdência, Fundos"
            onChange={(e) => setNome(e.target.value)}
          />
        </div>

        <div className="campo">
          <span className="rotulo">Cor</span>
          <SeletorCor valor={cor} aoMudar={setCor} rotulo="Cor do tipo" />
        </div>

        <div className="form-rodape">
          <button type="submit" className="btn btn-primario">
            Salvar
          </button>
          <button type="button" className="btn" onClick={aoConcluir}>
            Cancelar
          </button>
          {tipo && <span className="espaco" />}
          {tipo &&
            (confirmando ? (
              <button
                type="button"
                className="btn btn-perigo"
                onClick={() => executar(() => apagarTipoPapel(tipo.id))}
              >
                Confirmar: apagar tipo
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-perigo"
                onClick={() => setConfirmando(true)}
              >
                Apagar
              </button>
            ))}
        </div>
      </form>
      {tipo && <SubtiposDoTipo tipoId={tipo.id} />}
    </>
  );
}
