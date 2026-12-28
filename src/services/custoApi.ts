import apiManager, { ApiCallType } from './apiManager';
import { GlobalConfig } from './globalConfig';
import { chamar, type Mensagem } from './moduloApi';

/** API do módulo de custo. Datas trafegam em dd/MM/yyyy. */
export type RespostaConfirmavel = Partial<Mensagem> & { confirmar?: string };

// ---------------------------------------------------------------- Apoio
export type ApoioCusto = {
  centros_Custo: Array<{ iD_CCusto: number; codigo_CCusto: string; descricao_CCusto: string }>;
  unidades: Array<{ unidade_Medida: string; descricao: string | null }>;
  tipos_Material: Array<{ codigo: string; descricao_Tipo: string }>;
  motivos: Array<{ codigo_Bloqueio: number; descricao_Bloqueio: string }>;
  tipos_Movimento: Array<{ codigo_Movimento: string; descricao_Tipo: string }>;
  lancamentos: TipoLancamento[];
  cotacoes: Array<{ codigo_Moeda: string; valor_Moeda: number }>;
};
export type TipoLancamento = { codigo_Lancamento: number; descricao_Lancamento: string };
export const obterApoioCusto = () => chamar<ApoioCusto>('GET', 'Custo/Apoio', 'Erro ao carregar os cadastros.');

// ---------------------------------------------------------------- Análise de custo
export type Markup = { lucro: number; icms: number; pis: number; cofins: number; frete: number; desp_Financ: number; outros: number };
export type MarkupEnvio = Record<keyof Markup, number | null>;
export type AnaliseResumo = {
  num_Analise_Custo: number;
  codigo_Produto: string;
  descricao_Portug: string | null;
  produto_Novo: boolean;
  cliente: string | null;
  num_Versao_Estrutura: number | null;
  num_Processo: number | null;
  num_Revisao: number | null;
  data_Revisao: string;
  data_Vigencia: string;
  tipo_Custo: string;
  usuario_Responsavel: string | null;
  custo_Industrial: number;
  preco_Sem_Impostos: number;
  preco_Com_Impostos: number;
};
export type AnaliseMaterial = {
  codigo_Componente: string;
  descricao_Portug: string | null;
  procedencia: string;
  descricao_Procedencia: string;
  produto_Final: boolean;
  qtd_Utilizada: number;
  unid_Medida: string;
  preco_Custo: number;
  espec_Material: string | null;
  perc_Despesas_Gerais: number | null;
  custo_Total: number;
  custo_Transformacao: number;
};
export type AnaliseOperacao = {
  codigo_Componente: string;
  descricao_Portug: string | null;
  num_Processo: number;
  num_Revisao: number;
  num_Operacao: number;
  descricao_Operacao: string | null;
  centro_Custo: number | null;
  descricao_CCusto: string | null;
  tempo_Producao: number;
  tempo_Preparacao: number;
  tempo_Maquina: number;
  qtd_Producao_Hora: number | null;
  qtd_Operador: number;
  qtd_Maquina: number;
  custo: number;
};
export type AnaliseTaxa = { centro_Custo: number; descricao_CCusto: string | null; taxa_DGF: number | null; taxa_MOD: number | null; taxa_MOI: number | null; taxa_Deprec_Maq: number | null };
export type AnaliseInvestimento = { descricao: string; valor: number; meses: number; qtd_Base: number | null; amortizado: number };
export type AnaliseTotais = {
  materiais_Nacionais: number;
  materiais_Importados: number;
  materiais_Outros: number;
  servico: number;
  processo: number;
  processo_Eficiencia: number;
  industrial: number;
  refugo: number;
  industrial_Refugo: number;
  preco_Sem_Impostos: number;
  preco_Com_Impostos: number;
  preco_Dolar: number;
  preco_Euro: number;
  investimento_Amortizado: number;
};
export type AnaliseDetalhe = {
  num_Analise_Custo: number;
  codigo_Produto: string;
  descricao_Portug: string | null;
  produto_Novo: boolean;
  num_Versao_Estrutura: number | null;
  num_Processo: number | null;
  num_Revisao: number | null;
  data_Revisao: string;
  data_Vigencia: string;
  lote_Minimo: number | null;
  prazo_Pagamento: number | null;
  perc_Refugo: number | null;
  perc_Eficiencia: number | null;
  tipo_Custo_Material: number;
  descricao_Tipo_Custo: string;
  valor_Dolar: number | null;
  valor_Euro: number | null;
  codigo_Cliente: number | null;
  nome_Cliente: string | null;
  observacao: string | null;
  usuario_Responsavel: string | null;
  nome_Usuario: string | null;
  markup: Markup;
  materiais: AnaliseMaterial[];
  operacoes: AnaliseOperacao[];
  taxas: AnaliseTaxa[];
  investimentos: AnaliseInvestimento[];
  resumo: AnaliseTotais;
};
export type ProdutoAnalise = {
  codigo_Material: string;
  descricao_Portug: string;
  versoes: Array<{ versao_Produto: number; inicio_Validade: string }>;
  processos: Array<{ num_Processo: number; num_Revisao: number; aprovado: boolean; motivo: string | null }>;
  versao_Atual: number | null;
  num_Processo: number | null;
  num_Revisao: number | null;
  lote_Minimo: number | null;
};
export type PrecoMaterial = { codigo_Material: string; descricao_Portug: string; procedencia: string; descricao_Procedencia: string; unid_Medida: string | null; preco_Custo: number };
export type SalvarAnalise = {
  codigo_Produto: string;
  produto_Novo: boolean;
  descricao_Nova: string;
  num_Versao_Estrutura: number | null;
  num_Processo: number | null;
  num_Revisao: number | null;
  data_Revisao: string;
  data_Vigencia: string;
  lote_Minimo: number | null;
  prazo_Pagamento: number | null;
  perc_Refugo: number | null;
  perc_Eficiencia: number | null;
  tipo_Custo_Material: number;
  valor_Dolar: number | null;
  valor_Euro: number | null;
  codigo_Cliente: number | null;
  markup: MarkupEnvio;
  observacao: string;
  /** Monta de novo materiais, operações e taxas pela estrutura e pelo processo do produto. */
  recalcular: boolean;
  materiais: Array<{ codigo_Componente: string; qtd_Utilizada: number | null; unid_Medida: string; preco_Custo: number | null; espec_Material: string; perc_Despesas_Gerais: number | null }>;
  operacoes: Array<{
    codigo_Componente: string;
    num_Processo: number;
    num_Revisao: number;
    num_Operacao: number | null;
    descricao_Operacao: string;
    centro_Custo: number | null;
    tempo_Producao: number | null;
    tempo_Preparacao: number | null;
    qtd_Producao_Hora: number | null;
    qtd_Operador: number | null;
    qtd_Maquina: number | null;
  }>;
  taxas: Array<{ centro_Custo: number; taxa_DGF: number | null; taxa_MOD: number | null; taxa_MOI: number | null; taxa_Deprec_Maq: number | null }>;
  investimentos: Array<{ descricao: string; valor: number | null; meses: number | null; qtd_Base: number | null }>;
};

