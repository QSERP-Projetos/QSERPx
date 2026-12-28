import apiManager, { ApiCallType } from './apiManager';
import { GlobalConfig } from './globalConfig';
import { getApiErrorMessage } from '../utils/getApiErrorMessage';

/** API do módulo de manutenção. Datas trafegam em dd/MM/yyyy e horas em HH:mm. */

// ---------------------------------------------------------------- Apoio
export type EquipamentoManut = {
  num_Ident: string;
  codigo_Material: string;
  descricao_Portug: string;
  situacao_Uso: number;
  descricao_Situacao_Uso: string;
  num_Ident_Estrutura: string | null;
  /** M máquina, E equipamento. */
  tipo_Ident: string;
};
export type TecnicoManut = { num_Registro: string; nome_Func: string };
export type TipoPlanoManut = {
  codigo_Tipo_Plano_Manut: number;
  descricao_Plano: string;
  ativo: boolean;
  /** 1 normal, 2 rotineiro. */
  tipo_Plano: number;
  /** 1 semanal, 2 quinzenal, 3 mensal, 4 sem dia preferido. */
  tipo_Agenda: number | null;
  dia_Preferido: number | null;
  hora_De: string;
  hora_Ate: string;
};
export type AtividadeManut = {
  codigo_Atividade: number;
  descricao_Atividade: string;
  /** 1 manutenção, 2 regulagem, 3 externa. */
  tipo_Atividade: number;
  descricao_Detalhada: string | null;
  ativo: boolean;
};
export type MotivoRetirada = { codigo_Motivo: number; descricao_Motivo: string; destino_Peca: number; ativo: boolean };
export type ParametrosManut = { ratear_Periodo: boolean; validacao_Credito_Uso: boolean; separar_Material: boolean };
export type ApoioManut = {
  equipamentos: EquipamentoManut[];
  tecnicos: TecnicoManut[];
  tipos_Plano: TipoPlanoManut[];
  atividades: AtividadeManut[];
  motivos_Retirada: MotivoRetirada[];
  parametros: ParametrosManut;
};
export type MaterialManut = {
  codigo_Material: string;
  descricao_Portug: string;
  unidade_Medida: string | null;
  controlar_Lote: boolean;
  controlar_Estoque: boolean;
  controle_Serial: boolean;
};
export type LoteManut = { codigo_Lote: string; codigo_Local: number; endereco_Local: string | null; quantidade: number; separado: boolean };

