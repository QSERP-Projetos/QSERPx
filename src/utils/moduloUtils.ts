export type Opcao = { value: string; label: string };

export const SELECIONE: Opcao = { value: '', label: 'Selecione' };

export const rotulo = (opcoes: Opcao[], valor: unknown) => opcoes.find((o) => o.value === String(valor ?? ''))?.label ?? '';

const dois = (n: number) => String(n).padStart(2, '0');

export const formatarData = (d: Date) => `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}`;
export const hoje = (dias = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return formatarData(d);
};
export const horaAtual = () => {
  const d = new Date();
  return `${dois(d.getHours())}:${dois(d.getMinutes())}`;
};

/** dd/MM/yyyy + HH:mm em milissegundos; 0 quando vazio ou inválido. */
export const instante = (data: string, hora = '') => {
  const m = data?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return 0;
  const h = hora?.match(/^(\d{2}):(\d{2})/);
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), h ? Number(h[1]) : 0, h ? Number(h[2]) : 0).getTime();
};

export const validarPeriodo = (de: string, ate: string): string | null => {
  if (!instante(de)) return 'Informe a Data início.';
  if (!instante(ate)) return 'Informe a Data fim.';
  if (instante(de) > instante(ate)) return 'A Data início não pode ser maior que a Data fim.';
  return null;
};

export const juntarDataHora = (data: string, hora: string) => [data, hora].filter(Boolean).join(' ');
export const moeda = (v: number | null | undefined) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v ?? 0));
export const numero = (v: number | null | undefined, casas = 3) =>
  Number(v ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas });
export const mensagemErro = (e: unknown, padrao = 'Não foi possível concluir a operação.') => (e instanceof Error && e.message ? e.message : padrao);

export const baixarBlob = (blob: Blob, nome: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