export const listarAnalises = (f: { codigo_Produto: string; data_De: string; data_Ate: string; data_Base: string }) => chamar<AnaliseResumo[]>('GET', 'Custo/Analises', 'Erro ao listar as análises.', f);
export const obterAnalise = (num: number) => chamar<AnaliseDetalhe>('GET', `Custo/Analises/${num}`, 'Erro ao carregar a análise.');
export const prepararAnalise = (codigo_Produto: string) => chamar<ProdutoAnalise>('GET', 'Custo/Analises/Preparar', 'Erro ao carregar o produto.', { codigo_Produto });
export const obterPrecoMaterial = (p: { codigo_Material: string; tipo: number; unidade?: string; codigo_Produto: string; versao: number | null }) => chamar<PrecoMaterial>('GET', 'Custo/Analises/Preco', 'Erro ao calcular o custo do material.', p);
export const salvarAnalise = (num: number | null, dados: SalvarAnalise) =>
  chamar<Mensagem & { num_Analise_Custo: number }>(num ? 'PUT' : 'POST', num ? `Custo/Analises/${num}` : 'Custo/Analises', 'Erro ao gravar a análise.', dados);
export const excluirAnalise = (num: number) => chamar<Mensagem>('DELETE', `Custo/Analises/${num}`, 'Erro ao excluir a análise.');
export const duplicarAnalise = (num: number, dados: { codigo_Produto: string | null; data_Vigencia: string }) =>
  chamar<Mensagem & { num_Analise_Custo: number }>('POST', `Custo/Analises/${num}/Duplicar`, 'Erro ao duplicar a análise.', dados);