// ---------------------------------------------------------------- Ordens
export type OrdemManutLinha = {
  num_Ordem: number;
  num_Ident: string;
  codigo_Material: string;
  descricao_Portug: string;
  num_Plano: number | null;
  codigo_Tipo_Plano_Manut: number | null;
  descricao_Plano: string | null;
  planejada: boolean;
  num_Registro_Tecnico: string | null;
  nome_Tecnico: string | null;
  aberto_Por: string | null;
  motivo_Abertura: string | null;
  data_Abertura: string;
  hora_Abertura: string;
  data_Previsao_Inicio: string;
  hora_Previsao_Inicio: string;
  data_Previsao_Termino: string;
  hora_Previsao_Termino: string;
  situacao_Ordem: number;
  descricao_Situacao: string;
  situacao_Final: number | null;
  prioridade_Atendimento: number | null;
  prioridade: string;
  custo_Total: number | null;
  descricao_Problema: string | null;
  descricao_Plano_Acao: string | null;
  data_Prazo_Acao: string;
  responsavel_Acao: string | null;
  situacao_Uso: number;
  descricao_Situacao_Uso: string;
  qtd_Apontamentos: number;
  tem_Apont_Pendente: boolean;
  horas_Para_Inicio: number | null;
  horas_Manutencao: number | null;
};
export type PlanoItemMaterial = { codigo_Material: string; descricao_Portug: string; qtd_Material: number; unidade_Medida: string | null };
export type PlanoItem = {
  num_Item: number;
  codigo_Atividade: number;
  descricao_Atividade: string;
  tipo_Atividade: number;
  descricao_Detalhada: string | null;
  descricao_Item: string | null;
  turno_Normal: boolean;
  turno_A: boolean;
  turno_B: boolean;
  turno_C: boolean;
  /** 1 início, 2 fim da produção. */
  posicao_Item: number | null;
  valor_Regulagem_Min: number | null;
  valor_Regulagem_Max: number | null;
  apont_Controlado: boolean;
  observacao_Item: string | null;
  materiais: PlanoItemMaterial[];
};
export type ApontMaterial = {
  codigo_Material: string;
  descricao_Portug: string;
  codigo_Lote: string | null;
  codigo_Local: number | null;
  endereco_Local: string | null;
  qtd_Utilizada: number;
  unidade_Medida: string | null;
};
export type ApontIdent = {
  num_Ident: string;
  descricao_Portug: string;
  /** 1 retirado, 2 adicionado, 3 equipamento auxiliar. */
  tipo_Movimento: number;
  codigo_Motivo_Retirada: number | null;
  minutos_Utilizados: number | null;
  unidades_Utilizados: number | null;
};
export type ApontamentoManut = {
  num_Apont: number;
  num_Item: number | null;
  codigo_Atividade: number;
  descricao_Atividade: string | null;
  tipo_Atividade: number;
  num_Registro_Tecnico: string | null;
  nome_Tecnico: string | null;
  data_Inicio: string;
  hora_Inicio: string;
  data_Fim: string;
  hora_Fim: string;
  descricao_Manutencao: string | null;
  observacoes_Apont: string | null;
  valor_Regulado_Encontrado: number | null;
  valor_Regulado: number | null;
  periodo_Quebrado: boolean;
  custo_Apont: number | null;
  /** 0 pendente, 1 confirmado. */
  situacao_Apont: number;
  apontado_Por: string | null;
  materiais: ApontMaterial[];
  idents: ApontIdent[];
  arquivos: Array<{ codigo_Arquivo: number; nome_Arquivo: string }>;
};
export type OrdemManutDetalhe = Omit<
  OrdemManutLinha,
  'prioridade' | 'qtd_Apontamentos' | 'tem_Apont_Pendente' | 'horas_Para_Inicio' | 'horas_Manutencao'
> & {
  num_Revisao: number | null;
  creditos_Uso_Plano: number | null;
  observacao_Plano: string | null;
  descricao_Origem: string;
  observacao_Ordem: string | null;
  cancelado_Por: string | null;
  data_Cancelado: string;
  itens: PlanoItem[];
  componentes: Array<{ num_Ident: string; descricao_Portug: string }>;
  apontamentos: ApontamentoManut[];
  requisicoes: Array<{ tipo: string; num_Requisicao: number; data: string; situacao: number | null }>;
  parametros: ParametrosManut;
};
export type PlanoDaMaquina = { num_Plano: number; descricao_Plano: string; num_Revisao: number; qtd_Horas_Manut: number | null; tipo_Plano: number };
export type FiltroOrdensManut = {
  tipo?: 'C' | 'P' | '';
  situacoes?: string;
  numOrdem?: string;
  numIdent?: string;
  numTecnico?: string;
  dataDe?: string;
  dataAte?: string;
};
export type AcaoOrdemManut = 'imprimir' | 'cancelar' | 'encerrar' | 'reabrir' | 'bloquear' | 'liberar';
export type AbrirOrdemPayload = {
  num_Ident: string;
  planejada: boolean;
  solicitacao: boolean;
  num_Plano?: number | null;
  motivo_Abertura?: string;
  data_Abertura?: string;
  hora_Abertura?: string;
  data_Previsao_Inicio?: string;
  hora_Previsao_Inicio?: string;
  prioridade?: number | null;
  maquina_Parada?: boolean;
};
export type ApontamentoPayload = {
  num_Ordem: number;
  num_Apont?: number | null;
  num_Item?: number | null;
  codigo_Atividade: number;
  num_Registro_Tecnico?: string | null;
  codigo_Tipo_Plano_Manut?: number | null;
  data_Inicio?: string;
  hora_Inicio?: string;
  data_Fim?: string;
  hora_Fim?: string;
  descricao_Manutencao?: string;
  observacoes_Apont?: string;
  valor_Regulado_Encontrado?: number | null;
  valor_Regulado?: number | null;
  periodo_Quebrado: boolean;
  custo_Apont?: number | null;
  confirmar: boolean;
  finalizar_OM: boolean;
  destino_Manut?: number | null;
  creditos_Uso?: number | null;
  materiais: Array<{ codigo_Material: string; codigo_Lote?: string | null; codigo_Local?: number | null; qtd_Utilizada: number }>;
  idents: Array<{
    num_Ident: string;
    tipo_Movimento: number;
    codigo_Motivo_Retirada?: number | null;
    minutos_Utilizados?: number | null;
    unidades_Utilizados?: number | null;
  }>;
};
export type RequisicaoPayload = {
  tipo: 'material' | 'compra' | 'servico';
  observacao?: string;
  data_Necessidade?: string;
  itens?: Array<{ codigo_Material: string; quantidade: number }>;
  descricao_Servico?: string;
  qtd_Servico?: number;
  unid_Servico?: string;
};

