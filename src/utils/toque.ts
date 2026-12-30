/** Aparelho sem mouse (celular/tablet): a dica dos gráficos abre ao tocar, não ao passar o mouse. */
export function ehToque(): boolean {
  try {
    return window.matchMedia('(hover: none)').matches
  } catch {
    return false
  }
}