export const atualizarAnalises = (dados: { num_Analise: number | null; data_Base: number; data_De: string | null; data_Ate: string | null; atualizar_Taxas: boolean; atualizar_Materiais: boolean; data_Vigencia: string; criar_Nova: boolean; confirmar: boolean }) =>
  chamar<RespostaConfirmavel>('POST', 'Custo/Analises/Atualizar', 'Erro ao atualizar as análises.', dados);

// ---------------------------------------------------------------- Taxas e parâmetros
export type TaxaMes = { mes_Ano: string; taxa_MOD: number | null; taxa_MOI: number | null; taxa_DGF: number | null; taxa_Deprec_Maq: number | null };
export type TaxaCentro = Omit<TaxaMes, 'mes_Ano'> & { iD_CCusto: number; codigo_CCusto: string; descricao_CCusto: string; mes_Ano: string | null; total: number | null; historico: TaxaMes[] };
export type TipoCusto = { codigo: string; descricao_Tipo: string; tipo_Custo: number | null };
export type MarkupCliente = { codigo_Cliente: number; nome_Fantasia: string; markup: Markup | null };

export const listarTaxas = (mes_Ano: string) => chamar<TaxaCentro[]>('GET', 'Custo/Taxas', 'Erro ao listar as taxas.', { mes_Ano });
export const salvarTaxa = (dados: { iD_CCusto: number; mes_Ano: string; taxa_MOD: number | null; taxa_MOI: number | null; taxa_DGF: number | null; taxa_Deprec_Maq: number | null }) => chamar<Mensagem>('POST', 'Custo/Taxas', 'Erro ao gravar a taxa.', dados);
export const excluirTaxa = (centro: number, mes_Ano: string) => chamar<Mensagem>('DELETE', `Custo/Taxas/${centro}`, 'Erro ao excluir a taxa.', { mes_Ano });
export const duplicarTaxas = (dados: { mes_De: string; mes_Para: string; perc_MOD: number | null; perc_MOI: number | null; perc_DGF: number | null; perc_Deprec: number | null; confirmar: boolean }) =>
  chamar<RespostaConfirmavel>('POST', 'Custo/Taxas/Duplicar', 'Erro ao duplicar as taxas.', dados);
export const listarTiposCusto = () => chamar<TipoCusto[]>('GET', 'Custo/TiposMaterial', 'Erro ao listar os tipos de material.');
export const salvarTipoCusto = (codigo: string, tipo_Custo: number) => chamar<Mensagem>('PUT', `Custo/TiposMaterial/${encodeURIComponent(codigo)}`, 'Erro ao gravar o tipo de custo.', { tipo_Custo });
export const listarMarkups = () => chamar<MarkupCliente[]>('GET', 'Custo/Markups', 'Erro ao listar os mark-ups.');
export const salvarMarkup = (cliente: number, markup: MarkupEnvio) => chamar<Mensagem>('PUT', `Custo/Markups/${cliente}`, 'Erro ao gravar o mark-up.', { markup });

// ---------------------------------------------------------------- Custo do estoque
export type AjusteCusto = { num_Movimento: number; data: string; codigo_Material: string; descricao_Portug: string; tipo_Movimento: number; tipo: string; valor_Ajuste: number; codigo_Usuario: string | null; observacao: string | null };
export type CustoAtual = { codigo_Material: string; descricao_Portug: string; unid_Med_Estq: string | null; saldo: number; custo_Medio: number; valor_Total: number };
export type RecebimentoDivergente = {
  num_Receb: number;
  num_Nota_Fiscal: string;
  ser_Nota_Fiscal: string;
  data_Recebimento: string;
  data_Nota: string;
  valor_Nota: number;
  emitente: string | null;
  pendente: boolean;
  itens: Array<{ num_Item: number; codigo_Material: string; descricao_Portug: string; quantidade: number; unidade_Medida: string; perc_Divergencia: number; custo_Novo: number; custo_Atual: number }>;
};
export const listarAjustes = (f: { data_De: string; data_Ate: string; codigo_Material: string }) => chamar<AjusteCusto[]>('GET', 'Custo/Ajustes', 'Erro ao listar os ajustes.', f);
export const incluirAjuste = (dados: { codigo_Material: string; data_Movimento: string; tipo_Movimento: number; valor_Ajuste: number | null; observacao: string }) => chamar<Mensagem>('POST', 'Custo/Ajustes', 'Erro ao gravar o ajuste.', dados);
export const obterCustoAtual = (codigo_Material: string) => chamar<CustoAtual>('GET', 'Custo/Atual', 'Erro ao carregar o custo do material.', { codigo_Material });
export const listarDivergencias = () => chamar<RecebimentoDivergente[]>('GET', 'Custo/Divergencias', 'Erro ao listar os recebimentos divergentes.');