// ---------------------------------------------------------------- Planos
export type PlanoManutLinha = {
  num_Plano: number;
  codigo_Material: string;
  descricao_Portug: string;
  codigo_Tipo_Plano_Manut: number;
  descricao_Plano: string;
  tipo_Plano: number;
  num_Revisao: number;
  data_Plano: string;
  qtd_Horas_Manut: number | null;
  creditos_Uso: number;
  /** 1 em elaboração, 3 ativo, 9 inativo. */
  situacao_Plano: number;
  descricao_Situacao: string;
  qtd_Itens: number;
};
export type PlanoManutDetalhe = Omit<PlanoManutLinha, 'qtd_Itens'> & {
  observacao_Plano: string | null;
  pode_Alterar: boolean;
  itens: PlanoItem[];
};
export type PlanoPayload = {
  num_Plano?: number | null;
  codigo_Material: string;
  codigo_Tipo_Plano_Manut: number;
  qtd_Horas_Manut: number;
  observacao_Plano?: string;
  situacao_Plano: number;
  creditos_Uso: number;
  inativar_Revisao_Anterior: boolean;
  itens: Array<
    Omit<PlanoItem, 'num_Item' | 'descricao_Atividade' | 'tipo_Atividade' | 'descricao_Detalhada' | 'materiais'> & {
      materiais: Array<{ codigo_Material: string; qtd_Material: number; unidade_Medida: string | null }>;
    }
  >;
};

