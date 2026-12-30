import apiManager, { ApiCallType } from './apiManager';
import { GlobalConfig } from './globalConfig';

export type ModeloImpressoraCode = 'A4' | 'ARGOX' | 'ZEBRA_ZPL' | 'ZEBRA_EPL';

export const MODELO_IMPRESSORA_OPTIONS: Array<{ value: ModeloImpressoraCode; label: string }> = [
  { value: 'A4', label: 'A4 (Padrão / Relatórios)' },
  { value: 'ARGOX', label: 'Argox (PPLA / Datamax)' },
  { value: 'ZEBRA_ZPL', label: 'Zebra ZPL' },
  { value: 'ZEBRA_EPL', label: 'Zebra EPL' },
];

export interface ImpressoraDto {
  codigoEmpresa: number;
  idImpressora: number;
  nomeImpressora: string;
  caminhoRede: string;
  modelo: ModeloImpressoraCode | string;
  modeloDescricao: string;
  ehEtiqueta: boolean;
  ativo: boolean;
  padraoUsuario: boolean;
  temperatura?: number | null;
  margemEsquerda?: number | null;
  margemSuperior?: number | null;
}

export interface ImpressorasUsuarioResponse {
  codigoEmpresa: number;
  codigoUsuario: string;
  padraoA4Id?: number | null;
  padraoEtiquetaId?: number | null;
  impressoras: ImpressoraDto[];
}

const getCtx = () => {
  const baseUrl = GlobalConfig.getBaseUrl().replace(/\/+$/, '');
  const token = GlobalConfig.getJwToken();
  const codigoEmpresa = Number(GlobalConfig.getCodEmpresa() || 0);
  const usuario = GlobalConfig.getUsuario() || '';
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  return { baseUrl, headers, codigoEmpresa, usuario };
};

const extractError = (resp: { message?: string; jsonBody?: any }, fallback: string) =>
  resp?.jsonBody?.message || resp?.jsonBody?.mensagem || resp?.message || fallback;

export async function listarImpressoras(apenasAtivas = false): Promise<ImpressoraDto[]> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<ImpressoraDto[]>(
    `${baseUrl}/api/v1/impressoras`,
    ApiCallType.GET,
    headers,
    { codigoEmpresa, apenasAtivas },
  );
  if (!resp.succeeded || !Array.isArray(resp.data)) {
    throw new Error(extractError(resp, 'Erro ao listar impressoras.'));
  }
  return resp.data;
}

export async function salvarImpressora(payload: {
  idImpressora?: number | null;
  nomeImpressora: string;
  caminhoRede: string;
  modelo: ModeloImpressoraCode | string;
  ativo: boolean;
  temperatura?: number | null;
  margemEsquerda?: number | null;
  margemSuperior?: number | null;
}): Promise<{ sucesso: boolean; mensagem: string; impressora?: ImpressoraDto }> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string; impressora?: ImpressoraDto }>(
    `${baseUrl}/api/v1/impressoras`,
    ApiCallType.POST,
    headers,
    {},
    { ...payload, codigoEmpresa },
  );
  if (!resp.succeeded || !resp.data) {
    throw new Error(extractError(resp, 'Erro ao salvar impressora.'));
  }
  return resp.data;
}

export async function excluirImpressora(idImpressora: number): Promise<string> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string }>(
    `${baseUrl}/api/v1/impressoras/${codigoEmpresa}/${idImpressora}`,
    ApiCallType.DELETE,
    headers,
  );
  if (!resp.succeeded || !resp.data) {
    throw new Error(extractError(resp, 'Erro ao excluir impressora.'));
  }
  return resp.data.mensagem;
}

export async function obterImpressorasUsuario(): Promise<ImpressorasUsuarioResponse> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall<ImpressorasUsuarioResponse>(
    `${baseUrl}/api/v1/impressoras/usuario`,
    ApiCallType.GET,
    headers,
    { codigoEmpresa, usuario },
  );
  if (!resp.succeeded || !resp.data) {
    throw new Error(extractError(resp, 'Erro ao carregar preferências de impressora do usuário.'));
  }
  return resp.data;
}

export async function definirImpressoraPadraoUsuario(idImpressora: number, padrao = true): Promise<string> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string }>(
    `${baseUrl}/api/v1/impressoras/usuario/padrao`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, codigoUsuario: usuario, idImpressora, padrao },
  );
  if (!resp.succeeded || !resp.data) {
    throw new Error(extractError(resp, padrao ? 'Erro ao definir impressora padrão.' : 'Erro ao desmarcar impressora padrão.'));
  }
  return resp.data.mensagem;
}

export async function testarImpressora(payload: {
  idImpressora?: number | null;
  caminhoRede?: string;
  nomeImpressora?: string;
}): Promise<string> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string }>(
    `${baseUrl}/api/v1/impressoras/testar`,
    ApiCallType.POST,
    headers,
    {},
    { ...payload, codigoEmpresa },
  );
  if (!resp.succeeded || !resp.data) {
    throw new Error(extractError(resp, 'Não foi possível acessar a impressora.'));
  }
  return resp.data.mensagem;
}

export async function imprimirAutorizacaoDireto(
  numReceb: number,
  idImpressora?: number | null,
): Promise<string> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string }>(
    `${baseUrl}/api/v1/recebimento/autorizacao-imprimir`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, numReceb, idImpressora: idImpressora ?? null, usuario },
  );
  if (!resp.succeeded || !resp.data) {
    throw new Error(extractError(resp, 'Não foi possível imprimir diretamente na impressora.'));
  }
  return resp.data.mensagem;
}

export async function imprimirEtiquetasDireto(payload: {
  numReceb?: number | null;
  numLote?: string | null;
  qtdPorEmbalagem?: number | null;
  qtdEtiquetas?: number | null;
  modeloEtiqueta?: number | null;
  idImpressora?: number | null;
}): Promise<string> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string }>(
    `${baseUrl}/api/v1/recebimento/etiquetas/imprimir-direto`,
    ApiCallType.POST,
    headers,
    {},
    { ...payload, codigoEmpresa, usuario },
  );
  if (!resp.succeeded || !resp.data) {
    throw new Error(extractError(resp, 'Não foi possível imprimir etiquetas diretamente na impressora.'));
  }
  return resp.data.mensagem;
}
