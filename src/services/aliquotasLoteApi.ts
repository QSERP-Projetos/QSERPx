import apiManager, { ApiCallType } from './apiManager';
import { GlobalConfig } from './globalConfig';
import { aliquotasLoteMock } from './aliquotasLoteMock';

/*
 * Atualização de Alíquotas em Lote (Fiscal → FIS001)
 *
 * Contrato das APIs que o back-end precisa expor. Documentação completa em
 * docs/API_Aliquotas_Lote.md (rotas, corpo, retorno e regras de gravação no
 * Historico_Alteracoes).
 *
 * Enquanto o back-end não existir, defina VITE_ALIQUOTAS_LOTE_MOCK=true no .env
 * para a tela usar dados simulados (src/services/aliquotasLoteMock.ts).
 */

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type ImpostoAliquota =
  | 'ICMS'
  | 'ICMS_INTER'
  | 'ICMS_ST'
  | 'ICMS_IMPORTACAO'
  | 'ICMS_SIMPLES'
  | 'FCP'
  | 'IPI'
  | 'PIS'
  | 'COFINS'
  | 'IBS'
  | 'CBS'
  | 'IS';

export type FiltroAliquota = 'UF_ORIGEM' | 'UF_DESTINO' | 'NCM' | 'MATERIAL' | 'CLIENTE' | 'FORNECEDOR';

export type SituacaoLote = 'APLICADO' | 'ESTORNADO';

/** Uma tabela/campo que contém o imposto (resultado do SELECT da API em /destinos). */
export interface DestinoAliquotaDto {
  /** Identificador estável do destino (ex.: "MAT_TRIB_UF.ICMS"). É o que a tela devolve nas outras chamadas. */
  idDestino: string;
  /** Nome físico da tabela (ex.: Materiais_Tributacao_UF). Só exibição. */
  tabela: string;
  /** Nome da tela/cadastro para o usuário (ex.: "Tributação do Material – UF"). */
  tabelaDescricao: string;
  /** Nome físico do campo (ex.: aliquota_icms). Só exibição. */
  campo: string;
  campoDescricao: string;
  camposChave: string[];
  filtrosAceitos: FiltroAliquota[];
  marcadoPorPadrao: boolean;
}

export interface FiltrosAliquotaDto {
  ufOrigem?: string;
  ufDestino?: string;
  ncm?: string;
  codigoMaterial?: string;
  codigoCliente?: string;
  codigoFornecedor?: string;
}

export interface ParametrosAlteracaoDto {
  imposto: ImpostoAliquota;
  /** Alíquota nova (%). Sempre substitui a atual; 0 para zerar. */
  valor: number;
  /** "Só onde a alíquota atual for" – null quando não usado. */
  somenteAliquotaAtual: number | null;
  /** idDestino das tabelas marcadas. */
  destinos: string[];
  filtros: FiltrosAliquotaDto;
  motivo: string;
}

export interface PreviaItemDto {
  /** Id da linha na tabela de trabalho (Arq_Trabalho). */
  idItem: number;
  idDestino: string;
  tabela: string;
  tabelaDescricao: string;
  campo: string;
  campoDescricao: string;
  /** Valores dos campos-chave (ex.: { codigo_material: '000123', codigo_estado: 'SP' }). */
  chave: Record<string, string>;
  /** Texto curto do registro (ex.: "SP • 000123 – PARAFUSO 3/8"). */
  registroDescricao: string;
  ncm?: string | null;
  valorAtual: number;
  valorNovo: number;
  /** ICMS: material com alíquota por UF diferente da alíquota do estado. */
  difereDoEstado?: boolean;
  aliquotaEstado?: number | null;
}

export interface TotalPorTabelaDto {
  idDestino: string;
  tabelaDescricao: string;
  campoDescricao: string;
  quantidade: number;
}

export interface PreviaResponseDto {
  idPrevia: string;
  totalRegistros: number;
  totaisPorTabela: TotalPorTabelaDto[];
  itens: PreviaItemDto[];
  avisos: string[];
}

export interface AplicarRequestDto {
  /** Id da prévia salva no servidor (número negativo, em texto). */
  idPrevia: string;
  /** idItem das linhas que o usuário desmarcou na grade. */
  itensExcluidos: number[];
  /** Opcional — a prévia já guarda o motivo. */
  motivo?: string;
}

export interface AplicarResponseDto {
  numeroLote: number;
  qtdRegistros: number;
  totaisPorTabela: TotalPorTabelaDto[];
}

export interface LoteAliquotaDto {
  numeroLote: number;
  /** yyyy-mm-dd */
  data: string;
  /** HH:mm */
  hora: string;
  codigoUsuario: string;
  imposto: ImpostoAliquota;
  /** Alíquota nova aplicada no lote. */
  valor: number;
  motivo: string;
  qtdRegistros: number;
  situacao: SituacaoLote;
  numeroLoteEstorno?: number | null;
  motivoEstorno?: string | null;
}