// ---------------------------------------------------------------- Planejamento
export type AgendaLinha = {
  num_Ident: string;
  num_Agenda: number;
  descricao_Portug: string;
  num_Plano: number;
  descricao_Plano: string;
  data_De: string;
  hora_De: string;
  data_Ate: string;
  hora_Ate: string;
  atrasada: boolean;
};
export type AgendaCalculada = Omit<AgendaLinha, 'num_Agenda' | 'atrasada'> & { datas_Agendadas: string[]; ordens_Abertas: number[] };
export type AgendaChave = { num_Ident: string; num_Agenda: number };
export type MaterialPrevisto = {
  codigo_Material: string;
  descricao_Portug: string;
  unid_Medida: string | null;
  qtd_Disponivel: number;
  qtd_Total_Planos: number;
};
export type AgendaMaquina = {
  num_Agenda: number;
  data_De: string;
  hora_De: string;
  data_Ate: string;
  hora_Ate: string;
  tipo_Agenda: number;
  descricao: string;
  descricao_Plano: string | null;
};
export type CreditoMonitor = {
  num_Ident: string;
  codigo_Material: string;
  descricao_Portug: string;
  codigo_Tipo_Plano_Manut: number;
  descricao_Plano: string;
  tipo_Credito_Uso: number;
  credito_Por_Uni: number;
  credito_Uso_Inicial: number;
  credito_Uso_Gasto: number;
  perc_Gasto: number;
  data_Credito_Inicial: string;
  data_Previsao: string;
  aviso: string | null;
};
export type CreditoMaterial = {
  num_Ident: string;
  descricao_Portug: string;
  tipo_Credito_Uso: number | null;
  credito_Por_Uni: number | null;
  credito_Uso_Inicial: number | null;
  credito_Uso_Gasto: number | null;
  data_Credito_Inicial: string;
};
export type MovimentoCredito = {
  num_Movimento: number;
  data_Movimento: string;
  descricao_Plano: string | null;
  descricao_Movimento: string;
  sobre: string;
  credito_Uso_Movimento: number;
  credito_Resultante: number;
  num_Documento: string | null;
  codigo_Usuario: string | null;
};
export type UsoIdent = {
  num_Ident: string;
  num_Agenda: number;
  descricao_Portug: string;
  data_Inicio: string;
  hora_Inicio: string;
  data_Fim: string;
  hora_Fim: string;
  quantidade: number | null;
  num_Documento: string | null;
};

// ---------------------------------------------------------------- Rotineira
export type RotineiraLinha = {
  num_Plano: number;
  num_Apont: number;
  num_Ident: string;
  descricao_Portug: string;
  descricao_Plano: string;
  nome_Tecnico: string | null;
  data_Inicio: string;
  hora_Inicio: string;
  data_Fim: string;
  hora_Fim: string;
  posicao_Apont: number;
  turno_Apont: string;
  custo_Apont: number | null;
  itens: Array<{
    num_Item: number;
    descricao_Atividade: string;
    descricao_Item: string | null;
    data_Inicio: string;
    hora_Inicio: string;
    data_Fim: string;
    hora_Fim: string;
    manutencao_Ok: boolean;
  }>;
};
export type RotineiraItens = { num_Plano: number; num_Revisao: number; qtd_Horas_Manut: number | null; ratear_Periodo: boolean; itens: PlanoItem[] };
export type RotineiraPayload = {
  num_Ident: string;
  num_Plano: number;
  posicao_Apont: number;
  turno_Apont: string;
  num_Registro_Tecnico: string;
  data_Inicio?: string;
  hora_Inicio?: string;
  data_Fim?: string;
  hora_Fim?: string;
  itens: Array<{ num_Item: number; manutencao_Ok: boolean; data_Inicio?: string; hora_Inicio?: string; data_Fim?: string; hora_Fim?: string }>;
};

// ---------------------------------------------------------------- Custos e indicadores
export type CustoManut = {
  tipo_Manutencao: string;
  documento: string;
  num_Ident: string;
  descricao_Portug: string;
  tipo_Material: string | null;
  descricao_Atividade: string | null;
  descricao_Plano: string | null;
  nome_Tecnico: string | null;
  data_Inicio: string;
  data_Fim: string;
  custo_Materiais: number;
  custo_Total: number;
};
export type IndicadorManut = {
  num_Ident: string;
  descricao_Portug: string;
  tipo_Material: string | null;
  tempo_Total: number;
  tempo_Disponivel: number;
  perc_Disponivel: number;
  tempo_Reparos: number;
  qtd_Reparos: number;
  perc_Falha: number;
  tempo_Planejado: number;
  perc_Planejado: number;
  mtbf: number;
  mttr: number;
};

type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';
type Mensagem = { message: string };

