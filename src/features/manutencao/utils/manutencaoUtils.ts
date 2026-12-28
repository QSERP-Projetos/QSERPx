import type { ApoioManut, EquipamentoManut } from '../../../services/manutencaoApi';

export type Opcao = { value: string; label: string };

export const SELECIONE: Opcao = { value: '', label: 'Selecione' };

export const PRIORIDADES: Opcao[] = [
  { value: '1', label: 'Baixa' },
  { value: '2', label: 'Média' },
  { value: '3', label: 'Alta' },
];

export const SITUACOES_ORDEM: Opcao[] = [
  { value: '0,1,2', label: 'Em aberto' },
  { value: '', label: 'Todas' },
  { value: '0', label: 'Pendente' },
  { value: '1', label: 'Impresso' },
  { value: '2', label: 'Em execução' },
  { value: '6', label: 'Finalizada' },
  { value: '8', label: 'Encerrada' },
  { value: '9', label: 'Cancelada' },
];

export const TIPOS_ATIVIDADE: Opcao[] = [
  { value: '1', label: 'Manutenção' },
  { value: '2', label: 'Regulagem' },
  { value: '3', label: 'Serviço externo' },
];

export const TIPOS_CREDITO: Opcao[] = [
  { value: '1', label: 'Quantidade' },
  { value: '2', label: 'Horas' },
];

export const TURNOS: Opcao[] = [
  { value: 'U', label: 'Turno único' },
  { value: '1', label: 'Turno 1' },
  { value: '2', label: 'Turno 2' },
  { value: '3', label: 'Turno 3' },
];

export const POSICOES: Opcao[] = [
  { value: '1', label: 'Início da produção' },
  { value: '2', label: 'Fim da produção' },
];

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
export const numeroOM = (n: number) => String(n).padStart(6, '0');
export const moeda = (v: number | null | undefined) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v ?? 0));
export const numero = (v: number | null | undefined, casas = 3) =>
  Number(v ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas });
export const mensagemErro = (e: unknown, padrao = 'Não foi possível concluir a operação.') => (e instanceof Error && e.message ? e.message : padrao);

export const opcoesEquipamentos = (lista: EquipamentoManut[]): Opcao[] =>
  lista.map((e) => ({ value: e.num_Ident, label: `${e.num_Ident} - ${e.descricao_Portug}` }));
export const opcoesTecnicos = (apoio: ApoioManut): Opcao[] => apoio.tecnicos.map((t) => ({ value: t.num_Registro, label: `${t.num_Registro} - ${t.nome_Func}` }));
export const opcoesTipos = (apoio: ApoioManut, tipoPlano?: number): Opcao[] =>
  apoio.tipos_Plano
    .filter((t) => t.ativo && (!tipoPlano || t.tipo_Plano === tipoPlano))
    .map((t) => ({ value: String(t.codigo_Tipo_Plano_Manut), label: t.descricao_Plano }));
export const opcoesAtividades = (apoio: ApoioManut): Opcao[] =>
  apoio.atividades.filter((a) => a.ativo).map((a) => ({ value: String(a.codigo_Atividade), label: a.descricao_Atividade }));
/** Planos são cadastrados por material: uma opção por código, mesmo com várias máquinas iguais. */
export const opcoesMateriaisMaquina = (apoio: ApoioManut): Opcao[] => {
  const mapa = new Map<string, string>();
  apoio.equipamentos.forEach((e) => mapa.set(e.codigo_Material, e.descricao_Portug));
  return [...mapa].map(([value, d]) => ({ value, label: `${value} - ${d}` }));
};

export const baixarBlob = (blob: Blob, nome: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