export interface ListarLotesParams {
  dataInicio?: string;
  dataFim?: string;
  imposto?: ImpostoAliquota | '';
  situacao?: SituacaoLote | '';
}

export interface LoteItemDto {
  tabela: string;
  tabelaDescricao: string;
  campo: string;
  campoDescricao: string;
  chave: Record<string, string>;
  registroDescricao: string;
  valorAntigo: number;
  valorNovo: number;
  /** Valor gravado hoje na tabela (para mostrar o que mudou depois do lote). */
  valorAtual?: number | null;
}

export interface EstornarRequestDto {
  motivo: string;
}

export type LoteDivergenciaDto = LoteItemDto & { valorAtual: number };

export interface EstornarResponseDto {
  numeroLoteEstorno: number;
  qtdEstornados: number;
  divergencias: LoteDivergenciaDto[];
}

export interface ReverterEstornoResponseDto {
  numeroLoteReversao: number;
  qtdRevertidos: number;
  divergencias: LoteDivergenciaDto[];
}

// ---------------------------------------------------------------------------
// Infra
// ---------------------------------------------------------------------------

export const ALIQUOTAS_LOTE_MOCK = String(import.meta.env.VITE_ALIQUOTAS_LOTE_MOCK || '').toLowerCase() === 'true';

const RESOURCE = '/api/v1/aliquotas-lote';

const normalizeBaseUrl = (baseUrl: string) => baseUrl.replace(/\/+$/, '');

const getAuth = () => {
  const baseUrl = GlobalConfig.getBaseUrl() || '';
  const jwtToken = GlobalConfig.getJwToken() || '';
  const codigoEmpresa = GlobalConfig.getCodEmpresa();
  if (!baseUrl || !jwtToken) {
    throw new Error('Informações de sessão não encontradas.');
  }
  return { baseUrl: normalizeBaseUrl(baseUrl), jwtToken, codigoEmpresa };
};

const getErrorMessage = (resp: { jsonBody?: any; data?: any; bodyText?: string }, fallback: string) => {
  const body = resp.jsonBody ?? resp.data;
  if (typeof body === 'string' && body.trim()) return body;
  return body?.message || body?.mensagem || body?.error || body?.title || fallback;
};

const call = async <T,>(
  method: ApiCallType,
  path: string,
  fallbackError: string,
  options: { query?: Record<string, any>; body?: unknown } = {},
): Promise<T> => {
  const { baseUrl, jwtToken, codigoEmpresa } = getAuth();
  const query: Record<string, any> = { codigoEmpresa, ...(options.query ?? {}) };
  Object.keys(query).forEach((key) => {
    if (query[key] === undefined || query[key] === null || query[key] === '') delete query[key];
  });

  const resp = await apiManager.makeApiCall(
    `${baseUrl}${RESOURCE}${path}`,
    method,
    { Authorization: `Bearer ${jwtToken}` },
    query,
    options.body,
  );

  if (!resp.succeeded) {
    throw new Error(getErrorMessage(resp, fallbackError));
  }

  return (resp.jsonBody ?? (resp as any).data) as T;
};

const toNumber = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

// ---------------------------------------------------------------------------
// Chamadas
// ---------------------------------------------------------------------------

/** GET /api/v1/aliquotas-lote/destinos?imposto=ICMS — a API faz o SELECT e devolve as tabelas que têm o imposto. */
export const obterDestinosAliquota = async (imposto: ImpostoAliquota): Promise<DestinoAliquotaDto[]> => {
  if (ALIQUOTAS_LOTE_MOCK) return aliquotasLoteMock.obterDestinos(imposto);
  const data = await call<DestinoAliquotaDto[]>(ApiCallType.GET, '/destinos', 'Erro ao carregar tabelas do imposto.', {
    query: { imposto },
  });
  return Array.isArray(data) ? data : [];
};

/** POST /api/v1/aliquotas-lote/previa — gera a prévia no servidor. Uma nova prévia substitui a anterior do mesmo usuário. */
export const montarPreviaAliquota = async (params: ParametrosAlteracaoDto): Promise<PreviaResponseDto> => {
  if (ALIQUOTAS_LOTE_MOCK) return aliquotasLoteMock.montarPrevia(params);
  const data = await call<PreviaResponseDto>(ApiCallType.POST, '/previa', 'Erro ao montar a prévia.', { body: params });
  return {
    idPrevia: String(data?.idPrevia ?? ''),
    totalRegistros: toNumber(data?.totalRegistros),
    totaisPorTabela: Array.isArray(data?.totaisPorTabela) ? data.totaisPorTabela : [],
    itens: Array.isArray(data?.itens)
      ? data.itens.map((it) => ({ ...it, valorAtual: toNumber(it.valorAtual), valorNovo: toNumber(it.valorNovo) }))
      : [],
    avisos: Array.isArray(data?.avisos) ? data.avisos : [],
  };
};