async function chamar<T>(metodo: Metodo, caminho: string, erro: string, dados: Record<string, unknown> = {}): Promise<T> {
  const baseUrl = GlobalConfig.getBaseUrl().replace(/\/+$/, '');
  const token = GlobalConfig.getJwToken();
  const codigoEmpresa = Number(GlobalConfig.getCodEmpresa() || 0);
  if (!baseUrl || !token || !codigoEmpresa) throw new Error('Informações de sessão não encontradas.');

  const sessao = { codigo_Empresa: codigoEmpresa, usuario: GlobalConfig.getUsuario() || '' };
  const naUrl = metodo === 'GET' || metodo === 'DELETE';
  const params: Record<string, unknown> = {};
  if (naUrl) {
    Object.entries({ ...sessao, ...dados }).forEach(([chave, valor]) => {
      if (valor !== undefined && valor !== null && valor !== '') params[chave] = valor;
    });
  }
  const resp = await apiManager.makeApiCall<T>(
    `${baseUrl}/api/v1/${caminho}`,
    ApiCallType[metodo],
    { Authorization: `Bearer ${token}` },
    params,
    naUrl ? null : { ...dados, ...sessao },
    { timeoutMs: 120000 },
  );
  if (!resp.succeeded) throw new Error(getApiErrorMessage({ ...resp, jsonBody: resp.jsonBody?.message ? { message: resp.jsonBody.message } : resp.jsonBody }, erro));
  return resp.data;
}

export const obterApoioManut = () => chamar<ApoioManut>('GET', 'Manutencao/Apoio', 'Erro ao carregar os cadastros da manutenção.');
export const pesquisarMateriaisManut = (termo: string) => chamar<MaterialManut[]>('GET', 'Manutencao/Materiais', 'Erro ao pesquisar materiais.', { termo });
export const listarLotesManut = (codigo_Material: string, num_Ordem?: number) =>
  chamar<LoteManut[]>('GET', 'Manutencao/Lotes', 'Erro ao listar lotes.', { codigo_Material, num_Ordem });

export const listarOrdensManut = (f: FiltroOrdensManut) =>
  chamar<OrdemManutLinha[]>('GET', 'OrdensManut/Lista', 'Erro ao carregar ordens de manutenção.', {
    tipo: f.tipo,
    situacoes: f.situacoes,
    num_Ordem: f.numOrdem,
    num_Ident: f.numIdent,
    num_Tecnico: f.numTecnico,
    data_De: f.dataDe,
    data_Ate: f.dataAte,
  });
export const obterOrdemManut = (num: number) => chamar<OrdemManutDetalhe>('GET', `OrdensManut/${num}`, 'Erro ao carregar a ordem de manutenção.');
export const listarPlanosDaMaquina = (num_Ident: string) =>
  chamar<PlanoDaMaquina[]>('GET', 'OrdensManut/Planos', 'Erro ao carregar os planos da máquina.', { num_Ident });
export const abrirOrdemManut = (dados: AbrirOrdemPayload) =>
  chamar<Mensagem & { num_Ordem: number }>('POST', 'OrdensManut/Abrir', 'Erro ao abrir ordem de manutenção.', dados);
export const atualizarOrdemManut = (
  num: number,
  dados: {
    num_Registro_Tecnico?: string;
    codigo_Tipo_Plano_Manut?: number | null;
    descricao_Problema?: string;
    observacao_Ordem?: string;
    data_Previsao_Termino?: string;
    hora_Previsao_Termino?: string;
    prioridade?: number | null;
  },
) => chamar<Mensagem>('PUT', `OrdensManut/${num}`, 'Erro ao alterar ordem de manutenção.', dados);
export const alterarSituacaoOrdemManut = (num: number, acao: AcaoOrdemManut) =>
  chamar<Mensagem>('PUT', `OrdensManut/${num}/Situacao`, 'Erro ao alterar a situação da ordem de manutenção.', { acao });
export const salvarPlanoAcaoManut = (
  num: number,
  dados: { descricao_Problema: string; descricao_Plano_Acao: string; data_Prazo_Acao: string; responsavel_Acao: string },
) => chamar<Mensagem>('PUT', `OrdensManut/${num}/PlanoAcao`, 'Erro ao salvar o plano de ação.', dados);
export const criarRequisicaoManut = (num: number, dados: RequisicaoPayload) =>
  chamar<Mensagem & { num_Requisicao: number }>('POST', `OrdensManut/${num}/Requisicoes`, 'Erro ao gerar requisição.', dados);
