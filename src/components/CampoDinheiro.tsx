import { centavosParaTexto, textoParaCentavos } from '../utils/dinheiro'
import CampoNumerico from './CampoNumerico'

interface Props {
  valor: number // centavos
  rotulo: string // lido por leitores de tela, ex.: "Saldo de Nubank"
  aoSalvar: (centavos: number) => void
}

/** Campo de valor em reais (R$). Grava ao sair do campo ou ao apertar Enter. */
export default function CampoDinheiro({ valor, rotulo, aoSalvar }: Props) {
  return (
    <CampoNumerico
      valor={valor}
      rotulo={rotulo}
      prefixo="R$"
      formatar={centavosParaTexto}
      ler={textoParaCentavos}
      aoSalvar={aoSalvar}
    />
  )
}