// ---------------------------------------------------------------- Importação
export type ProcessoImportacao = { iD_Processo: number; codigo_Processo: string; descricao_Processo: string | null; num_Pedido: number; fornecedor: string | null; data_Processo: string; data_Rateio: string; confirmado: boolean; valor_Total: number; recebimentos: number };
export type RecebimentoImportacao = { num_Receb: number; num_Nota_Fiscal: string; ser_Nota_Fiscal: string; data_Recebimento: string; valor_Nota: number };
export type ItemRateio = { codigo_Material: string; descricao_Portug: string; unidade: string; quantidade: number; perc_Rateio: number; custo_Unitario: number; custo_Medio_Novo: number; saldo?: number; custo_Medio_Atual?: number };
export type ProcessoDetalhe = {
  iD_Processo: number;
  codigo_Processo: string;
  descricao: string | null;
  num_Pedido: number;
  fornecedor: string | null;
  data_Processo: string;
  data_Rateio: string;
  observacao: string | null;
  confirmado: boolean;
  usuario_Criacao: string | null;
  usuario_Confirmacao: string | null;
  lancamentos: Array<{ codigo_Lancamento: number; descricao_Lancamento: string; valor: number; observacao: string | null; codigo_Arquivo: number | null; nome_Arquivo: string | null }>;
  valor_Total: number;
  recebimentos: RecebimentoImportacao[];
  materiais: ItemRateio[] | null;
};
export type PedidoImportacao = { num_Pedido: number; data_Pedido: string; codigo_Fornecedor: number; fornecedor: string };
export type SalvarImportacao = {
  codigo_Processo: string;
  descricao: string;
  num_Pedido: number | null;
  data_Processo: string;
  data_Rateio: string;
  observacao: string;
  lancamentos: Array<{ codigo_Lancamento: number; valor: number | null; observacao: string }>;
  recebimentos: number[];
};
export const listarImportacoes = (f: { situacao: string; data_De: string; data_Ate: string }) => chamar<ProcessoImportacao[]>('GET', 'Custo/Importacao', 'Erro ao listar os processos.', f);
export const obterImportacao = (id: number) => chamar<ProcessoDetalhe>('GET', `Custo/Importacao/${id}`, 'Erro ao carregar o processo.');
export const pesquisarPedidosImportacao = (termo: string) => chamar<PedidoImportacao[]>('GET', 'Custo/Importacao/Pedidos', 'Erro ao pesquisar os pedidos.', { termo });
export const listarRecebimentosImportacao = (num_Pedido: number, iD_Processo: number | null) => chamar<RecebimentoImportacao[]>('GET', 'Custo/Importacao/Recebimentos', 'Erro ao listar os recebimentos.', { num_Pedido, iD_Processo });
export const salvarImportacao = (id: number | null, dados: SalvarImportacao) =>
  chamar<Mensagem & { iD_Processo: number }>(id ? 'PUT' : 'POST', id ? `Custo/Importacao/${id}` : 'Custo/Importacao', 'Erro ao gravar o processo.', dados);
export const excluirImportacao = (id: number) => chamar<Mensagem>('DELETE', `Custo/Importacao/${id}`, 'Erro ao excluir o processo.');
export const preverRateio = (id: number) => chamar<ItemRateio[]>('GET', `Custo/Importacao/${id}/Previsao`, 'Erro ao calcular o rateio.');
export const confirmarImportacao = (id: number) => chamar<Mensagem>('POST', `Custo/Importacao/${id}/Confirmar`, 'Erro ao confirmar o processo.');
export const estornarImportacao = (id: number) => chamar<Mensagem>('POST', `Custo/Importacao/${id}/Estornar`, 'Erro ao estornar o processo.');
export const anexarDocumento = (id: number, lancamento: number, nome_Arquivo: string, conteudo_Base64: string) =>
  chamar<Mensagem>('POST', `Custo/Importacao/${id}/Lancamentos/${lancamento}/Arquivo`, 'Erro ao anexar o documento.', { nome_Arquivo, conteudo_Base64 });