export const gravarApontamentoManut = (dados: ApontamentoPayload) =>
  chamar<{ num_Apont: number; confirmado: boolean; ordem_Finalizada: boolean }>('POST', 'OrdensManut/ApontamentoCompleto', 'Erro ao gravar apontamento.', dados);
export const estornarApontamentoManut = (num_Ordem: number, num_Apont: number) =>
  chamar<Mensagem>('PUT', 'OrdensManut/Apontamentos/Estornar', 'Erro ao estornar apontamento.', { num_Ordem, num_Apont });
export const excluirApontamentoManut = (num_Ordem: number, num_Apont: number) =>
  chamar<Mensagem>('PUT', 'OrdensManut/Apontamentos/Excluir', 'Erro ao excluir apontamento.', { num_Ordem, num_Apont });
export const anexarArquivoManut = (num_Ordem: number, num_Apont: number, nome_Arquivo: string, conteudo_Base64: string) =>
  chamar<Mensagem>('POST', 'OrdensManut/Apontamentos/Arquivos', 'Erro ao anexar arquivo.', { num_Ordem, num_Apont, nome_Arquivo, conteudo_Base64 });
export const excluirArquivoManut = (ordem: number, apont: number, arquivo: number) =>
  chamar<Mensagem>('DELETE', `OrdensManut/${ordem}/Apontamentos/${apont}/Arquivos/${arquivo}`, 'Erro ao excluir arquivo.');
export async function baixarArquivoManut(ordem: number, arquivo: number): Promise<Blob> {
  const resp = await apiManager.makeApiCall<Blob>(
    `${GlobalConfig.getBaseUrl().replace(/\/+$/, '')}/api/v1/OrdensManut/${ordem}/Arquivos/${arquivo}`,
    ApiCallType.GET,
    { Authorization: `Bearer ${GlobalConfig.getJwToken()}` },
    { codigo_Empresa: Number(GlobalConfig.getCodEmpresa() || 0) },
    null,
    { responseType: 'blob', timeoutMs: 120000 },
  );
  if (!resp.succeeded || !(resp.data instanceof Blob)) throw new Error('Erro ao baixar arquivo.');
  return resp.data;
}

export const salvarTipoPlanoManut = (dados: Omit<TipoPlanoManut, 'codigo_Tipo_Plano_Manut'> & { codigo_Tipo_Plano_Manut: number | null }) =>
  chamar<Mensagem>('POST', 'Manutencao/TiposPlano', 'Erro ao salvar tipo de plano.', dados);
export const excluirTipoPlanoManut = (codigo: number) => chamar<Mensagem>('DELETE', `Manutencao/TiposPlano/${codigo}`, 'Erro ao excluir tipo de plano.');
export const salvarAtividadeManut = (dados: Omit<AtividadeManut, 'codigo_Atividade'> & { codigo_Atividade: number | null }) =>
  chamar<Mensagem>('POST', 'Manutencao/Atividades', 'Erro ao salvar atividade.', dados);
export const excluirAtividadeManut = (codigo: number) => chamar<Mensagem>('DELETE', `Manutencao/Atividades/${codigo}`, 'Erro ao excluir atividade.');
export const salvarMotivoRetirada = (dados: Omit<MotivoRetirada, 'codigo_Motivo'> & { codigo_Motivo: number | null }) =>
  chamar<Mensagem>('POST', 'Manutencao/MotivosRetirada', 'Erro ao salvar motivo de retirada.', dados);
export const excluirMotivoRetirada = (codigo: number) =>
  chamar<Mensagem>('DELETE', `Manutencao/MotivosRetirada/${codigo}`, 'Erro ao excluir motivo de retirada.');
export const salvarParametrosManut = (dados: ParametrosManut) => chamar<Mensagem>('PUT', 'Manutencao/Parametros', 'Erro ao salvar parâmetros.', dados);

