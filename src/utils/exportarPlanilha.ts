/** Gera um .xlsx com uma aba. A biblioteca só é carregada quando o usuário exporta. */
export async function exportarPlanilha(arquivo: string, aba: string, linhas: Array<Record<string, string | number>>) {
  const XLSX = await import('xlsx');
  const livro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(livro, XLSX.utils.json_to_sheet(linhas), aba);
  XLSX.writeFile(livro, `${arquivo}.xlsx`);
}
