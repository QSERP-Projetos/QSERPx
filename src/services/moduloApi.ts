import apiManager, { ApiCallType } from './apiManager';
import { GlobalConfig } from './globalConfig';
import { getApiErrorMessage } from '../utils/getApiErrorMessage';

type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';
export type Mensagem = { message: string };

/** Chamada padrão dos módulos migrados do Q4: empresa e usuário da sessão vão junto e o erro sai com a mensagem da API. */
export async function chamar<T>(metodo: Metodo, caminho: string, erro: string, dados: Record<string, unknown> = {}): Promise<T> {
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
