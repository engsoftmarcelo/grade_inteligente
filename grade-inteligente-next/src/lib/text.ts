/** Normaliza para busca: sem acentos, sem caixa, sem espaços nas pontas. */
export function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}