export const listarPlanosManut = () => chamar<PlanoManutLinha[]>('GET', 'Manutencao/Planos', 'Erro ao carregar planos de manutenção.');
export const obterPlanoManut = (num: number) => chamar<PlanoManutDetalhe>('GET', `Manutencao/Planos/${num}`, 'Erro ao carregar o plano de manutenção.');
export const salvarPlanoManut = (dados: PlanoPayload) =>
  chamar<Mensagem & { num_Plano: number }>('POST', 'Manutencao/Planos', 'Erro ao salvar plano de manutenção.', dados);
export const alterarSituacaoPlanoManut = (num: number, ativar: boolean) =>
  chamar<Mensagem>('PUT', `Manutencao/Planos/${num}/Situacao`, 'Erro ao alterar a situação do plano.', { ativar });
export const duplicarPlanoManut = (num: number, codigo_Material_Para: string, codigo_Tipo_Plano_Manut_Para: number) =>
  chamar<Mensagem & { num_Plano: number }>('POST', `Manutencao/Planos/${num}/Duplicar`, 'Erro ao duplicar plano de manutenção.', {
    codigo_Material_Para,
    codigo_Tipo_Plano_Manut_Para,
  });
export const excluirPlanoManut = (num: number, confirmar_Creditos: boolean) =>
  chamar<Mensagem & { confirmar: boolean }>('DELETE', `Manutencao/Planos/${num}`, 'Erro ao excluir plano de manutenção.', { confirmar_Creditos });

export const listarAgendasManut = (data_De: string, data_Ate: string, codigo_Tipo_Plano_Manut?: string) =>
  chamar<AgendaLinha[]>('GET', 'Manutencao/Agenda', 'Erro ao carregar agendas.', { data_De, data_Ate, codigo_Tipo_Plano_Manut });
export const calcularAgendaManut = (data_De: string, data_Ate: string, codigo_Tipo_Plano_Manut: number | null) =>
  chamar<{ agendas: AgendaCalculada[]; avisos: string[] }>('POST', 'Manutencao/Agenda/Calcular', 'Erro ao calcular agenda.', {
    data_De,
    data_Ate,
    codigo_Tipo_Plano_Manut,
  });
export const confirmarAgendaManut = (agendas: Array<Omit<AgendaLinha, 'num_Agenda' | 'atrasada' | 'descricao_Portug' | 'descricao_Plano'>>, substituir: boolean) =>
  chamar<{ gravadas: number; ignoradas: string[] }>('POST', 'Manutencao/Agenda/Confirmar', 'Erro ao confirmar agenda.', { agendas, substituir });
export const alterarAgendaManut = (dados: AgendaChave & { data_De: string; hora_De: string; data_Ate: string; hora_Ate: string }) =>
  chamar<Mensagem>('PUT', 'Manutencao/Agenda', 'Erro ao alterar agenda.', dados);
export const excluirAgendasManut = (agendas: AgendaChave[]) =>
  chamar<Mensagem>('POST', 'Manutencao/Agenda/Excluir', 'Erro ao excluir agendas.', { agendas });
export const preverMateriaisManut = (agendas: AgendaChave[]) =>
  chamar<MaterialPrevisto[]>('POST', 'Manutencao/Agenda/Materiais', 'Erro ao prever materiais.', { agendas });
export const gerarOrdensManut = (agendas: AgendaChave[], gerar_Requisicao: boolean, materiais: Array<{ codigo_Material: string; quantidade: number }>) =>
  chamar<{ ordens: number[]; requisicoes: string[] }>('POST', 'Manutencao/Agenda/GerarOrdens', 'Erro ao gerar ordens de manutenção.', {
    agendas,
    gerar_Requisicao,
    materiais: gerar_Requisicao ? materiais : null,
  });