/** POST /api/v1/aliquotas-lote/aplicar — confirma a prévia e devolve o número do lote. 409 = prévia expirada ou dados mudaram. */
export const aplicarAliquotas = async (body: AplicarRequestDto): Promise<AplicarResponseDto> => {
  if (ALIQUOTAS_LOTE_MOCK) return aliquotasLoteMock.aplicar(body);
  const data = await call<AplicarResponseDto>(ApiCallType.POST, '/aplicar', 'Erro ao aplicar as alíquotas.', { body });
  return {
    numeroLote: toNumber(data?.numeroLote),
    qtdRegistros: toNumber(data?.qtdRegistros),
    totaisPorTabela: Array.isArray(data?.totaisPorTabela) ? data.totaisPorTabela : [],
  };
};

/** DELETE /api/v1/aliquotas-lote/previa/{idPrevia} — descarta a prévia sem aplicar. */
export const cancelarPreviaAliquota = async (idPrevia: string): Promise<{ qtdExcluidos: number }> => {
  if (ALIQUOTAS_LOTE_MOCK) return aliquotasLoteMock.cancelarPrevia(idPrevia);
  const data = await call<{ qtdExcluidos: number }>(
    ApiCallType.DELETE,
    `/previa/${encodeURIComponent(idPrevia)}`,
    'Erro ao cancelar a prévia.',
  );
  return { qtdExcluidos: toNumber(data?.qtdExcluidos) };
};

/** GET /api/v1/aliquotas-lote/lotes — lotes lidos do Historico_Alteracoes. */
export const listarLotesAliquota = async (params: ListarLotesParams = {}): Promise<LoteAliquotaDto[]> => {
  if (ALIQUOTAS_LOTE_MOCK) return aliquotasLoteMock.listarLotes(params);
  const data = await call<LoteAliquotaDto[]>(ApiCallType.GET, '/lotes', 'Erro ao carregar lotes.', {
    query: { ...params },
  });
  return Array.isArray(data) ? data : [];
};

/** GET /api/v1/aliquotas-lote/lotes/{numeroLote}/itens — valor antigo e novo, campo a campo. */
export const listarItensLoteAliquota = async (numeroLote: number): Promise<LoteItemDto[]> => {
  if (ALIQUOTAS_LOTE_MOCK) return aliquotasLoteMock.listarItens(numeroLote);
  const data = await call<LoteItemDto[]>(ApiCallType.GET, `/lotes/${numeroLote}/itens`, 'Erro ao carregar itens do lote.');
  return Array.isArray(data) ? data : [];
};

/** POST /api/v1/aliquotas-lote/lotes/{numeroLote}/estornar — EstornarLoteAliquotas(NumLote, Motivo). */
export const estornarLoteAliquotas = async (numeroLote: number, motivo: string): Promise<EstornarResponseDto> => {
  if (ALIQUOTAS_LOTE_MOCK) return aliquotasLoteMock.estornar(numeroLote, motivo);
  const data = await call<EstornarResponseDto>(ApiCallType.POST, `/lotes/${numeroLote}/estornar`, 'Erro ao estornar o lote.', {
    body: { motivo } satisfies EstornarRequestDto,
  });
  return {
    numeroLoteEstorno: toNumber(data?.numeroLoteEstorno),
    qtdEstornados: toNumber(data?.qtdEstornados),
    divergencias: Array.isArray(data?.divergencias) ? data.divergencias : [],
  };
};

/** POST /api/v1/aliquotas-lote/lotes/{numeroLote}/reverter-estorno — lote ESTORNADO volta a APLICADO. */
export const reverterEstornoLoteAliquotas = async (numeroLote: number): Promise<ReverterEstornoResponseDto> => {
  if (ALIQUOTAS_LOTE_MOCK) return aliquotasLoteMock.reverterEstorno(numeroLote);
  const data = await call<ReverterEstornoResponseDto>(
    ApiCallType.POST,
    `/lotes/${numeroLote}/reverter-estorno`,
    'Erro ao reverter o estorno.',
  );
  return {
    numeroLoteReversao: toNumber(data?.numeroLoteReversao),
    qtdRevertidos: toNumber(data?.qtdRevertidos),
    divergencias: Array.isArray(data?.divergencias) ? data.divergencias : [],
  };
};

/** DELETE /api/v1/aliquotas-lote/lotes/{numeroLote} — exclui definitivamente um lote ESTORNADO (APLICADO → 409). */
export const excluirLoteAliquotas = async (numeroLote: number): Promise<{ qtdExcluidos: number }> => {
  if (ALIQUOTAS_LOTE_MOCK) return aliquotasLoteMock.excluirLote(numeroLote);
  const data = await call<{ qtdExcluidos: number }>(ApiCallType.DELETE, `/lotes/${numeroLote}`, 'Erro ao excluir o lote.');
  return { qtdExcluidos: toNumber(data?.qtdExcluidos) };
};
