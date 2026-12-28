import type { ApoioManut, EquipamentoManut } from '../../../services/manutencaoApi';
import type { Opcao } from '../../../utils/moduloUtils';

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

export const numeroOM = (n: number) => String(n).padStart(6, '0');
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