export const listarAgendaMaquina = (num_Ident: string, data_De: string, data_Ate: string) =>
  chamar<AgendaMaquina[]>('GET', 'Manutencao/Agenda/Maquina', 'Erro ao carregar a agenda da máquina.', { num_Ident, data_De, data_Ate });

export const monitorarCreditos = () => chamar<CreditoMonitor[]>('GET', 'Manutencao/Creditos/Monitor', 'Erro ao carregar créditos de uso.');
export const listarCreditosMaterial = (codigo_Material: string, codigo_Tipo_Plano_Manut: number) =>
  chamar<CreditoMaterial[]>('GET', 'Manutencao/Creditos', 'Erro ao carregar créditos de uso.', { codigo_Material, codigo_Tipo_Plano_Manut });
export const alterarCreditos = (
  codigo_Tipo_Plano_Manut: number,
  itens: Array<{ num_Ident: string; tipo_Credito_Uso: number; credito_Por_Uni: number; credito_Uso_Inicial: number; data_Credito_Inicial: string }>,
) => chamar<Mensagem>('PUT', 'Manutencao/Creditos', 'Erro ao alterar créditos de uso.', { codigo_Tipo_Plano_Manut, itens });
export const listarMovimentosCredito = (num_Ident: string, data_De: string, data_Ate: string) =>
  chamar<MovimentoCredito[]>('GET', 'Manutencao/Creditos/Movimentos', 'Erro ao carregar movimentos.', { num_Ident, data_De, data_Ate });
export const listarUsos = (num_Ident: string, data_De: string, data_Ate: string) =>
  chamar<UsoIdent[]>('GET', 'Manutencao/Usos', 'Erro ao carregar apontamentos de uso.', { num_Ident, data_De, data_Ate });
export const apontarUso = (dados: {
  num_Ident: string;
  data_Inicio: string;
  hora_Inicio: string;
  data_Fim: string;
  hora_Fim: string;
  quantidade: number | null;
  documento: string;
}) => chamar<Mensagem>('POST', 'Manutencao/Usos', 'Erro ao apontar uso.', dados);
export const estornarUso = (num_Ident: string, num_Agenda: number) =>
  chamar<Mensagem>('PUT', 'Manutencao/Usos/Estornar', 'Erro ao estornar apontamento de uso.', { num_Ident, num_Agenda });

export const listarRotineiras = (data_De: string, data_Ate: string, num_Ident?: string) =>
  chamar<RotineiraLinha[]>('GET', 'Manutencao/Rotineira', 'Erro ao carregar manutenções rotineiras.', { data_De, data_Ate, num_Ident });
export const obterItensRotineira = (num_Ident: string, posicao: number, turno: string) =>
  chamar<RotineiraItens>('GET', 'Manutencao/Rotineira/Itens', 'Erro ao carregar itens da manutenção rotineira.', { num_Ident, posicao, turno });
export const gravarRotineira = (dados: RotineiraPayload) =>
  chamar<Mensagem>('POST', 'Manutencao/Rotineira', 'Erro ao apontar manutenção rotineira.', dados);
export const excluirRotineira = (plano: number, apont: number) =>
  chamar<Mensagem>('DELETE', `Manutencao/Rotineira/${plano}/${apont}`, 'Erro ao excluir manutenção rotineira.');

export const listarCustosManut = (data_De: string, data_Ate: string, num_Ident?: string) =>
  chamar<CustoManut[]>('GET', 'Manutencao/Custos', 'Erro ao carregar custos.', { data_De, data_Ate, num_Ident });
export const calcularCustosManut = (data_De: string, data_Ate: string) =>
  chamar<Mensagem>('POST', 'Manutencao/Custos/Calcular', 'Erro ao calcular custos.', { data_De, data_Ate });
export const listarIndicadoresManut = (data_De: string, data_Ate: string, num_Ident?: string) =>
  chamar<{ usa_Turnos: boolean; linhas: IndicadorManut[] }>('GET', 'Manutencao/Indicadores', 'Erro ao calcular indicadores.', { data_De, data_Ate, num_Ident });