export const removerDocumento = (id: number, lancamento: number) => chamar<Mensagem>('DELETE', `Custo/Importacao/${id}/Lancamentos/${lancamento}/Arquivo`, 'Erro ao remover o documento.');
export async function baixarDocumento(id: number, lancamento: number): Promise<Blob> {
  const resp = await apiManager.makeApiCall<Blob>(
    `${GlobalConfig.getBaseUrl().replace(/\/+$/, '')}/api/v1/Custo/Importacao/${id}/Lancamentos/${lancamento}/Arquivo`,
    ApiCallType.GET,
    { Authorization: `Bearer ${GlobalConfig.getJwToken()}` },
    { codigo_Empresa: Number(GlobalConfig.getCodEmpresa() || 0) },
    null,
    { responseType: 'blob', timeoutMs: 120000 },
  );
  if (!resp.succeeded || !(resp.data instanceof Blob)) throw new Error('Não foi possível carregar o arquivo.');
  return resp.data;
}
export const salvarTipoLancamento = (codigo_Lancamento: number | null, descricao: string) => chamar<Mensagem>('POST', 'Custo/LancamentosImportacao', 'Erro ao gravar o tipo de lançamento.', { codigo_Lancamento, descricao });
export const excluirTipoLancamento = (codigo: number) => chamar<Mensagem>('DELETE', `Custo/LancamentosImportacao/${codigo}`, 'Erro ao excluir o tipo de lançamento.');

// ---------------------------------------------------------------- Consultas
export type ConsultaCusto = 'refugo' | 'perdas' | 'importacao' | 'producao' | 'horas' | 'movimentos';
export type LinhaCusto = Record<string, string | number | boolean | null | undefined | DetalhePerda[]>;
export type DetalhePerda = { tipo: string; codigo_Material: string; descricao_Portug: string; quantidade: number; unidade: string; valor: number };
export type OrdemEncerrada = { num_Ordem: number; codigo_Produto: string; descricao_Portug: string; qtd_Produzir: number; unidade: string | null; emissao: string; inicio: string; fim: string };
export type TotaisOF = { transformacao: number; materiais: number; total: number; transformacao_Unitario: number; materiais_Unitario: number; total_Unitario: number };
export type CustoOF = {
  num_Ordem: number;
  codigo_Produto: string;
  descricao_Portug: string;
  emissao: string;
  qtd_Produzir: number;
  unidade: string | null;
  lote_Minimo: number;
  qtd_Produzida: number;
  qtd_Rejeitada: number;
  operacoes: Array<{
    num_Operacao: number;
    descricao_Operacao: string | null;
    apontada: boolean;
    qtd_Produzida: number;
    qtd_Rejeitada: number;
    horas_Teoricas: number;
    horas_Reais: number;
    horas_Rejeicao: number;
    horas_Preparacao: number;
    taxa_Hora: number;
    taxa_Maquina: number;
    custo_Teorico: number;
    custo_Real: number;
  }>;
  materiais: Array<{ codigo_Material: string; descricao_Portug: string; descricao_Tipo: string; procedencia: string; codigo_Lote: string; oF_Origem: number | null; quantidade: number; unidade: string; custo_Medio: number; custo_Real: number }>;
  teorico: TotaisOF;
  real: TotaisOF;
};
export const consultarCusto = (tipo: ConsultaCusto, f: Record<string, unknown>) => chamar<LinhaCusto[]>('GET', `Custo/Consultas/${tipo}`, 'Erro ao carregar a consulta.', f);
export const listarOrdensEncerradas = (f: { data_De: string; data_Ate: string; codigo_Produto: string; num_Ordem: string }) => chamar<OrdemEncerrada[]>('GET', 'Custo/Ordens', 'Erro ao listar as ordens.', f);
export const obterCustoOF = (num: number) => chamar<CustoOF[]>('GET', `Custo/Ordens/${num}`, 'Erro ao calcular o custo da ordem.');
